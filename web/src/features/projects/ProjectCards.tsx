import { faRotateLeft } from '@fortawesome/free-solid-svg-icons';

import type { Project } from '@/api/projects';
import { Button, SquareActionButton } from '@/components/Button';
import { Skeleton } from '@/components/Misc';
import { Chip, StatusBadge } from '@/components/StatusBadge';
import { formatDate } from '@/lib/dates';
import { CATEGORY, labelOf, STATUS_TO_CLIENT, WORK_STATUS } from '@/lib/enums';

import { DetailsButton, type RowActions } from './ProjectsTable';

/** The small grey "what happens next" line at the bottom of each mobile card */
export function nextStep(p: Project): string {
  if (p.archivedAt) return 'Archived';
  if (p.workUpdate === 'cancelled') return 'Cancelled';
  if (p.billingStatus === 'collection_done') return 'Collected';
  if (p.billingStatus === 'invoicing') return 'Invoicing';
  if (p.statusToClient === 'approved') return 'Ready to invoice';
  if (p.statusToClient === 'submitted') return 'Awaiting reply';
  if (p.statusToClient === 'disapproved') return p.workUpdate === 'ok_for_billing' ? 'Ready to resubmit' : 'Returned by the client';
  if (p.workUpdate !== 'ok_for_billing') return 'Needs OK for billing';
  return 'Ready to submit';
}

/** Mobile project cards */
export function ProjectCards({ rows, actions }: { rows: Project[]; actions: RowActions }) {
  return (
    <ul className="space-y-3">
      {rows.map((p) => (
        <li key={p.id} className="rounded-2xl bg-white p-4 shadow-card-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-wrap items-center gap-2 pt-1">
              <span className="text-[13px] font-semibold tracking-wide text-brand-600 tabular-nums">{p.projectCode}</span>
              <Chip>{labelOf(CATEGORY, p.category)}</Chip>
            </div>
            {actions.isAdmin ? (
              <div className="flex shrink-0 gap-2">
                {actions.tab === 'archive' ? (
                  <>
                    <Button size="sm" icon={faRotateLeft} className="h-9" onClick={() => actions.onRestore(p)}>
                      Restore
                    </Button>
                    <SquareActionButton tone="danger" label={`Delete ${p.projectCode} permanently`} onClick={() => actions.onDelete(p)} />
                  </>
                ) : (
                  <SquareActionButton tone="archive" label={`Archive ${p.projectCode}`} onClick={() => actions.onArchive(p)} />
                )}
              </div>
            ) : null}
          </div>

          <p className="mt-3 text-[15px] leading-snug font-semibold text-ink">{p.description || '—'}</p>
          <p className="mt-1 text-xs text-slate-400">
            {p.poNo ?? <span className="italic">No PO yet</span>}
            {p.poDate ? ` · Created ${formatDate(p.poDate)}` : ''}
          </p>

          <dl className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-soft p-2.5">
              <dt className="text-[11px] text-slate-500">Work status</dt>
              <dd className="mt-1">
                <StatusBadge options={WORK_STATUS} value={p.workStatus} empty="Not set" />
              </dd>
            </div>
            <div className="rounded-xl bg-soft p-2.5">
              <dt className="text-[11px] text-slate-500">Status to client</dt>
              <dd className="mt-1">
                <StatusBadge options={STATUS_TO_CLIENT} value={p.statusToClient} empty="Not submitted" />
              </dd>
            </div>
          </dl>

          <div className="mt-3 flex items-center justify-between gap-3">
            <span className="text-xs text-slate-400">{nextStep(p)}</span>
            <DetailsButton projectId={p.id} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Mobile loading cards */
export function ProjectCardsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading projects">
      <div className="space-y-3">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="space-y-2.5 rounded-2xl bg-white p-4">
            <div className="flex gap-2">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-3.5 w-16" />
            </div>
            <Skeleton className="h-3.5 w-4/5" />
            <Skeleton className="h-3 w-1/2" />
            <div className="grid grid-cols-2 gap-2 pt-1">
              <Skeleton className="h-12 rounded-xl" />
              <Skeleton className="h-12 rounded-xl" />
            </div>
          </div>
        ))}
      </div>
      <p className="mt-4 text-center text-xs text-slate-500">Loading projects…</p>
    </div>
  );
}
