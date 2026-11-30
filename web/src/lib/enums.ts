/** Every dropdown, filter and badge value; value matches the backend enum */

/** Badge styles (see StatusBadge.tsx) */
export type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'danger' | 'solid' | 'outline' | 'muted';

export interface Option<V extends string = string> {
  readonly value: V;
  readonly label: string;
  readonly tone: Tone;
}

// ---------- Projects ----------

export const CATEGORY = [
  { value: 'maintenance', label: 'Maintenance', tone: 'neutral' },
  { value: 'installation_project', label: 'Installation/Project', tone: 'neutral' },
  { value: 'audit', label: 'Audit', tone: 'neutral' },
  { value: 'manpower', label: 'Manpower', tone: 'neutral' },
  { value: 'testing_pqa', label: 'Testing/PQA', tone: 'neutral' },
  { value: 'deliverables', label: 'Deliverables', tone: 'neutral' },
  { value: 'others', label: 'Others', tone: 'neutral' },
] as const satisfies readonly Option[];

export const WORK_STATUS = [
  { value: 'pending', label: 'Pending', tone: 'warning' },
  { value: 'scheduled', label: 'Scheduled', tone: 'outline' },
  { value: 'ongoing', label: 'Ongoing', tone: 'info' },
  { value: 'completed', label: 'Completed', tone: 'solid' },
  { value: 'na', label: 'N/A', tone: 'neutral' },
  { value: 'unknown', label: 'Unknown', tone: 'muted' },
] as const satisfies readonly Option[];

export const SERVICE_REPORT = [
  { value: 'completed_sent_to_viber', label: 'Completed & sent to Viber', tone: 'info' },
  { value: 'sent_for_billing', label: 'Sent for billing', tone: 'info' },
  { value: 'handed_on_site', label: 'Handed on site', tone: 'info' },
  { value: 'na', label: 'N/A', tone: 'neutral' },
] as const satisfies readonly Option[];

export const COC_COW = [
  { value: 'submitted_online', label: 'Submitted online', tone: 'info' },
  { value: 'handed_on_site', label: 'Handed on site', tone: 'info' },
  { value: 'na', label: 'N/A', tone: 'neutral' },
] as const satisfies readonly Option[];

export const WORK_UPDATE = [
  { value: 'pending', label: 'Pending', tone: 'warning' },
  { value: 'ok_for_billing', label: 'OK for billing', tone: 'solid' },
  { value: 'cancelled', label: 'Cancelled', tone: 'danger' },
] as const satisfies readonly Option[];

export const STATUS_TO_CLIENT = [
  { value: 'submitted', label: 'Submitted to client', tone: 'warning' },
  { value: 'invoicing', label: 'Invoicing', tone: 'info' },
  { value: 'approved', label: 'Approved', tone: 'success' },
  { value: 'disapproved', label: 'Disapproved', tone: 'danger' },
  { value: 'back_to_work_update', label: 'Back to work update', tone: 'warning' },
] as const satisfies readonly Option[];

export const BILLING_STATUS = [
  { value: 'ongoing', label: 'Ongoing', tone: 'neutral' },
  { value: 'invoicing', label: 'Invoicing', tone: 'info' },
  { value: 'collection_done', label: 'Collection done', tone: 'success' },
] as const satisfies readonly Option[];

export const PROJECT_TAB = [
  { value: 'active', label: 'Active', tone: 'neutral' },
  { value: 'cancelled', label: 'Cancelled', tone: 'neutral' },
  { value: 'archive', label: 'Archive', tone: 'neutral' },
] as const satisfies readonly Option[];

// ---------- Submissions ----------

export const DECISION = [
  { value: 'awaiting', label: 'Awaiting decision', tone: 'warning' },
  { value: 'approved', label: 'Approved', tone: 'success' },
  { value: 'disapproved', label: 'Disapproved', tone: 'danger' },
] as const satisfies readonly Option[];

// ---------- Users ----------

export const ROLE = [
  { value: 'admin', label: 'Admin', tone: 'info' },
  { value: 'viewer', label: 'Viewer', tone: 'neutral' },
] as const satisfies readonly Option[];

// ---------- Notifications ----------

export const NOTIFICATION_GROUP = [
  { value: 'billing', label: 'Billing', tone: 'neutral' },
  { value: 'work', label: 'Work', tone: 'neutral' },
] as const satisfies readonly Option[];

export const NOTIFICATION_TYPE = [
  { value: 'submitted', label: 'Submitted to client', tone: 'info' },
  { value: 'approved', label: 'Client approved', tone: 'success' },
  { value: 'disapproved', label: 'Client disapproved', tone: 'danger' },
  { value: 'invoicing', label: 'Moved to invoicing', tone: 'info' },
  { value: 'after30days', label: 'Not collected after 30 days', tone: 'warning' },
  { value: 'due_soon', label: 'Starting or due soon', tone: 'warning' },
  { value: 'work_updates', label: 'Work updates changed', tone: 'neutral' },
  { value: 'archived', label: 'Project archived', tone: 'neutral' },
] as const satisfies readonly Option[];

export const FREQUENCY = [
  { value: 'instant', label: 'Right away', tone: 'neutral' },
  { value: 'daily', label: 'Daily summary (8:00 AM)', tone: 'neutral' },
] as const satisfies readonly Option[];

// ---------- Derived types ----------

type ValueOf<T extends readonly Option[]> = T[number]['value'];

export type Category = ValueOf<typeof CATEGORY>;
export type WorkStatus = ValueOf<typeof WORK_STATUS>;
export type ServiceReport = ValueOf<typeof SERVICE_REPORT>;
export type CocCow = ValueOf<typeof COC_COW>;
export type WorkUpdate = ValueOf<typeof WORK_UPDATE>;
export type StatusToClient = ValueOf<typeof STATUS_TO_CLIENT>;
export type BillingStatus = ValueOf<typeof BILLING_STATUS>;
export type ProjectTab = ValueOf<typeof PROJECT_TAB>;
export type Decision = ValueOf<typeof DECISION>;
export type Role = ValueOf<typeof ROLE>;
export type NotificationGroup = ValueOf<typeof NOTIFICATION_GROUP>;
export type NotificationType = ValueOf<typeof NOTIFICATION_TYPE>;
export type Frequency = ValueOf<typeof FREQUENCY>;

/** Inbox tab for each notification type */
export const NOTIFICATION_TYPE_GROUP: Record<NotificationType, NotificationGroup> = {
  submitted: 'billing',
  approved: 'billing',
  disapproved: 'billing',
  invoicing: 'billing',
  after30days: 'billing',
  due_soon: 'work',
  work_updates: 'work',
  archived: 'work',
};

// ---------- Helpers ----------

/** The option for a value, or undefined for null / unknown values. */
export function optionOf<V extends string>(
  options: readonly Option<V>[],
  value: V | null | undefined,
): Option<V> | undefined {
  return value == null ? undefined : options.find((o) => o.value === value);
}

/** The label for a value, or the fallback (default "—") for null / unknown values. */
export function labelOf<V extends string>(
  options: readonly Option<V>[],
  value: V | null | undefined,
  fallback = '—',
): string {
  return optionOf(options, value)?.label ?? fallback;
}

/** Type guard for values coming from the URL (?workStatus=ongoing). */
export function isOptionValue<V extends string>(options: readonly Option<V>[], value: unknown): value is V {
  return typeof value === 'string' && options.some((o) => o.value === value);
}
