import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';

import type { BillingRecord } from '@/api/billing';
import { errorMessage } from '@/api/errors';
import type { Project } from '@/api/projects';
import { submissionKeys, submissionsApi, type SubmissionRound } from '@/api/submissions';
import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { Field, Textarea } from '@/components/Form';
import { Skeleton } from '@/components/Misc';
import type { Step } from '@/components/Stepper';
import { Badge } from '@/components/StatusBadge';
import { formatDate, formatShortDate } from '@/lib/dates';
import { dismissToast, showToast } from '@/lib/toast';

import { invalidateProjectData } from '../actions';

/** The "was disapproved, fix it" toast, closed as soon as the user takes the next step */
let disapprovalToast: number | null = null;
export function dismissDisapprovalToast() {
  if (disapprovalToast !== null) dismissToast(disapprovalToast);
  disapprovalToast = null;
}

export function useSubmissions(projectId: number) {
  return useQuery({
    queryKey: submissionKeys.list(projectId),
    queryFn: () => submissionsApi.list(projectId),
    throwOnError: false,
  });
}

/** "twice", "3 times" */
function times(n: number): string {
  return n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`;
}

function ordinal(n: number): string {
  const suffix = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th';
  return `${n}${suffix}`;
}

/** The 4 Billing progress steps */
export function billingSteps(p: Project, rounds: SubmissionRound[], billing: BillingRecord | null | undefined): Step[] {
  const latest = rounds[rounds.length - 1];
  const rejected = rounds.filter((r) => r.decision === 'disapproved').length;

  const step1: Step =
    p.workUpdate === 'ok_for_billing'
      ? { label: 'Work updates: OK for billing', note: 'Done', state: 'done' }
      : p.workUpdate === 'cancelled'
        ? { label: 'Work updates: OK for billing', note: 'Cancelled', state: 'upcoming' }
        : { label: 'Work updates: OK for billing', note: rejected > 0 ? 'Back to Pending: fix it, then Mark OK for billing' : 'Waiting for OK for billing', state: 'current' };

  const step2: Step = latest
    ? {
        label: 'Submitted to client',
        note: latest.roundNo > 1 ? `Round ${latest.roundNo} sent ${formatDate(latest.submittedAt)}` : `Sent ${formatDate(latest.submittedAt)}`,
        state: 'done',
      }
    : { label: 'Submitted to client', note: 'Not sent yet', state: 'upcoming' };

  const step3: Step = !latest
    ? { label: 'Client decision', note: 'After submission', state: 'upcoming' }
    : latest.decision === 'awaiting'
      ? { label: 'Client decision', note: 'Awaiting approval', state: 'current' }
      : latest.decision === 'disapproved'
        ? { label: 'Client decision', note: `Disapproved ${formatDate(latest.decidedAt)}${rejected > 1 ? ` (${ordinal(rejected)} time)` : ''}`, state: 'error' }
        : { label: 'Client decision', note: `Approved ${formatDate(latest.decidedAt)}`, state: 'done' };

  const step4: Step =
    p.billingStatus === 'collection_done'
      ? { label: 'Invoicing', note: billing?.collectedDate ? `Collected ${formatDate(billing.collectedDate)}` : 'Collected', state: 'done' }
      : p.billingStatus === 'invoicing'
        ? { label: 'Invoicing', note: billing?.invoiceDate ? `Invoiced ${formatDate(billing.invoiceDate)}, awaiting payment` : 'Invoiced, awaiting payment', state: 'current' }
        : latest?.decision === 'approved'
          ? { label: 'Invoicing', note: 'Ready to invoice', state: 'current' }
          : { label: 'Invoicing', note: p.workUpdate === 'ok_for_billing' ? 'Starts once approved' : 'Locked', state: 'upcoming' };

  return [step1, step2, step3, step4];
}

export interface RejectionNotice {
  tone: 'danger' | 'info';
  title: string;
  text: string;
  /** The latest round's client note, if one was written */
  clientNote: string | null;
  /** true while the user still has to edit the project (Work updates isn't OK for billing yet) */
  needsEdit: boolean;
}

/** Notice under Billing progress after a disapproval, explaining how to resubmit */
export function rejectionNotice(p: Project, rounds: SubmissionRound[]): RejectionNotice | null {
  const latest = rounds[rounds.length - 1];
  if (latest?.decision !== 'disapproved') return null;
  const rejected = rounds.filter((r) => r.decision === 'disapproved').length;
  const next = latest.roundNo + 1;
  const history = rejected > 1 ? ` The client has disapproved this project ${times(rejected)}.` : '';

  if (p.workUpdate === 'ok_for_billing') {
    return {
      tone: 'info',
      title: `Ready to resubmit as round ${next}`,
      text: `Work updates is OK for billing again. Use Resubmit as round ${next} below when you're ready.${history}`,
      clientNote: latest.clientNote,
      needsEdit: false,
    };
  }
  return {
    tone: 'danger',
    title: `Round ${latest.roundNo} was disapproved`,
    text: `Fix what the client asked for (edit the project if any details change), then use Mark OK for billing below and resubmit as round ${next}.${history}`,
    clientNote: latest.clientNote,
    needsEdit: true,
  };
}

/** Badge on the Submission history title: "Rejected 2 times" or "1 round" */
export function SubmissionCountBadge({ rounds }: { rounds: SubmissionRound[] }) {
  const rejected = rounds.filter((r) => r.decision === 'disapproved').length;
  if (rejected >= 2) return <Badge tone="danger">Rejected {rejected} times</Badge>;
  if (rounds.length === 0) return null;
  return <Badge>{rounds.length === 1 ? '1 round' : `${rounds.length} rounds`}</Badge>;
}

/** Submission history, one block per round */
export function RoundList({ rounds, loading, error, onRetry }: { rounds: SubmissionRound[]; loading: boolean; error: unknown; onRetry: () => void }) {
  if (loading) return <Skeleton className="h-16 w-full rounded-xl" />;
  if (error) {
    return (
      <p className="text-sm text-slate-600">
        {errorMessage(error)}{' '}
        <button type="button" className="font-semibold text-brand-600 hover:underline" onClick={onRetry}>
          Try again
        </button>
      </p>
    );
  }
  if (rounds.length === 0) return <p className="text-sm text-slate-500">Not submitted to the client yet.</p>;

  return (
    <ol className="space-y-2">
      {rounds.map((r) => (
        <li key={r.id} className="flex gap-3 rounded-xl bg-soft p-3">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-white text-xs font-bold text-ink shadow-sm" aria-label={`Round ${r.roundNo}`}>
            {r.roundNo}
          </span>
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-ink">
              Submitted {formatDate(r.submittedAt)}
              {r.decision === 'awaiting' ? (
                <Badge tone="warning">Awaiting reply</Badge>
              ) : r.decision === 'disapproved' ? (
                <Badge tone="danger">Disapproved {formatShortDate(r.decidedAt)}</Badge>
              ) : (
                <Badge tone="success">Approved {formatShortDate(r.decidedAt)}</Badge>
              )}
            </p>
            {r.clientNote ? (
              <p className="mt-0.5 text-xs text-slate-500">Client note: {r.clientNote}</p>
            ) : r.submittedByName ? (
              <p className="mt-0.5 text-xs text-slate-500">Sent by {r.submittedByName}</p>
            ) : null}
          </div>
        </li>
      ))}
    </ol>
  );
}

export function useSubmitRound(project: Project) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => submissionsApi.submit(project.id),
    onSuccess: (round) => {
      invalidateProjectData(qc);
      showToast({ message: `${project.projectCode}: round ${round.roundNo} submitted to the client`, tone: 'success' });
    },
    onError: (e) => showToast({ message: errorMessage(e), tone: 'error' }),
  });
}

/** Records the client's reply; a disapproval points the user to fix and resubmit */
export function DecisionDialog({
  project,
  round,
  decision,
  onClose,
}: {
  project: Project;
  round: SubmissionRound;
  decision: 'approved' | 'disapproved';
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const noteId = useId();
  const [note, setNote] = useState('');

  const decide = useMutation({
    mutationFn: () => submissionsApi.decide(project.id, round.id, { decision, clientNote: note.trim() || null }),
    onSuccess: () => {
      invalidateProjectData(qc);
      if (decision === 'approved') {
        showToast({ message: `${project.projectCode}: round ${round.roundNo} approved. Ready to invoice.`, tone: 'success' });
      } else {
        const editLink = { pathname: `/projects/${project.id}/edit`, search: location.search };
        disapprovalToast = showToast({
          message: `${project.projectCode} was disapproved. Fix what the client asked for, then Mark OK for billing and resubmit as round ${round.roundNo + 1}.`,
          tone: 'error',
          action: { label: 'Edit project', onClick: () => navigate(editLink) },
          durationMs: 10000,
        });
      }
      onClose();
    },
  });

  return (
    <Dialog
      open
      onClose={onClose}
      dismissible={!decide.isPending}
      title={decision === 'approved' ? `Client approved round ${round.roundNo}?` : `Client disapproved round ${round.roundNo}`}
      description={
        decision === 'approved'
          ? `${project.projectCode} becomes ready to invoice.`
          : `${project.projectCode}'s Work updates goes back to Pending. After the fixes, Mark OK for billing and resubmit as round ${round.roundNo + 1}.`
      }
      footer={
        <>
          <Button onClick={onClose} disabled={decide.isPending}>
            Cancel
          </Button>
          <Button
            variant={decision === 'approved' ? 'primary' : 'danger'}
            loading={decide.isPending}
            onClick={() => decide.mutate()}
          >
            {decide.isError ? 'Try again' : decision === 'approved' ? 'Mark approved' : 'Mark disapproved'}
          </Button>
        </>
      }
    >
      <Field
        label="Client's note"
        htmlFor={noteId}
        optional
        hint={decision === 'disapproved' ? 'What the client wants fixed. Kept in Submission history.' : undefined}
      >
        <Textarea id={noteId} value={note} onChange={(e) => setNote(e.target.value)} autoFocus />
      </Field>
      {decide.isError ? (
        <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          {errorMessage(decide.error)}
        </p>
      ) : null}
    </Dialog>
  );
}
