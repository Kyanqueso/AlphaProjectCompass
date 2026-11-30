import { getAccessToken, getDevUserId } from '@/lib/auth';
import { env } from '@/lib/env';

// ---------- Shared response shapes ----------

/** Spring's paged response (VIA_DTO) */
export interface Page<T> {
  content: T[];
  page: PageMeta;
}

export interface PageMeta {
  size: number;
  /** 0-based, like Spring. The UI's ?page= is 1-based; convert at the page level. */
  number: number;
  totalElements: number;
  totalPages: number;
}

/** Spring paging params. page is 0-based. sort looks like "createdAt,desc". */
export type PageParams = {
  page?: number;
  size?: number;
  sort?: string | string[];
};

/** RFC 7807 error body sent by the backend's GlobalExceptionHandler */
export interface ProblemDetail {
  type?: string;
  title?: string;
  status: number;
  detail?: string;
  instance?: string;
  /** "stale_version" on the optimistic-locking 409 */
  code?: string;
  /** Field-level validation errors: { fieldName: message } */
  errors?: Record<string, string>;
}

export class ApiError extends Error {
  /** HTTP status, or 0 when the request never got a response (network down, backend not running) */
  readonly status: number;
  /** The API path that failed, e.g. "/projects/12" (used to tell a missing project from other 404s) */
  readonly path: string;
  readonly code: string | undefined;
  readonly fieldErrors: Record<string, string>;

  constructor(status: number, path: string, problem?: Partial<ProblemDetail>, fallbackMessage?: string) {
    super(problem?.detail ?? problem?.title ?? fallbackMessage ?? `Request failed (${status})`);
    this.name = 'ApiError';
    this.status = status;
    this.path = path;
    this.code = problem?.code;
    this.fieldErrors = problem?.errors ?? {};
  }

  get isNetwork(): boolean {
    return this.status === 0;
  }

  get isServerError(): boolean {
    return this.status >= 500;
  }

  get isStaleVersion(): boolean {
    return this.status === 409 && this.code === 'stale_version';
  }
}

// ---------- 401 handling ----------

let unauthorizedHandler: (() => void) | null = null;

/** The app shell registers what a 401 does (sign out, go to /login). */
export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

// ---------- Requests ----------

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface RequestOptions {
  /** Query params. null / undefined / "" are left out; arrays repeat the key (sort=a&sort=b). */
  query?: object;
  body?: unknown;
  signal?: AbortSignal;
}

export async function request<T>(method: HttpMethod, path: string, options: RequestOptions = {}): Promise<T> {
  try {
    return env.useMocks ? await mockRequest<T>(method, path, options) : await httpRequest<T>(method, path, options);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      unauthorizedHandler?.();
    }
    throw error;
  }
}

export const api = {
  get: <T>(path: string, query?: object, signal?: AbortSignal) =>
    request<T>('GET', path, { ...(query ? { query } : {}), ...(signal ? { signal } : {}) }),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, { body }),
  put: <T>(path: string, body: unknown) => request<T>('PUT', path, { body }),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, { body }),
  delete: <T = void>(path: string) => request<T>('DELETE', path),
};

function toSearchParams(query: object | undefined): URLSearchParams {
  const params = new URLSearchParams();
  if (!query) return params;
  for (const [key, value] of Object.entries(query)) {
    if (value === null || value === undefined || value === '') continue;
    if (Array.isArray(value)) {
      value.forEach((v) => params.append(key, String(v)));
    } else {
      params.append(key, String(value));
    }
  }
  return params;
}

async function httpRequest<T>(method: HttpMethod, path: string, options: RequestOptions): Promise<T> {
  const params = toSearchParams(options.query).toString();
  const url = `${env.apiBaseUrl}${path}${params ? `?${params}` : ''}`;

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';

  const token = await getAccessToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const devUser = getDevUserId();
  if (devUser) headers['X-Dev-User'] = devUser;

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
      ...(options.signal ? { signal: options.signal } : {}),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError(0, path, undefined, "Can't reach the server");
  }

  if (response.status === 204) return undefined as T;

  const text = await response.text();
  let data: unknown;
  try {
    data = text ? JSON.parse(text) : undefined;
  } catch {
    data = undefined;
  }

  if (!response.ok) {
    throw new ApiError(response.status, path, data as Partial<ProblemDetail> | undefined);
  }
  return data as T;
}

// Mock mode routes calls to src/mocks, loaded lazily so it's left out of the build
async function mockRequest<T>(method: HttpMethod, path: string, options: RequestOptions): Promise<T> {
  const { handleMockRequest } = await import('@/mocks/server');
  const result = await handleMockRequest({
    method,
    path,
    query: toSearchParams(options.query),
    body: options.body === undefined ? undefined : structuredClone(options.body),
    devUserId: getDevUserId(),
  });
  // Copy so components can never mutate the mock database by accident
  return (result === undefined ? undefined : structuredClone(result)) as T;
}
