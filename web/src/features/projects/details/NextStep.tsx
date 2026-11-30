import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { faCheck, faCircleCheck, faFileInvoiceDollar, faPaperPlane } from '@fortawesome/free-solid-svg-icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';

import type { BillingRecord } from '@/api/billing';
import { errorMessage } from '@/api/errors';
import { ApiError } from '@/api/http';
import { projectKeys, projectsApi, type Project } from '@/api/projects';
import { submissionsApi, type SubmissionRound } from '@/api/submissions';
import { BillingDialog } from '@/features/billing/BillingDialog';
import { handleStaleVersion } from '@/lib/queryClient';
import { showToast } from '@/lib/toast';

import { invalidateProjectData } from '../actions';
import { DecisionDialog, dismissDisapprovalToast, useSubmitRound } from './Submissions';

/** The next action for a project: OK for billing → submit → decision → invoice → collected */
export type NextStep =
  | { kind: 'decide'; round: SubmissionRound }
  | { kind: 'markOk' }
  | { kind: 'submit'; roundNo: number }
  | { kind: 'addInvoice'; round: SubmissionRound }
  | { kind: 'markCollected'; record: BillingRecord }
  | null;

export function nextStepFor(p: Project, rounds: SubmissionRound[], billing: BillingRecord | null | undefined): NextStep {
  if (p.archivedAt) return null;
  const latest = rounds[rounds.length - 1];
  if (latest?.decision === 'awaiting') return { kind: 'decide', round: latest };
  if (p.workUpdate === 'cancelled') return null;
  if (p.workUpdate !== 'ok_for_billing') return { kind: 'markOk' };
  // Never sent, sent back by the client, or pulled back to work updates (rule 5): send it (again)
  if (!latest || latest.decision === 'disapproved' || p.statusToClient === 'back_to_work_update') {
    return { kind: 'submit', roundNo: (latest?.roundNo ?? 0) + 1 };
  }
  if (p.billingStatus === 'collection_done') return null;
  if (p.billingStatus === 'invoicing' && billing) return { kind: 'markCollected', record: billing };
  if (latest.decision === 'approved' && p.billingStatus === 'ongoing') return { kind: 'addInvoice', round: latest };
  return null;
}

/** Label + icon of a single-button step (decide has its own two buttons) */
export function stepButton(step: Exclude<NextStep, null | { kind: 'decide' }>): { label: string; icon: IconDefinition } {
  switch (step.kind) {
    case 'markOk':
      return { label: 'Mark OK for billing', icon: faCheck };
    case 'submit':
      return { label: step.roundNo === 1 ? 'Submit to client' : `Resubmit as round ${step.roundNo}`, icon: faPaperPlane };
    case 'addInvoice':
      return { label: 'Add invoice', icon: faFileInvoiceDollar };
    case 'markCollected':
      return { label: 'Mark collected', icon: faCircleCheck };
  }
}

/** Runs the next step and holds its dialogs */
export function useNextStep(p: Project, rounds: SubmissionRound[], billing: BillingRecord | null | undefined) {
  const qc = useQueryClient();
  const step = nextStepFor(p, rounds, billing);
  const submit = useSubmitRound(p);
  const [deciding, setDeciding] = useState<'approved' | 'disapproved' | null>(null);
  const [billingOpen, setBillingOpen] = useState(false);

  const markOk = useMutation({
    mutationFn: () => projectsApi.update(p.id, { version: p.version, workUpdate: 'ok_for_billing' }),
    onSuccess: (saved) => {
      dismissDisapprovalToast();
      qc.setQueryData(projectKeys.detail(saved.id), saved);
      invalidateProjectData(qc);
      const latest = rounds[rounds.length - 1];
      const next = (latest?.roundNo ?? 0) + 1;
      showToast({
        message: `${p.projectCode}: Work updates set to OK for billing. Next: ${next === 1 ? 'submit to the client' : `resubmit as round ${next}`}.`,
        tone: 'success',
      });
    },
    onError: (e) => {
      if (e instanceof ApiError && e.isStaleVersion) handleStaleVersion(e);
      else showToast({ message: errorMessage(e), tone: 'error' });
    },
  });

  // Approved by mistake: the round goes back to waiting for the client's reply
  const undoApproval = useMutation({
    mutationFn: (round: SubmissionRound) => submissionsApi.undoApproval(p.id, round.id),
    onSuccess: (round) => {
      invalidateProjectData(qc);
      showToast({ message: `${p.projectCode}: approval undone. Round ${round.roundNo} is waiting for the client's reply again.` });
    },
    onError: (e) => showToast({ message: errorMessage(e), tone: 'error' }),
  });

  const run = () => {
    if (!step) return;
    if (step.kind === 'markOk') markOk.mutate();
    else if (step.kind === 'submit') submit.mutate();
    else if (step.kind === 'addInvoice' || step.kind === 'markCollected') setBillingOpen(true);
  };

  const dialogs: ReactNode = (
    <>
      {deciding && step?.kind === 'decide' ? <DecisionDialog project={p} round={step.round} decision={deciding} onClose={() => setDeciding(null)} /> : null}
      {billingOpen ? (
        <BillingDialog
          record={step?.kind === 'markCollected' ? step.record : null}
          project={step?.kind === 'addInvoice' ? p : undefined}
          focus={step?.kind === 'markCollected' ? 'collectedDate' : 'invoiceNo'}
          onClose={() => setBillingOpen(false)}
        />
      ) : null}
    </>
  );

  return {
    step,
    run,
    decide: setDeciding,
    pending: markOk.isPending || submit.isPending,
    /** Only while the next step is Add invoice */
    undo:
      step?.kind === 'addInvoice'
        ? { run: () => undoApproval.mutate(step.round), pending: undoApproval.isPending }
        : null,
    dialogs,
  };
}
