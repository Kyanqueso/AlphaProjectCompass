import type { Activity } from '@/api/projects';
import { formatAmount } from '@/lib/amount';
import { formatDate } from '@/lib/dates';
import {
  BILLING_STATUS,
  CATEGORY,
  COC_COW,
  DECISION,
  labelOf,
  SERVICE_REPORT,
  STATUS_TO_CLIENT,
  WORK_STATUS,
  WORK_UPDATE,
  type Option,
} from '@/lib/enums';

/** Turns an activity row into readable text */
const FIELDS: Record<string, { label: string; options?: readonly Option[]; date?: boolean; amount?: boolean }> = {
  category: { label: 'Category', options: CATEGORY },
  description: { label: 'PO/WO description' },
  quotation: { label: 'Quotation #' },
  po: { label: 'PO/WO #' },
  po_date: { label: 'PO/WO date created', date: true },
  contract_amount: { label: 'Contract amount', amount: true },
  work_status: { label: 'Work status', options: WORK_STATUS },
  start_date: { label: 'Start date', date: true },
  completion_date: { label: 'Completion date', date: true },
  service_report: { label: 'Service report', options: SERVICE_REPORT },
  coc_cow: { label: 'COC/COW', options: COC_COW },
  work_update: { label: 'Work updates', options: WORK_UPDATE },
  status_to_client: { label: 'Status to client', options: STATUS_TO_CLIENT },
  billing_status: { label: 'Billing status', options: BILLING_STATUS },
  invoice_no: { label: 'Invoice #' },
  invoice_date: { label: 'Invoice date', date: true },
  collected_date: { label: 'Collected date', date: true },
};

export interface ActivityText {
  /** e.g. "changed Work status" or "archived the project" */
  action: string;
  /** For field changes: old and new display values */
  change?: { from: string; to: string };
}

function display(value: string | null, field: { options?: readonly Option[]; date?: boolean; amount?: boolean }): string {
  if (value === null || value === '') return 'empty';
  if (field.options) return labelOf(field.options, value, value);
  if (field.date) return formatDate(value, value);
  if (field.amount) return formatAmount(Number(value), value);
  return value;
}

export function describeActivity(a: Activity): ActivityText {
  if (a.field === 'project') return { action: 'created the project' };
  if (a.field === 'archived_at') return { action: a.newValue ? 'archived the project' : 'restored the project' };
  if (a.field === 'submission') return { action: `submitted ${a.newValue ?? 'a round'} to the client` };
  if (a.field === 'billing') return { action: a.newValue ? 'added the billing record' : 'removed the billing record' };

  const round = /^round_(\d+)_decision$/.exec(a.field);
  if (round) return { action: `recorded round ${round[1]}: ${labelOf(DECISION, a.newValue as never, a.newValue ?? '')}` };

  const field = FIELDS[a.field];
  if (!field) return { action: `changed ${a.field.replace(/_/g, ' ')}`, change: { from: a.oldValue ?? 'empty', to: a.newValue ?? 'empty' } };
  return { action: `changed ${field.label}`, change: { from: display(a.oldValue, field), to: display(a.newValue, field) } };
}
