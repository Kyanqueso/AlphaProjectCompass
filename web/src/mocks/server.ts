/** In-memory fake of the Spring Boot API for mock mode */
import type { BillingCounts, BillingRecord, BillableProject } from '@/api/billing';
import type { Dashboard, FollowUpItem, ScheduleItem } from '@/api/dashboard';
import { ApiError, type HttpMethod, type Page } from '@/api/http';
import type { Invite, InviteLookup } from '@/api/invites';
import type { Notification, NotificationSettings } from '@/api/notifications';
import type { Activity, Project, ProjectCounts, ProjectReference } from '@/api/projects';
import type { PurchaseOrder } from '@/api/purchaseOrders';
import type { SubmissionRound } from '@/api/submissions';
import type { User } from '@/api/users';
import { manilaNow } from '@/lib/dates';
import {
  BILLING_STATUS,
  CATEGORY,
  labelOf,
  NOTIFICATION_TYPE_GROUP,
  WORK_STATUS,
  WORK_UPDATE,
  type BillingStatus,
  type NotificationGroup,
  type NotificationType,
  type ProjectTab,
} from '@/lib/enums';

import {
  createSeed,
  day,
  defaultSettings,
  nowLocal,
  type BillingRow,
  type InviteRow,
  type ProjectRow,
  type RoundRow,
  type SettingsRow,
  type UserRow,
} from './data';

const LATENCY_MS = 250;
const db = createSeed();

/** Dev switches in localStorage: mockScenario=empty, mockLatency=<ms> */
const devScenario = import.meta.env.DEV ? localStorage.getItem('projectTracker.mockScenario') : null;
const devLatency = import.meta.env.DEV ? Number(localStorage.getItem('projectTracker.mockLatency')) || null : null;
if (devScenario === 'empty') {
  db.projects.length = 0;
  db.rounds.length = 0;
  db.billing.length = 0;
  db.activity.length = 0;
  db.notifications.length = 0;
}

// ---------- Routing ----------

export interface MockRequest {
  method: HttpMethod;
  path: string;
  query: URLSearchParams;
  body: unknown;
  devUserId: string | null;
}

type Body = Record<string, unknown>;

interface Ctx {
  params: Record<string, string>;
  query: URLSearchParams;
  body: Body;
  devUserId: string | null;
}

type Handler = (ctx: Ctx) => unknown;

interface Route {
  method: HttpMethod;
  regex: RegExp;
  keys: string[];
  handler: Handler;
}

const routes: Route[] = [];

function route(method: HttpMethod, pattern: string, handler: Handler) {
  const keys: string[] = [];
  const source = pattern.replace(/:(\w+)/g, (_match, key: string) => {
    keys.push(key);
    return '([^/]+)';
  });
  routes.push({ method, regex: new RegExp(`^${source}$`), keys, handler });
}

/** Thrown by handlers; turned into an ApiError with the request path. */
class HttpFail {
  constructor(
    readonly status: number,
    readonly detail: string,
    readonly extra: { code?: string; errors?: Record<string, string> } = {},
  ) {}
}

const TITLES: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
};

/** Paths that work without a profile (WebConfig.java) */
const WITHOUT_PROFILE = /^\/(users\/me$|invites\/token\/|jobs\/)/;

export async function handleMockRequest(req: MockRequest): Promise<unknown> {
  await new Promise((resolve) => setTimeout(resolve, devLatency ?? LATENCY_MS));

  for (const r of routes) {
    if (r.method !== req.method) continue;
    const match = r.regex.exec(req.path);
    if (!match) continue;

    const params: Record<string, string> = {};
    r.keys.forEach((key, i) => {
      params[key] = decodeURIComponent(match[i + 1] ?? '');
    });
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Body;

    const ctx: Ctx = { params, query: req.query, body, devUserId: req.devUserId };
    try {
      if (!WITHOUT_PROFILE.test(req.path)) me(ctx);
      return r.handler(ctx);
    } catch (error) {
      if (error instanceof HttpFail) {
        throw new ApiError(error.status, req.path, {
          status: error.status,
          title: TITLES[error.status] ?? 'Error',
          detail: error.detail,
          ...error.extra,
        });
      }
      throw error;
    }
  }
  throw new ApiError(404, req.path, { status: 404, title: 'Not Found', detail: `No mock for ${req.method} ${req.path}` });
}

// ---------- Helpers ----------

const notFound = (resource: string, id: unknown) => new HttpFail(404, `${resource} not found: ${String(id)}`);
const conflict = (detail: string) => new HttpFail(409, detail);
const badRequest = (detail: string) => new HttpFail(400, detail);
const forbidden = (detail: string) => new HttpFail(403, detail);

function intParam(ctx: Ctx, key: string): number {
  const value = Number(ctx.params[key]);
  if (!Number.isInteger(value)) throw badRequest(`Invalid ${key}: ${ctx.params[key] ?? ''}`);
  return value;
}

function strParam(ctx: Ctx, key: string): string {
  return ctx.params[key] ?? '';
}

function nextId(rows: ReadonlyArray<{ id: number }>): number {
  return rows.reduce((max, r) => Math.max(max, r.id), 0) + 1;
}

function blankToNull(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
}

function optional<T>(value: unknown): T | null {
  return value === undefined || value === null ? null : (value as T);
}

/** Bean Validation stand-in: 400 "Validation failed" with { errors: { field: message } } */
function validate(body: Body, rules: Record<string, 'notNull' | 'notBlank' | 'email'>) {
  const errors: Record<string, string> = {};
  for (const [field, rule] of Object.entries(rules)) {
    const value = body[field];
    if (rule === 'notNull' && (value === null || value === undefined)) {
      errors[field] = 'must not be null';
    } else if ((rule === 'notBlank' || rule === 'email') && (typeof value !== 'string' || value.trim() === '')) {
      errors[field] = 'must not be blank';
    } else if (rule === 'email' && typeof value === 'string' && !/^[^@\s]+@[^@\s]+$/.test(value.trim())) {
      errors[field] = 'must be a well-formed email address';
    }
  }
  if (Object.keys(errors).length > 0) throw new HttpFail(400, 'Validation failed', { errors });
}

/** Spring-style paging: ?page (0-based) &size &sort=field,dir (repeatable) */
function paginate<T extends object>(items: T[], query: URLSearchParams, defaults: { sort: string; size: number }): Page<T> {
  const page = Math.max(0, Number(query.get('page') ?? 0) || 0);
  const size = Math.max(1, Number(query.get('size') ?? defaults.size) || defaults.size);
  const sorts = query.getAll('sort').length > 0 ? query.getAll('sort') : [defaults.sort];

  const sorted = [...items].sort((a, b) => {
    for (const sort of sorts) {
      const [path = '', dir = 'asc'] = sort.split(',');
      const key = path.split('.').pop() ?? path; // "project.projectCode" → "projectCode"
      const result = compareValues((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]);
      if (result !== 0) return dir.toLowerCase() === 'desc' ? -result : result;
    }
    return 0;
  });

  return {
    content: sorted.slice(page * size, page * size + size),
    page: { size, number: page, totalElements: items.length, totalPages: Math.ceil(items.length / size) },
  };
}

function compareValues(a: unknown, b: unknown): number {
  if (a === b) return 0;
  if (a === null || a === undefined) return 1; // nulls last
  if (b === null || b === undefined) return -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b));
}

// ---------- Current user (CurrentUser.java) ----------

function me(ctx: Ctx): UserRow {
  const id = ctx.devUserId ?? 'dev-admin';
  const user = db.users.find((u) => u.id === id);
  if (!user) throw forbidden('No user profile for this account. Accept an invite first.');
  if (user.removedAt) throw forbidden('Your access was removed. Ask an admin to invite you again.');
  return user;
}

function requireAdmin(ctx: Ctx): UserRow {
  const user = me(ctx);
  if (user.role !== 'admin') throw forbidden('Admin only');
  return user;
}

// ---------- Joins (row → response) ----------

function findUser(id: string | null) {
  return id === null ? undefined : db.users.find((u) => u.id === id);
}

function findQuotation(id: number) {
  const q = db.quotations.find((x) => x.id === id);
  if (!q) throw notFound('Quotation', id);
  return q;
}

function findPurchaseOrder(id: number) {
  const po = db.purchaseOrders.find((x) => x.id === id);
  if (!po) throw notFound('Purchase order', id);
  return po;
}

function findProject(id: number): ProjectRow {
  const p = db.projects.find((x) => x.id === id);
  if (!p) throw notFound('Project', id);
  return p;
}

function toProject(p: ProjectRow): Project {
  const { statusUpdatedAt, ...row } = p;
  void statusUpdatedAt; // internal only, like the Java entity field
  const po = p.poId === null ? undefined : db.purchaseOrders.find((x) => x.id === p.poId);
  return {
    ...row,
    quotationNo: db.quotations.find((q) => q.id === p.quotationId)?.quotationNo ?? '',
    poNo: po?.poNo ?? null,
    createdByName: findUser(p.createdById)?.fullName ?? null,
    rejectedCount: db.rounds.filter((r) => r.projectId === p.id && r.decision === 'disapproved').length,
    sharesPoWith:
      p.poId === null
        ? null
        : (db.projects
            .filter((o) => o.poId === p.poId && o.id !== p.id)
            .map((o) => o.projectCode)
            .sort()[0] ?? null),
  };
}

function toPurchaseOrder(po: { id: number; poNo: string; quotationId: number }): PurchaseOrder {
  return { ...po, quotationNo: db.quotations.find((q) => q.id === po.quotationId)?.quotationNo ?? '' };
}

function toBilling(b: BillingRow): BillingRecord {
  const project = db.projects.find((p) => p.id === b.projectId);
  return { ...b, projectCode: project?.projectCode ?? '', projectDescription: project?.description ?? null };
}

function toUser(u: UserRow): User {
  return { id: u.id, fullName: u.fullName, email: u.email, role: u.role, createdAt: u.createdAt };
}

function toInvite(i: InviteRow): Invite {
  const { token, ...row } = i;
  void token; // never sent in API responses
  return { ...row, invitedByName: findUser(i.invitedById)?.fullName ?? null };
}

function toNotification(n: { userId: string } & Notification): Notification {
  const { userId, ...row } = n;
  void userId;
  return row;
}

function toRound(r: RoundRow): SubmissionRound {
  const { submittedById, ...row } = r;
  return { ...row, submittedByName: findUser(submittedById)?.fullName ?? null };
}

function toSettings(s: SettingsRow): NotificationSettings {
  const { userId, ...row } = s;
  void userId;
  return row;
}

// ---------- Side effects (activity log, version bump, notifications) ----------

function logActivity(projectId: number, userId: string | null, field: string, oldValue: unknown, newValue: unknown) {
  db.activity.push({
    id: nextId(db.activity),
    projectId,
    userId,
    field,
    oldValue: oldValue === null || oldValue === undefined ? null : String(oldValue),
    newValue: newValue === null || newValue === undefined ? null : String(newValue),
    createdAt: nowLocal(),
  });
}

/** What Hibernate does on every UPDATE of a project: @Version + 1, @UpdateTimestamp */
function touch(p: ProjectRow) {
  p.version += 1;
  p.updatedAt = nowLocal();
}

/** Notify every active user except whoever caused it */
function notify(project: ProjectRow, type: NotificationType, message: string, actorId: string | null) {
  const actorName = findUser(actorId)?.fullName ?? null;
  for (const user of db.users.filter((u) => !u.removedAt && u.id !== actorId)) {
    db.notifications.push({
      actorName,
      id: nextId(db.notifications),
      userId: user.id,
      projectId: project.id,
      projectCode: project.projectCode,
      type,
      message,
      readAt: null,
      createdAt: nowLocal(),
    });
  }
}

function requireNotArchived(p: ProjectRow) {
  if (p.archivedAt) throw conflict(`Project ${p.projectCode} is archived. Restore it first.`);
}

// ---------- Projects (ProjectService.java) ----------

interface Filter {
  q: string | null;
  category: string | null;
  workStatus: string | null;
  clientStatus: string | null;
}

function readFilter(query: URLSearchParams): Filter {
  return {
    q: query.get('q'),
    category: query.get('category'),
    workStatus: query.get('workStatus'),
    clientStatus: query.get('clientStatus'),
  };
}

function inTab(p: ProjectRow, tab: ProjectTab): boolean {
  if (tab === 'archive') return p.archivedAt !== null;
  if (tab === 'cancelled') return p.archivedAt === null && p.workUpdate === 'cancelled';
  return p.archivedAt === null && p.workUpdate !== 'cancelled';
}

function matchesFilter(p: ProjectRow, f: Filter): boolean {
  if (f.category && p.category !== f.category) return false;
  if (f.workStatus && p.workStatus !== f.workStatus) return false;
  if (f.clientStatus && p.statusToClient !== f.clientStatus) return false;
  if (f.q && f.q.trim()) {
    const q = f.q.trim().toLowerCase();
    const project = toProject(p);
    const haystack = [project.projectCode, project.quotationNo, project.poNo, project.description];
    if (!haystack.some((v) => v?.toLowerCase().includes(q))) return false;
  }
  return true;
}

function readTab(query: URLSearchParams): ProjectTab {
  const tab = query.get('tab') ?? 'active';
  if (tab !== 'active' && tab !== 'cancelled' && tab !== 'archive') throw badRequest(`Invalid tab: ${tab}`);
  return tab;
}

function nextProjectCode(): string {
  const prefix = `PRJ-${manilaNow().getFullYear()}-`;
  const last = db.projects
    .map((p) => p.projectCode)
    .filter((code) => code.startsWith(prefix))
    .sort()
    .pop();
  const next = last ? Number(last.slice(prefix.length)) + 1 : 1;
  return prefix + String(next).padStart(4, '0');
}

route('GET', '/projects', (ctx) => {
  const tab = readTab(ctx.query);
  const filter = readFilter(ctx.query);
  const rows = db.projects.filter((p) => inTab(p, tab) && matchesFilter(p, filter)).map(toProject);
  return paginate(rows, ctx.query, { sort: 'createdAt,desc', size: 20 });
});

route('GET', '/projects/counts', (ctx): ProjectCounts => {
  const filter = readFilter(ctx.query);
  const count = (tab: ProjectTab) => db.projects.filter((p) => inTab(p, tab) && matchesFilter(p, filter)).length;
  return { active: count('active'), cancelled: count('cancelled'), archive: count('archive') };
});

route('GET', '/projects/:id', (ctx) => toProject(findProject(intParam(ctx, 'id'))));

route('POST', '/projects', (ctx) => {
  validate(ctx.body, { quotationId: 'notNull', category: 'notNull' });
  const admin = requireAdmin(ctx);
  const quotation = findQuotation(Number(ctx.body.quotationId));
  const poId = optional<number>(ctx.body.poId);
  if (poId !== null) {
    const po = findPurchaseOrder(poId);
    if (po.quotationId !== quotation.id) throw badRequest(`PO ${po.poNo} belongs to a different quotation`);
  }

  const now = nowLocal();
  const row: ProjectRow = {
    id: nextId(db.projects),
    projectCode: nextProjectCode(),
    quotationId: quotation.id,
    poId,
    category: ctx.body.category as ProjectRow['category'],
    description: optional(ctx.body.description),
    poDate: optional(ctx.body.poDate),
    contractAmount: optional(ctx.body.contractAmount),
    workStatus: optional(ctx.body.workStatus),
    startDate: optional(ctx.body.startDate),
    completionDate: optional(ctx.body.completionDate),
    serviceReport: optional(ctx.body.serviceReport),
    cocCow: optional(ctx.body.cocCow),
    workUpdate: optional(ctx.body.workUpdate),
    statusToClient: null, // only submissions and billing set it
    billingStatus: 'ongoing',
    archivedAt: null,
    createdById: admin.id,
    createdAt: now,
    updatedAt: now,
    version: 0,
    statusUpdatedAt: now,
  };
  db.projects.push(row);
  logActivity(row.id, admin.id, 'project', null, 'created');
  return toProject(row);
});

const CLEARABLE: Record<string, { logName: string; status: boolean }> = {
  poId: { logName: 'po', status: false },
  description: { logName: 'description', status: false },
  poDate: { logName: 'po_date', status: false },
  contractAmount: { logName: 'contract_amount', status: false },
  workStatus: { logName: 'work_status', status: true },
  startDate: { logName: 'start_date', status: false },
  completionDate: { logName: 'completion_date', status: false },
  serviceReport: { logName: 'service_report', status: true },
  cocCow: { logName: 'coc_cow', status: true },
  workUpdate: { logName: 'work_update', status: true },
};

route('PATCH', '/projects/:id', (ctx) => {
  validate(ctx.body, { version: 'notNull' });
  const admin = requireAdmin(ctx);
  const p = findProject(intParam(ctx, 'id'));
  if (p.version !== ctx.body.version) {
    throw new HttpFail(409, `Someone else just changed ${p.projectCode}. Showing the latest version.`, { code: 'stale_version' });
  }
  if (p.archivedAt) throw conflict("Archived projects can't be edited. Restore it first.");

  const row = p as unknown as Record<string, unknown>;
  const wasOkForBilling = p.workUpdate === 'ok_for_billing';
  let changedAny = false;
  const change = (key: keyof ProjectRow, logName: string): boolean => {
    const newValue = ctx.body[key];
    if (newValue === null || newValue === undefined || newValue === row[key]) return false;
    logActivity(p.id, admin.id, logName, row[key], newValue);
    row[key] = newValue;
    changedAny = true;
    return true;
  };

  change('category', 'category');
  change('description', 'description');
  change('poDate', 'po_date');
  change('contractAmount', 'contract_amount');
  change('startDate', 'start_date');
  change('completionDate', 'completion_date');
  const workUpdated = change('workUpdate', 'work_update');
  const statusChanged = [
    workUpdated,
    change('workStatus', 'work_status'),
    change('serviceReport', 'service_report'),
    change('cocCow', 'coc_cow'),
  ].some(Boolean);
  const quotationId = optional<number>(ctx.body.quotationId);
  if (quotationId !== null && quotationId !== p.quotationId) {
    const newQuotation = findQuotation(quotationId);
    logActivity(p.id, admin.id, 'quotation', db.quotations.find((q) => q.id === p.quotationId)?.quotationNo ?? null, newQuotation.quotationNo);
    p.quotationId = quotationId;
    const currentPo = p.poId === null ? undefined : db.purchaseOrders.find((x) => x.id === p.poId);
    if (currentPo && currentPo.quotationId !== quotationId && optional(ctx.body.poId) === null) {
      logActivity(p.id, admin.id, 'po', currentPo.poNo, null);
      p.poId = null;
    }
    changedAny = true;
  }

  const poId = optional<number>(ctx.body.poId);
  if (poId !== null && poId !== p.poId) {
    const newPo = findPurchaseOrder(poId);
    if (newPo.quotationId !== p.quotationId) throw badRequest(`PO ${newPo.poNo} belongs to a different quotation`);
    const currentPo = p.poId === null ? undefined : db.purchaseOrders.find((x) => x.id === p.poId);
    logActivity(p.id, admin.id, 'po', currentPo?.poNo ?? null, newPo.poNo);
    p.poId = poId;
    changedAny = true;
  }

  // "clear": fields to empty (ClearableField in UpdateProjectRequest.java)
  let statusCleared = false;
  for (const field of Array.isArray(ctx.body.clear) ? (ctx.body.clear as unknown[]) : []) {
    const rule = CLEARABLE[String(field)];
    if (!rule) throw badRequest('Failed to read request');
    const oldValue = field === 'poId'
      ? (db.purchaseOrders.find((x) => x.id === p.poId)?.poNo ?? null)
      : (row[String(field)] as string | null);
    if (oldValue === null) continue;
    logActivity(p.id, admin.id, rule.logName, oldValue, null);
    row[String(field)] = null;
    changedAny = true;
    if (rule.status) statusCleared = true;
  }

  // Rule 5: an approved (or invoicing) project that leaves OK for billing has to be submitted again
  if (wasOkForBilling && p.workUpdate !== 'ok_for_billing' && (p.statusToClient === 'approved' || p.statusToClient === 'invoicing')) {
    setStatusToClient(p, 'back_to_work_update', admin.id);
  }

  if (statusChanged || statusCleared) p.statusUpdatedAt = nowLocal();
  if (changedAny) touch(p);
  if (workUpdated) notify(p, 'work_updates', `${p.projectCode} work updates set to ${labelOf(WORK_UPDATE, p.workUpdate)} by ${admin.fullName}.`, admin.id);
  return toProject(p);
});

route('POST', '/projects/:id/archive', (ctx) => {
  const admin = requireAdmin(ctx);
  const p = findProject(intParam(ctx, 'id'));
  if (p.archivedAt) throw conflict('Project is already archived');
  p.archivedAt = nowLocal();
  logActivity(p.id, admin.id, 'archived_at', null, p.archivedAt);
  notify(p, 'archived', `${p.projectCode} was archived by ${admin.fullName}.`, admin.id);
  touch(p);
  return toProject(p);
});

route('POST', '/projects/:id/restore', (ctx) => {
  const admin = requireAdmin(ctx);
  const p = findProject(intParam(ctx, 'id'));
  if (!p.archivedAt) throw conflict('Project is not archived');
  logActivity(p.id, admin.id, 'archived_at', p.archivedAt, null);
  p.archivedAt = null;
  touch(p);
  return toProject(p);
});

route('DELETE', '/projects/:id', (ctx) => {
  requireAdmin(ctx);
  const id = intParam(ctx, 'id');
  const p = findProject(id);
  if (!p.archivedAt) throw conflict('Only archived projects can be deleted. Archive it first.');
  db.notifications.forEach((n) => {
    if (n.projectId === id) n.projectId = null; // the code stays, so the notification still reads right
  });
  db.activity = db.activity.filter((a) => a.projectId !== id);
  db.rounds = db.rounds.filter((r) => r.projectId !== id);
  db.billing = db.billing.filter((b) => b.projectId !== id);
  db.projects = db.projects.filter((x) => x.id !== id);
  return undefined;
});

route('GET', '/projects/:id/references', (ctx): ProjectReference[] => {
  const p = findProject(intParam(ctx, 'id'));
  return db.projects
    .filter((o) => o.quotationId === p.quotationId && o.id !== p.id)
    .sort((a, b) => a.projectCode.localeCompare(b.projectCode))
    .map((o) => ({
      id: o.id,
      projectCode: o.projectCode,
      description: o.description,
      sharedBy: p.poId !== null && o.poId === p.poId ? 'po' : 'quotation',
      archived: o.archivedAt !== null,
    }));
});

route('GET', '/projects/:id/activity', (ctx) => {
  const id = intParam(ctx, 'id');
  findProject(id);
  const rows: Activity[] = db.activity
    .filter((a) => a.projectId === id)
    .map((a) => ({ ...a, userName: findUser(a.userId)?.fullName ?? null }));
  return paginate(rows, ctx.query, { sort: 'createdAt,desc', size: 50 });
});

// ---------- Submissions (SubmissionService.java) ----------

function setStatusToClient(p: ProjectRow, status: ProjectRow['statusToClient'], actorId: string): boolean {
  if (p.statusToClient === status) return false;
  logActivity(p.id, actorId, 'status_to_client', p.statusToClient, status);
  p.statusToClient = status;
  p.statusUpdatedAt = nowLocal();
  return true;
}

route('GET', '/projects/:id/submissions', (ctx) => {
  const id = intParam(ctx, 'id');
  findProject(id);
  return db.rounds.filter((r) => r.projectId === id).sort((a, b) => a.roundNo - b.roundNo).map(toRound);
});

route('POST', '/projects/:id/submissions', (ctx) => {
  const admin = requireAdmin(ctx);
  const p = findProject(intParam(ctx, 'id'));
  requireNotArchived(p);
  const latest = db.rounds.filter((r) => r.projectId === p.id).sort((a, b) => b.roundNo - a.roundNo)[0];
  if (latest?.decision === 'awaiting') throw conflict(`Round ${latest.roundNo} is still awaiting a decision`);

  const round: RoundRow = {
    id: nextId(db.rounds),
    projectId: p.id,
    roundNo: (latest?.roundNo ?? 0) + 1,
    submittedAt: nowLocal(),
    submittedById: admin.id,
    decision: 'awaiting' as const,
    decidedAt: null,
    clientNote: null,
  };
  db.rounds.push(round);
  logActivity(p.id, admin.id, 'submission', null, `round ${round.roundNo}`);
  if (setStatusToClient(p, 'submitted', admin.id)) touch(p);
  notify(p, 'submitted', `${p.projectCode} was submitted to the client by ${admin.fullName}.`, admin.id);
  return toRound(round);
});

route('PATCH', '/projects/:id/submissions/:roundId/decision', (ctx) => {
  validate(ctx.body, { decision: 'notNull' });
  const admin = requireAdmin(ctx);
  const decision = ctx.body.decision;
  if (decision === 'awaiting') throw badRequest('Decision must be approved or disapproved');
  if (decision !== 'approved' && decision !== 'disapproved') throw badRequest(`Invalid decision: ${String(decision)}`);

  const projectId = intParam(ctx, 'id');
  const roundId = intParam(ctx, 'roundId');
  const round = db.rounds.find((r) => r.id === roundId && r.projectId === projectId);
  if (!round) throw notFound('Submission round', roundId);
  if (round.decision !== 'awaiting') throw conflict(`Round ${round.roundNo} was already ${round.decision}`);
  const p = findProject(projectId);
  requireNotArchived(p);

  round.decision = decision;
  round.decidedAt = nowLocal();
  round.clientNote = optional(ctx.body.clientNote);
  logActivity(p.id, admin.id, `round_${round.roundNo}_decision`, 'awaiting', decision);

  let changed = setStatusToClient(p, decision, admin.id);
  if (decision === 'disapproved' && p.workUpdate !== 'pending') {
    logActivity(p.id, admin.id, 'work_update', p.workUpdate, 'pending');
    p.workUpdate = 'pending';
    changed = true;
  }
  if (changed) touch(p);
  notify(
    p,
    decision,
    decision === 'approved'
      ? `${p.projectCode} was approved by the client and is ready to invoice.`
      : `${p.projectCode} was disapproved by the client. Work updates reset to Pending.`,
    admin.id,
  );
  return toRound(round);
});

route('DELETE', '/projects/:id/submissions/:roundId/decision', (ctx) => {
  const admin = requireAdmin(ctx);
  const projectId = intParam(ctx, 'id');
  const roundId = intParam(ctx, 'roundId');
  const round = db.rounds.find((r) => r.id === roundId && r.projectId === projectId);
  if (!round) throw notFound('Submission round', roundId);
  const p = findProject(projectId);
  requireNotArchived(p);
  const latest = db.rounds.filter((r) => r.projectId === projectId).sort((a, b) => b.roundNo - a.roundNo)[0];
  if (latest?.id !== round.id) throw conflict("Only the latest round's approval can be undone");
  if (round.decision !== 'approved') throw conflict(`Round ${round.roundNo} isn't approved`);
  if (p.billingStatus !== 'ongoing') throw conflict(`${p.projectCode} is already invoiced. Remove its billing record first.`);

  round.decision = 'awaiting';
  round.decidedAt = null;
  round.clientNote = null;
  logActivity(p.id, admin.id, `round_${round.roundNo}_decision`, 'approved', 'awaiting');
  if (setStatusToClient(p, 'submitted', admin.id)) touch(p);
  return toRound(round);
});

// ---------- Billing (BillingService.java) ----------

function billingMatches(b: BillingRow, status: string | null, q: string | null): boolean {
  const project = db.projects.find((p) => p.id === b.projectId);
  if (!project || project.archivedAt) return false;
  if (status && b.status !== status) return false;
  if (q && q.trim()) {
    const needle = q.trim().toLowerCase();
    return project.projectCode.toLowerCase().includes(needle) || (b.invoiceNo?.toLowerCase().includes(needle) ?? false);
  }
  return true;
}

function findBilling(id: number): BillingRow {
  const b = db.billing.find((x) => x.id === id);
  if (!b) throw notFound('Billing record', id);
  return b;
}

function requireUniqueInvoiceNo(invoiceNo: string | null) {
  if (invoiceNo && db.billing.some((b) => b.invoiceNo === invoiceNo)) {
    throw conflict(`Invoice number already exists: ${invoiceNo}`);
  }
}

function readBillingStatus(value: unknown): BillingStatus {
  if (!BILLING_STATUS.some((s) => s.value === value)) throw badRequest(`Invalid status: ${String(value)}`);
  return value as BillingStatus;
}

function syncProjectStatus(p: ProjectRow, status: BillingStatus, actorId: string) {
  // Status to client follows billing: approved ⇄ invoicing
  if (status !== 'ongoing' && p.statusToClient === 'approved') {
    if (setStatusToClient(p, 'invoicing', actorId)) touch(p);
  } else if (status === 'ongoing' && p.statusToClient === 'invoicing') {
    if (setStatusToClient(p, 'approved', actorId)) touch(p);
  }
  if (p.billingStatus === status) return;
  logActivity(p.id, actorId, 'billing_status', p.billingStatus, status);
  p.billingStatus = status;
  touch(p);
  if (status === 'invoicing') notify(p, 'invoicing', `${p.projectCode} moved to invoicing by ${findUser(actorId)?.fullName ?? 'an admin'}.`, actorId);
}

route('GET', '/billing', (ctx) => {
  const rows = db.billing.filter((b) => billingMatches(b, ctx.query.get('status'), ctx.query.get('q'))).map(toBilling);
  return paginate(rows, ctx.query, { sort: 'project.projectCode', size: 20 });
});

route('GET', '/billing/counts', (ctx): BillingCounts => {
  const q = ctx.query.get('q');
  const count = (status: BillingStatus) => db.billing.filter((b) => billingMatches(b, status, q)).length;
  const ongoing = count('ongoing');
  const invoicing = count('invoicing');
  const collectionDone = count('collection_done');
  return { all: ongoing + invoicing + collectionDone, ongoing, invoicing, collectionDone };
});

route('GET', '/billing/billable-projects', (): BillableProject[] =>
  db.projects
    .filter((p) => !p.archivedAt && !db.billing.some((b) => b.projectId === p.id))
    .sort((a, b) => a.projectCode.localeCompare(b.projectCode))
    .map((p) => ({ id: p.id, projectCode: p.projectCode, description: p.description })),
);

route('GET', '/billing/:id', (ctx) => toBilling(findBilling(intParam(ctx, 'id'))));

route('GET', '/projects/:id/billing', (ctx) => {
  const id = intParam(ctx, 'id');
  findProject(id);
  const b = db.billing.find((x) => x.projectId === id);
  return b ? toBilling(b) : undefined; // undefined = 204 No Content
});

route('POST', '/billing', (ctx) => {
  validate(ctx.body, { status: 'notNull' });
  const admin = requireAdmin(ctx);
  const status = readBillingStatus(ctx.body.status);
  const projectId = optional<number>(ctx.body.projectId);
  if (projectId === null) throw badRequest('projectId is required');
  const p = findProject(projectId);
  requireNotArchived(p);
  if (db.billing.some((b) => b.projectId === p.id)) throw conflict(`${p.projectCode} already has a billing record`);

  const invoiceNo = blankToNull(ctx.body.invoiceNo);
  requireUniqueInvoiceNo(invoiceNo);
  const now = nowLocal();
  const row: BillingRow = {
    id: nextId(db.billing),
    projectId: p.id,
    invoiceNo,
    invoiceDate: optional(ctx.body.invoiceDate),
    collectedDate: optional(ctx.body.collectedDate),
    status,
    createdAt: now,
    updatedAt: now,
  };
  db.billing.push(row);
  logActivity(p.id, admin.id, 'billing', null, 'record added');
  syncProjectStatus(p, status, admin.id);
  return toBilling(row);
});

route('PUT', '/billing/:id', (ctx) => {
  validate(ctx.body, { status: 'notNull' });
  const admin = requireAdmin(ctx);
  const status = readBillingStatus(ctx.body.status);
  const b = findBilling(intParam(ctx, 'id'));
  const p = findProject(b.projectId);
  requireNotArchived(p);

  const invoiceNo = blankToNull(ctx.body.invoiceNo);
  if (invoiceNo !== b.invoiceNo) {
    requireUniqueInvoiceNo(invoiceNo);
    logActivity(p.id, admin.id, 'invoice_no', b.invoiceNo, invoiceNo);
    b.invoiceNo = invoiceNo;
  }
  const invoiceDate = optional<string>(ctx.body.invoiceDate);
  if (invoiceDate !== b.invoiceDate) {
    logActivity(p.id, admin.id, 'invoice_date', b.invoiceDate, invoiceDate);
    b.invoiceDate = invoiceDate;
  }
  const collectedDate = optional<string>(ctx.body.collectedDate);
  if (collectedDate !== b.collectedDate) {
    logActivity(p.id, admin.id, 'collected_date', b.collectedDate, collectedDate);
    b.collectedDate = collectedDate;
  }
  b.status = status;
  b.updatedAt = nowLocal();
  syncProjectStatus(p, status, admin.id);
  return toBilling(b);
});

route('DELETE', '/billing/:id', (ctx) => {
  const admin = requireAdmin(ctx);
  const b = findBilling(intParam(ctx, 'id'));
  const p = findProject(b.projectId);
  requireNotArchived(p);
  logActivity(p.id, admin.id, 'billing', 'record removed', null);
  db.billing = db.billing.filter((x) => x.id !== b.id);
  syncProjectStatus(p, 'ongoing', admin.id);
  return undefined;
});

// ---------- Quotations & purchase orders ----------

route('GET', '/quotations', (ctx) => {
  const q = ctx.query.get('q')?.trim().toLowerCase();
  const rows = q ? db.quotations.filter((x) => x.quotationNo.toLowerCase().includes(q)) : db.quotations;
  return paginate([...rows], ctx.query, { sort: 'quotationNo', size: 20 });
});

route('GET', '/quotations/:id', (ctx) => findQuotation(intParam(ctx, 'id')));

route('GET', '/quotations/:id/purchase-orders', (ctx) => {
  const id = intParam(ctx, 'id');
  findQuotation(id);
  return db.purchaseOrders.filter((po) => po.quotationId === id).map(toPurchaseOrder);
});

route('POST', '/quotations', (ctx) => {
  validate(ctx.body, { quotationNo: 'notBlank' });
  requireAdmin(ctx);
  const quotationNo = String(ctx.body.quotationNo).trim();
  if (db.quotations.some((q) => q.quotationNo === quotationNo)) throw conflict(`Quotation number already exists: ${quotationNo}`);
  const row = { id: nextId(db.quotations), quotationNo };
  db.quotations.push(row);
  return row;
});

route('PUT', '/quotations/:id', (ctx) => {
  validate(ctx.body, { quotationNo: 'notBlank' });
  requireAdmin(ctx);
  const q = findQuotation(intParam(ctx, 'id'));
  const quotationNo = String(ctx.body.quotationNo).trim();
  if (quotationNo !== q.quotationNo && db.quotations.some((x) => x.quotationNo === quotationNo)) {
    throw conflict(`Quotation number already exists: ${quotationNo}`);
  }
  q.quotationNo = quotationNo;
  return q;
});

route('GET', '/purchase-orders', (ctx) =>
  paginate(db.purchaseOrders.map(toPurchaseOrder), ctx.query, { sort: 'poNo', size: 20 }),
);

route('GET', '/purchase-orders/:id', (ctx) => toPurchaseOrder(findPurchaseOrder(intParam(ctx, 'id'))));

route('POST', '/purchase-orders', (ctx) => {
  validate(ctx.body, { poNo: 'notBlank', quotationId: 'notNull' });
  requireAdmin(ctx);
  const poNo = String(ctx.body.poNo).trim();
  if (db.purchaseOrders.some((po) => po.poNo === poNo)) throw conflict(`PO number already exists: ${poNo}`);
  const quotation = findQuotation(Number(ctx.body.quotationId));
  const row = { id: nextId(db.purchaseOrders), poNo, quotationId: quotation.id };
  db.purchaseOrders.push(row);
  return toPurchaseOrder(row);
});

route('PUT', '/purchase-orders/:id', (ctx) => {
  validate(ctx.body, { poNo: 'notBlank', quotationId: 'notNull' });
  requireAdmin(ctx);
  const po = findPurchaseOrder(intParam(ctx, 'id'));
  const poNo = String(ctx.body.poNo).trim();
  if (poNo !== po.poNo && db.purchaseOrders.some((x) => x.poNo === poNo)) throw conflict(`PO number already exists: ${poNo}`);
  const quotationId = Number(ctx.body.quotationId);
  if (quotationId !== po.quotationId && db.projects.some((p) => p.poId === po.id)) {
    throw conflict(`PO ${po.poNo} is used by projects, so its quotation can't change`);
  }
  findQuotation(quotationId);
  po.poNo = poNo;
  po.quotationId = quotationId;
  return toPurchaseOrder(po);
});

// ---------- Users (UserService.java) ----------

function findActiveUser(id: string): UserRow {
  const user = db.users.find((u) => u.id === id && !u.removedAt);
  if (!user) throw notFound('User', id);
  return user;
}

function requireAnotherAdmin() {
  if (db.users.filter((u) => u.role === 'admin' && !u.removedAt).length <= 1) {
    throw conflict('There must always be at least one admin');
  }
}

route('GET', '/users/me', (ctx) => toUser(me(ctx)));

route('GET', '/users', (ctx) =>
  paginate(db.users.filter((u) => !u.removedAt).map(toUser), ctx.query, { sort: 'fullName', size: 20 }),
);

route('GET', '/users/:id', (ctx) => toUser(findActiveUser(strParam(ctx, 'id'))));

route('DELETE', '/users/:id', (ctx) => {
  const admin = requireAdmin(ctx);
  const user = findActiveUser(strParam(ctx, 'id'));
  if (user.id === admin.id) throw conflict("You can't remove yourself");
  if (user.role === 'admin') requireAnotherAdmin();
  user.removedAt = nowLocal();
  return undefined;
});

route('PATCH', '/users/:id/role', (ctx) => {
  validate(ctx.body, { role: 'notNull' });
  requireAdmin(ctx);
  const user = findActiveUser(strParam(ctx, 'id'));
  const role = ctx.body.role;
  if (role !== 'admin' && role !== 'viewer') throw badRequest(`Invalid role: ${String(role)}`);
  if (user.role === 'admin' && role !== 'admin') requireAnotherAdmin();
  user.role = role;
  return toUser(user);
});

// ---------- Invites (InviteService.java) ----------

function isPending(i: InviteRow): boolean {
  return i.acceptedAt === null && i.expiresAt > nowLocal();
}

function findInviteByToken(token: string): InviteRow {
  const invite = db.invites.find((i) => i.token === token);
  if (!invite) throw notFound('Invite', token);
  return invite;
}

route('GET', '/invites', (ctx) => {
  requireAdmin(ctx);
  return db.invites.filter((i) => i.acceptedAt === null).map(toInvite);
});

route('POST', '/invites', (ctx) => {
  validate(ctx.body, { email: 'email', fullName: 'notBlank', role: 'notNull' });
  const admin = requireAdmin(ctx);
  const email = String(ctx.body.email).trim().toLowerCase();
  if (db.users.some((u) => u.email === email && !u.removedAt)) throw conflict('A user with this email already exists');
  if (db.invites.some((i) => i.email === email && isPending(i))) throw conflict('This email already has a pending invite');
  db.invites = db.invites.filter((i) => !(i.email === email && i.acceptedAt === null)); // only expired ones are left

  const invite: InviteRow = {
    id: nextId(db.invites),
    token: crypto.randomUUID(),
    email,
    fullName: String(ctx.body.fullName).trim(),
    role: ctx.body.role as InviteRow['role'],
    invitedById: admin.id,
    expiresAt: nowLocal(7), // invites last 7 days
    acceptedAt: null,
  };
  db.invites.push(invite);
  console.info(`[mock] Invite link for ${email}: ${window.location.origin}/invite/${invite.token}`);
  return toInvite(invite);
});

route('GET', '/invites/token/:token', (ctx): InviteLookup => {
  const invite = findInviteByToken(strParam(ctx, 'token'));
  const status = invite.acceptedAt !== null ? 'accepted' : isPending(invite) ? 'pending' : 'expired';
  return {
    email: invite.email,
    fullName: invite.fullName,
    role: invite.role,
    invitedByName: findUser(invite.invitedById)?.fullName ?? null,
    expiresAt: invite.expiresAt,
    status,
  };
});

route('POST', '/invites/token/:token/accept', (ctx) => {
  const invite = findInviteByToken(strParam(ctx, 'token'));
  if (!isPending(invite)) throw conflict('This invite has expired or was already used');

  // Local mode has no Supabase account to take the id from, so one is made up (like the dev backend)
  const user: UserRow = {
    id: `local-${crypto.randomUUID()}`,
    fullName: invite.fullName,
    email: invite.email,
    role: invite.role,
    createdAt: nowLocal(),
    removedAt: null,
  };
  db.users.push(user);
  db.settings.push(defaultSettings(user.id));
  invite.acceptedAt = nowLocal();
  return toUser(user);
});

route('DELETE', '/invites/:id', (ctx) => {
  requireAdmin(ctx);
  const id = intParam(ctx, 'id');
  const invite = db.invites.find((i) => i.id === id);
  if (!invite) throw notFound('Invite', id);
  if (invite.acceptedAt !== null) throw conflict('Invite was already accepted');
  db.invites = db.invites.filter((i) => i.id !== id);
  return undefined;
});

// ---------- Notifications (NotificationService.java) ----------

function settingsFor(userId: string): SettingsRow {
  let settings = db.settings.find((s) => s.userId === userId);
  if (!settings) {
    settings = defaultSettings(userId);
    db.settings.push(settings);
  }
  return settings;
}

route('GET', '/notifications', (ctx) => {
  const userId = me(ctx).id;
  const unreadOnly = ctx.query.get('unreadOnly') === 'true';
  const group = ctx.query.get('group') as NotificationGroup | null;
  const rows = db.notifications
    .filter((n) => n.userId === userId)
    .filter((n) => !unreadOnly || n.readAt === null)
    .filter((n) => !group || NOTIFICATION_TYPE_GROUP[n.type] === group)
    .map(toNotification);
  return paginate(rows, ctx.query, { sort: 'createdAt,desc', size: 20 });
});

route('GET', '/notifications/unread-count', (ctx) => {
  const userId = me(ctx).id;
  return { count: db.notifications.filter((n) => n.userId === userId && n.readAt === null).length };
});

route('PATCH', '/notifications/:id/read', (ctx) => {
  const userId = me(ctx).id;
  const id = intParam(ctx, 'id');
  const n = db.notifications.find((x) => x.id === id && x.userId === userId);
  if (!n) throw notFound('Notification', id);
  n.readAt ??= nowLocal();
  return toNotification(n);
});

route('POST', '/notifications/read-all', (ctx) => {
  const userId = me(ctx).id;
  const now = nowLocal();
  db.notifications.forEach((n) => {
    if (n.userId === userId && n.readAt === null) n.readAt = now;
  });
  return undefined;
});

route('GET', '/notifications/settings', (ctx) => toSettings(settingsFor(me(ctx).id)));

route('PUT', '/notifications/settings', (ctx) => {
  const fields = ['emailEnabled', 'frequency', 'onSubmitted', 'onApproved', 'onDisapproved', 'onInvoicing', 'onDueSoon', 'onWorkUpdates', 'onArchived'] as const;
  validate(ctx.body, Object.fromEntries(fields.map((f) => [f, 'notNull' as const])));
  const settings = settingsFor(me(ctx).id);
  Object.assign(settings, Object.fromEntries(fields.map((f) => [f, ctx.body[f]])), { updatedAt: nowLocal() });
  return toSettings(settings);
});

// ---------- Dashboard (DashboardService.java) ----------

route('GET', '/dashboard', (): Dashboard => {
  const active = db.projects.filter((p) => inTab(p, 'active'));
  const count = (test: (p: ProjectRow) => boolean) => active.filter(test).length;

  // "YYYY-MM-DD" strings compare correctly as text
  const today = day(0);
  const last = day(14);
  const inRange = (date: string | null): date is string => date !== null && date >= today && date <= last;

  const schedule: ScheduleItem[] = active
    .flatMap((p) => [
      ...(inRange(p.startDate) ? [{ projectId: p.id, projectCode: p.projectCode, description: p.description, date: p.startDate, kind: 'start' as const }] : []),
      ...(inRange(p.completionDate) ? [{ projectId: p.id, projectCode: p.projectCode, description: p.description, date: p.completionDate, kind: 'completion' as const }] : []),
    ])
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 5);

  const cutoff = nowLocal(-30);
  const worthALook: FollowUpItem[] = active
    .filter((p) => p.billingStatus !== 'collection_done' && p.statusUpdatedAt <= cutoff)
    .sort((a, b) => a.statusUpdatedAt.localeCompare(b.statusUpdatedAt))
    .slice(0, 5)
    .map((p) => ({
      projectId: p.id,
      projectCode: p.projectCode,
      description: p.description,
      lastStatusUpdate: p.statusUpdatedAt,
      daysSinceUpdate: Math.floor((manilaNow().getTime() - new Date(p.statusUpdatedAt).getTime()) / 86_400_000),
    }));

  return {
    totalActive: active.length,
    kpis: {
      activeWork: count((p) => p.workStatus === 'ongoing'),
      submitted: count((p) => p.statusToClient === 'submitted'),
      approved: count((p) => p.statusToClient === 'approved'),
      disapproved: count((p) => p.statusToClient === 'disapproved'),
    },
    schedule,
    worthALook,
    workStatus: WORK_STATUS.map((s) => ({ value: s.value, count: count((p) => p.workStatus === s.value) })),
    category: CATEGORY.map((c) => ({ value: c.value, count: count((p) => p.category === c.value) })),
  };
});
