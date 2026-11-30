import { faFileInvoiceDollar, faMagnifyingGlass, faPen, faPlus } from '@fortawesome/free-solid-svg-icons';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useCallback, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { billingApi, billingKeys, type BillingListParams, type BillingRecord } from '@/api/billing';
import { Button } from '@/components/Button';
import { createDataColumns, DataTable } from '@/components/DataTable';
import { EmptyState } from '@/components/EmptyState';
import { Skeleton } from '@/components/Misc';
import { PageBand } from '@/components/PageBand';
import { StatusBadge } from '@/components/StatusBadge';
import { Tabs } from '@/components/Tabs';
import { useIsAdmin } from '@/features/auth/session';
import { SearchBox } from '@/components/SearchBox';
import { useDetailsLink } from '@/features/projects/urlState';
import { formatDate } from '@/lib/dates';
import { BILLING_STATUS, isOptionValue, type BillingStatus } from '@/lib/enums';
import { useIsDesktop } from '@/lib/hooks';

import { BillingDialog } from './BillingDialog';

type TabValue = 'all' | BillingStatus;

/** /billing?status=&q= — one billing record per project. */
export function BillingPage() {
  const isAdmin = useIsAdmin();
  const isDesktop = useIsDesktop();
  const [params, setParams] = useSearchParams();
  const statusParam = params.get('status');
  const status = isOptionValue(BILLING_STATUS, statusParam) ? statusParam : undefined;
  const q = params.get('q')?.trim() ?? '';
  // null = closed, 'new' = add mode, a record = edit mode
  const [dialog, setDialog] = useState<BillingRecord | 'new' | null>(null);

  const setParam = (key: 'status' | 'q', value: string | null, replace = false) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace },
    );

  const listParams: BillingListParams = { ...(status ? { status } : {}), ...(q ? { q } : {}), size: 200 };
  const list = useQuery({ queryKey: billingKeys.list(listParams), queryFn: () => billingApi.list(listParams), placeholderData: keepPreviousData });
  const counts = useQuery({ queryKey: billingKeys.counts(q), queryFn: () => billingApi.counts(q || undefined), placeholderData: keepPreviousData, throwOnError: false });

  const rows = list.data?.content ?? [];
  const empty =
    q || status ? (
      <EmptyState
        icon={faMagnifyingGlass}
        title={q ? `No billing records match “${q}”` : 'No records with this status'}
        action={<Button onClick={() => setParams({})}>Clear filters</Button>}
      />
    ) : (
      <EmptyState icon={faFileInvoiceDollar} title="No billing records yet">
        {isAdmin ? 'Add a billing record when a project is invoiced.' : 'Billing records appear here once an admin adds them.'}
      </EmptyState>
    );
  const onEdit = useCallback((record: BillingRecord) => setDialog(record), []);

  return (
    <>
      <PageBand
        title="Billing"
        subtitle="Invoicing and collection for each project. Archived projects are left out."
        actions={
          isAdmin ? (
            <Button variant="primary" icon={faPlus} onClick={() => setDialog('new')}>
              Add billing record
            </Button>
          ) : null
        }
      >
        <Tabs<TabValue>
          label="Billing status"
          value={status ?? 'all'}
          onChange={(value) => setParam('status', value === 'all' ? null : value)}
          items={[
            { value: 'all', label: 'All', count: counts.data?.all },
            { value: 'ongoing', label: 'Ongoing', count: counts.data?.ongoing },
            { value: 'invoicing', label: 'Invoicing', count: counts.data?.invoicing },
            { value: 'collection_done', label: 'Collection done', count: counts.data?.collectionDone },
          ]}
        />
      </PageBand>

      <div className="mx-auto max-w-screen-2xl space-y-4 px-4 py-5 lg:px-8">
        <div className="max-w-xl">
          <SearchBox value={q} onSearch={(value) => setParam('q', value || null, true)} placeholder="Search project or invoice #" label="Search billing" />
        </div>

        {isDesktop ? (
          <div className="overflow-hidden rounded-2xl bg-white shadow-card">
            <BillingTable rows={rows} isAdmin={isAdmin} onEdit={onEdit} loading={list.isPending} empty={empty} />
          </div>
        ) : list.isPending ? (
          <div className="space-y-3" aria-busy="true">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-36 w-full rounded-2xl" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className="rounded-2xl bg-white">{empty}</div>
        ) : (
          <BillingCards rows={rows} isAdmin={isAdmin} onEdit={onEdit} />
        )}
      </div>

      {dialog !== null ? <BillingDialog record={dialog === 'new' ? null : dialog} onClose={() => setDialog(null)} /> : null}
    </>
  );
}

function ProjectLink({ record }: { record: BillingRecord }) {
  const link = useDetailsLink()(record.projectId);
  return (
    <Link to={link.to} state={link.state} className="font-medium text-brand-700 tabular-nums hover:underline">
      {record.projectCode}
    </Link>
  );
}

const col = createDataColumns<BillingRecord>();

function BillingTable({
  rows,
  isAdmin,
  onEdit,
  loading,
  empty,
}: {
  rows: BillingRecord[];
  isAdmin: boolean;
  onEdit: (r: BillingRecord) => void;
  loading: boolean;
  empty: React.ReactNode;
}) {
  const columns = useMemo(
    () =>
      col.columns([
        col.display({
          id: 'project',
          header: 'Project',
          cell: ({ row }) => (
            <div className="whitespace-normal">
              <ProjectLink record={row.original} />
              <p className="mt-0.5 max-w-md text-slate-600">{row.original.projectDescription || '—'}</p>
            </div>
          ),
        }),
        col.display({
          id: 'invoicing',
          header: 'Invoicing',
          cell: ({ row }) => <DocCell number={row.original.invoiceNo} date={row.original.invoiceDate} dateLabel="Invoiced" />,
        }),
        col.display({
          id: 'collection',
          header: 'Collection',
          cell: ({ row }) => (
            <DocCell number={row.original.collectedDate ? row.original.invoiceNo : null} date={row.original.collectedDate} dateLabel="Collected" />
          ),
        }),
        col.display({ id: 'status', header: 'Status', cell: ({ row }) => <StatusBadge options={BILLING_STATUS} value={row.original.status} /> }),
        ...(isAdmin
          ? [
              col.display({
                id: 'actions',
                header: () => <span className="sr-only">Actions</span>,
                cell: ({ row }) => (
                  <div className="text-right">
                    <Button size="sm" icon={faPen} onClick={() => onEdit(row.original)}>
                      Edit
                    </Button>
                  </div>
                ),
              }),
            ]
          : []),
      ]),
    [isAdmin, onEdit],
  );
  return <DataTable label="Billing records" columns={columns} rows={rows} getRowId={(r) => String(r.id)} loading={loading} skeletonRows={6} empty={empty} />;
}

function DocCell({ number, date, dateLabel }: { number: string | null; date: string | null; dateLabel: string }) {
  if (!number && !date) return <span className="text-slate-400">—</span>;
  return (
    <div>
      <p className="font-medium text-slate-900">{number ?? '—'}</p>
      <p className="text-slate-500">
        {dateLabel} {formatDate(date)}
      </p>
    </div>
  );
}

function BillingCards({ rows, isAdmin, onEdit }: { rows: BillingRecord[]; isAdmin: boolean; onEdit: (r: BillingRecord) => void }) {
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.id} className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <ProjectLink record={r} />
              <p className="mt-0.5 text-sm text-slate-600">{r.projectDescription || '—'}</p>
            </div>
            <StatusBadge options={BILLING_STATUS} value={r.status} />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-lg bg-slate-50 p-2.5">
              <p className="text-xs font-semibold text-slate-500 uppercase">Invoicing</p>
              <p className="mt-1 font-medium text-slate-900">{r.invoiceNo ?? '—'}</p>
              <p className="text-slate-600">{formatDate(r.invoiceDate)}</p>
            </div>
            <div className="rounded-lg bg-slate-50 p-2.5">
              <p className="text-xs font-semibold text-slate-500 uppercase">Collection</p>
              <p className="mt-1 font-medium text-slate-900">{r.collectedDate ? (r.invoiceNo ?? '—') : '—'}</p>
              <p className="text-slate-600">{formatDate(r.collectedDate)}</p>
            </div>
          </div>
          {isAdmin ? (
            <Button size="sm" icon={faPen} className="mt-3 w-full" onClick={() => onEdit(r)}>
              Edit billing
            </Button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
