import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import {
  faArrowRight,
  faCalendarDays,
  faCircleCheck,
  faCircleXmark,
  faHourglassHalf,
  faMugHot,
  faPaperPlane,
  faPersonDigging,
  faPlus,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { dashboardApi, dashboardKeys, type Bucket, type Dashboard } from '@/api/dashboard';
import { ButtonLink } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { Card, Skeleton } from '@/components/Misc';
import { PageBand } from '@/components/PageBand';
import { Tooltip } from '@/components/Tooltip';
import { useCurrentUser, useIsAdmin } from '@/features/auth/session';
import { useDetailsLink } from '@/features/projects/urlState';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/dates';
import { CATEGORY, labelOf, WORK_STATUS, type Option } from '@/lib/enums';

export function DashboardPage() {
  const me = useCurrentUser();
  const isAdmin = useIsAdmin();
  const dashboard = useQuery({ queryKey: dashboardKeys.all, queryFn: dashboardApi.get });
  const firstName = me.fullName.split(' ')[0] ?? me.fullName;
  const empty = dashboard.data?.totalActive === 0;

  return (
    <>
      <PageBand
        title={empty ? `Welcome, ${firstName}` : 'Dashboard'}
        subtitle={empty ? "There are no projects yet. Once there are, you'll see what needs attention here." : 'Active projects at a glance. Archived projects are not counted.'}
        actions={
          empty && isAdmin ? (
            <ButtonLink to="/projects/new" variant="primary" icon={faPlus}>
              Add your first project
            </ButtonLink>
          ) : null
        }
      />

      <div className="mx-auto max-w-screen-2xl space-y-5 px-4 py-5 lg:px-8 lg:py-7">
        {dashboard.data ? <Content data={dashboard.data} /> : <DashboardSkeleton />}
      </div>
    </>
  );
}

function Content({ data }: { data: Dashboard }) {
  const detailsLink = useDetailsLink();
  const { kpis } = data;

  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
        <Kpi to="/projects?workStatus=ongoing" icon={faPersonDigging} label="Active work" value={kpis.activeWork} hint="Work status: Ongoing" />
        <Kpi to="/projects?clientStatus=submitted" icon={faPaperPlane} label="Submitted" value={kpis.submitted} hint="Waiting on the client" />
        <Kpi to="/projects?clientStatus=approved" icon={faCircleCheck} label="Approved" value={kpis.approved} hint="Approved by the client" />
        <Kpi to="/projects?clientStatus=disapproved" icon={faCircleXmark} label="Disapproved" value={kpis.disapproved} hint="Needs rework" tone="danger" />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Schedule · next 14 days">
          {data.schedule.length === 0 ? (
            <EmptyState compact icon={faCalendarDays} title="Nothing scheduled">
              No projects start or complete in the next 14 days.
            </EmptyState>
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.schedule.map((item) => {
                const link = detailsLink(item.projectId);
                return (
                  <li key={`${item.projectId}-${item.kind}`}>
                    <ItemLink to={link.to} state={link.state}>
                      <span className="w-24 shrink-0 text-sm font-medium text-slate-900 tabular-nums">{formatDate(item.date)}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm text-slate-900">
                          <span className="font-medium tabular-nums">{item.projectCode}</span>{' '}
                          <span className="text-slate-500">· {item.kind === 'start' ? 'Starts' : 'Completes'}</span>
                        </span>
                        <span className="block truncate text-sm text-slate-600">{item.description || '—'}</span>
                      </span>
                    </ItemLink>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card title="Worth a look">
          {data.worthALook.length === 0 ? (
            <EmptyState compact icon={faMugHot} title="Nothing to chase">
              Every active project has had a status update in the last 30 days.
            </EmptyState>
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.worthALook.map((item) => {
                const link = detailsLink(item.projectId);
                return (
                  <li key={item.projectId}>
                    <ItemLink to={link.to} state={link.state}>
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-700">
                        <FontAwesomeIcon icon={faHourglassHalf} aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-slate-900 tabular-nums">{item.projectCode}</span>
                        <span className="block truncate text-sm text-slate-600">{item.description || '—'}</span>
                      </span>
                      <span className="shrink-0 text-right text-xs text-amber-800">
                        No status update
                        <br />
                        for {item.daysSinceUpdate} days
                      </span>
                    </ItemLink>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Work status" bodyClassName="p-4 lg:p-5">
          <BarList buckets={data.workStatus} options={WORK_STATUS} param="workStatus" />
        </Card>
        <Card title="By category" bodyClassName="p-4 lg:p-5">
          <BarList buckets={data.category} options={CATEGORY} param="category" />
        </Card>
      </div>
    </>
  );
}

function Kpi({ to, icon, label, value, hint, tone }: { to: string; icon: IconDefinition; label: string; value: number; hint: string; tone?: 'danger' }) {
  return (
    <Link to={to} className="group rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-brand-300 lg:p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-slate-600">{label}</span>
        <span className={cn('flex size-8 items-center justify-center rounded-lg', tone === 'danger' ? 'bg-rose-50 text-rose-700' : 'bg-brand-50 text-brand-700')}>
          <FontAwesomeIcon icon={icon} aria-hidden />
        </span>
      </div>
      <p className="mt-2 text-3xl font-semibold text-slate-900 tabular-nums">{value}</p>
      <p className="mt-1 flex items-center gap-1 text-xs text-slate-500 group-hover:text-brand-700">
        {hint}
        <FontAwesomeIcon icon={faArrowRight} className="opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
      </p>
    </Link>
  );
}

function ItemLink({ to, state, children }: { to: React.ComponentProps<typeof Link>['to']; state: unknown; children: ReactNode }) {
  return (
    <Link to={to} state={state} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50 lg:px-5">
      {children}
    </Link>
  );
}

/** Horizontal bar list; each row links to the filtered projects */
function BarList<V extends string>({ buckets, options, param }: { buckets: Bucket<V>[]; options: readonly Option<V>[]; param: string }) {
  const max = Math.max(1, ...buckets.map((b) => b.count));
  const total = buckets.reduce((sum, b) => sum + b.count, 0);
  // Same order as the dropdowns (Pending first), whatever order the API sends.
  const rank = (v: V) => {
    const i = options.findIndex((o) => o.value === v);
    return i === -1 ? options.length : i;
  };
  const sorted = [...buckets].sort((a, b) => rank(a.value) - rank(b.value));

  return (
    <ul className="space-y-1" aria-label={`${total} active projects`}>
      {sorted.map((b) => {
        const label = labelOf(options, b.value);
        const share = total === 0 ? 0 : Math.round((b.count / total) * 100);
        return (
          <li key={b.value}>
            <Tooltip
              className="w-full"
              content={
                <>
                  <span className="font-semibold">{label}</span>: {b.count} {b.count === 1 ? 'project' : 'projects'} ({share}%)
                  <br />
                  Click to see them
                </>
              }
            >
              <Link
                to={`/projects?${param}=${b.value}`}
                className="grid w-full grid-cols-[8.5rem_1fr_2rem] items-center gap-3 rounded-md px-2 py-1.5 hover:bg-slate-50 sm:grid-cols-[10rem_1fr_2rem]"
                aria-label={`${label}: ${b.count}`}
              >
                <span className="truncate text-sm text-slate-700">{label}</span>
                <span className="h-2.5 rounded-full bg-slate-100" aria-hidden>
                  {b.count > 0 ? (
                    <span className="block h-full rounded-full bg-brand-500" style={{ width: `${Math.max(3, (b.count / max) * 100)}%` }} />
                  ) : null}
                </span>
                <span className="text-right text-sm font-medium text-slate-900 tabular-nums">{b.count}</span>
              </Link>
            </Tooltip>
          </li>
        );
      })}
    </ul>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading dashboard">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-32 rounded-xl" />
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Skeleton className="h-64 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    </div>
  );
}
