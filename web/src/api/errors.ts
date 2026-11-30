import { ApiError } from './http';

/** Which full-page error to show: 403, 404 or busy (null = handle inline) */
export type FullPageErrorKind = 'forbidden' | 'notFound' | 'busy';

export function fullPageErrorKind(error: unknown): FullPageErrorKind | null {
  if (!(error instanceof ApiError)) return null;
  if (error.status === 403) return 'forbidden';
  if (error.status === 404) return 'notFound';
  if (error.isNetwork || error.isServerError) return 'busy';
  return null;
}

/** Small actions (a save, a toggle) show an inline retry for these instead of a full page. */
export function isRetryableError(error: unknown): boolean {
  return error instanceof ApiError && (error.isNetwork || error.isServerError);
}

export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (error instanceof ApiError) {
    if (error.isNetwork) return "Can't reach the server. Check your connection and try again.";
    if (error.isServerError) return 'The server is busy. Please try again.';
    return error.message;
  }
  return fallback;
}
