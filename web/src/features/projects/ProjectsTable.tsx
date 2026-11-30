import { faEye, faRotateLeft } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useMemo, type ReactNode } from 'react';

import type { Project } from '@/api/projects';
import { Button, ButtonLink, SquareActionButton } from '@/components/Button';
import { createDataColumns, DataTable } from '@/components/DataTable';
import { Chip, StatusBadge } from '@/components/StatusBadge';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/dates';
import { BILLING_STATUS, CATEGORY, labelOf, STATUS_TO_CLIENT, type ProjectTab } from '@/lib/enums';

import { EDITABLE_LABELS, EDITABLE_OPTIONS, InlineSelect, type EditableField } from './editing';
import { useDetailsLink } from './urlState';

export interface RowActions {
  isAdmin: boolean;
  tab: ProjectTab;
  editing: boolean;
  onChange: (project: Project, field: EditableField, value: string) => void;
  onArchive: (project: Project) => void;
  onRestore: (project: Project) => void;
  onDelete: (project: Project) => void;
}

const col = createDataColumns<Project>();

/** "Rejected 2 times · Shares PO with PRJ-2026-0145", or null */
export function projectNote(p: Project): string | null {
  const notes = [
    p.rejectedCount > 0 ? `Rejected ${p.rejectedCount} ${p.rejectedCount === 1 ? 'time' : 'times'}` : null,
    p.sharesPoWith ? `Shares PO with ${p.sharesPoWith}` : null,
  ].filter(Boolean);
  return notes.length > 0 ? notes.join(' · ') : null;
}

function optionColumn(field: EditableField, actions: RowActions) {
  return col.display({
    id: field,
    header: EDITABLE_LABELS[field],
    cell: ({ row }) =>
      actions.editing && actions.tab !== 'archive' ? (
        <InlineSelect project={row.original} field={field} onChange={actions.onChange} />
      ) : field === 'category' ? (
        <Chip>{labelOf(CATEGORY, row.original.category)}</Chip>
      ) : (
        <StatusBadge options={EDITABLE_OPTIONS[field]} value={row.original[field]} />
      ),
  });
}

const dateCell = (value: string | null) => <span className="text-slate-500">{formatDate(value)}</span>;

/** Projects table columns */
function useProjectColumns(actions: RowActions) {
  return useMemo(
    () =>
      col.columns([
        col.display({
          id: 'project',
          header: 'Project ID · Description',
          cell: ({ row }) => {
            const p = row.original;
            const note = projectNote(p);
            return (
              <div>
                <p className="text-[13px] font-semibold tracking-wide whitespace-nowrap text-brand-600 tabular-nums">{p.projectCode}</p>
                <p className="mt-0.5 text-sm text-ink">{p.description || '—'}</p>
                {note ? <p className="mt-0.5 text-[11px] text-slate-400">{note}</p> : null}
              </div>
            );
          },
        }),
        col.display({
          id: 'quotation',
          header: 'Quotation #',
          cell: ({ row }) => <span className="tracking-wide text-slate-500 tabular-nums">{row.original.quotationNo}</span>,
        }),
        col.display({
          id: 'po',
          header: 'PO/WO #',
          cell: ({ row }) =>
            row.original.poNo ? (
              <span className="font-semibold tracking-wide text-ink tabular-nums">{row.original.poNo}</span>
            ) : (
              <span className="text-slate-400 italic">No PO yet</span>
            ),
        }),
        optionColumn('category', actions),
        col.display({ id: 'poDate', header: 'PO/WO created', cell: ({ row }) => dateCell(row.original.poDate) }),
        optionColumn('workStatus', actions),
        col.display({ id: 'startDate', header: 'Start date', cell: ({ row }) => dateCell(row.original.startDate) }),
        col.display({ id: 'completionDate', header: 'Completion date', cell: ({ row }) => dateCell(row.original.completionDate) }),
        optionColumn('serviceReport', actions),
        optionColumn('cocCow', actions),
        optionColumn('workUpdate', actions),
        // Read-only even in edit mode: submitting and the client's decision set it (from the details)
        col.display({
          id: 'statusToClient',
          header: 'Status to client',
          cell: ({ row }) => <StatusBadge options={STATUS_TO_CLIENT} value={row.original.statusToClient} />,
        }),
        col.display({
          id: 'billing',
          header: 'Billing',
          cell: ({ row }) => <StatusBadge options={BILLING_STATUS} value={row.original.billingStatus} />,
        }),
        col.display({
          id: 'actions',
          header: () => <span className="block text-right">Actions</span>,
          cell: ({ row }) => {
            const p = row.original;
            return (
              <div className="flex items-center justify-end gap-2">
                <DetailsButton projectId={p.id} />
                {actions.isAdmin && actions.tab !== 'archive' ? (
                  <SquareActionButton tone="archive" label={`Archive ${p.projectCode}`} onClick={() => actions.onArchive(p)} />
                ) : null}
                {actions.isAdmin && actions.tab === 'archive' ? (
                  <>
                    <Button size="sm" icon={faRotateLeft} className="h-9 rounded-lg" onClick={() => actions.onRestore(p)}>
                      Restore
                    </Button>
                    <SquareActionButton tone="danger" label={`Delete ${p.projectCode} permanently`} onClick={() => actions.onDelete(p)} />
                  </>
                ) : null}
              </div>
            );
          },
        }),
      ]),
    [actions],
  );
}

/** Desktop projects table with Project and Actions pinned */
export function ProjectsTable({ rows, actions, loading, empty }: { rows: Project[]; actions: RowActions; loading: boolean; empty: ReactNode }) {
  const columns = useProjectColumns(actions);
  return (
    <DataTable
      label="Projects"
      columns={columns}
      rows={rows}
      getRowId={(p) => String(p.id)}
      loading={loading}
      skeletonRows={10}
      empty={empty}
      pinFirst
      pinLast
    />
  );
}

/** Its own component so the link always carries the current list params (columns are memoized). */
export function DetailsButton({ projectId, className }: { projectId: number; className?: string }) {
  const link = useDetailsLink()(projectId);
  return (
    <ButtonLink to={link.to} state={link.state} size="sm" className={cn('h-9 rounded-lg', className)}>
      <FontAwesomeIcon icon={faEye} className="text-slate-500" aria-hidden />
      View details
    </ButtonLink>
  );
}
