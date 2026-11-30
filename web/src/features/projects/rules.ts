/** Business rules shared by the project form and the edit table */
import { formatDate } from '@/lib/dates';
import { labelOf, STATUS_TO_CLIENT, WORK_UPDATE, type StatusToClient, type WorkUpdate } from '@/lib/enums';

// Rule 1
export function completionBeforeStartError(startDate: string | null | undefined, completionDate: string | null | undefined): string | null {
  if (!startDate || !completionDate || completionDate >= startDate) return null; // ISO dates compare as text
  return `Completion date can't be before the start date (${formatDate(startDate)}).`;
}

// Rule 2: a completion date means Completed, and any other status clears it
export const COMPLETED_NEEDS_DATE = 'Completed needs a completion date.';
export const RULE_2_HINT = 'A completion date sets this to Completed. Choosing another status clears the date.';

/** Work status options that can't be picked, given the completion date */
export function disabledWorkStatuses(completionDate: string | null | undefined): string[] {
  return completionDate ? [] : ['completed'];
}

// Rule 3: submitting and invoicing need Work updates = OK for billing
export function invoicingNeedsOkForBilling(workUpdate: WorkUpdate | null | undefined): string | null {
  if (workUpdate === 'ok_for_billing') return null;
  return `Invoicing needs Work updates = OK for billing (it's ${labelOf(WORK_UPDATE, workUpdate, 'not set')}).`;
}

// Rule 5: moving Work updates away from OK for billing after the project was submitted
export function needsWorkUpdateWarning(
  current: WorkUpdate | null | undefined | '',
  next: WorkUpdate | null | undefined | '',
  statusToClient: StatusToClient | null | undefined,
): boolean {
  return current === 'ok_for_billing' && next !== 'ok_for_billing' && !!statusToClient;
}

export function workUpdateWarningText(statusToClient: StatusToClient | null | undefined, next: WorkUpdate | '' | null): string {
  return (
    `This project was already submitted to the client (Status to client: ${labelOf(STATUS_TO_CLIENT, statusToClient)}). ` +
    `Changing Work updates to ${labelOf(WORK_UPDATE, next || null, 'empty')} takes it out of billing: ` +
    'it will need to be checked and submitted again.'
  );
}

// Rule 6
export const CANCELLED_HINT = 'Cancelled projects move to the Cancelled tab.';
