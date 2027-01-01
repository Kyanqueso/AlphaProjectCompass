import { faEye, faPen, faRotateLeft, faTrashCan } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';

import { billingApi, billingKeys } from '@/api/billing';
import { ApiError } from '@/api/http';
import { projectKeys, projectsApi, type Project } from '@/api/projects';
import { Button, ButtonLink, SquareActionButton } from '@/components/Button';
import { Callout } from '@/components/Callout';
import { Drawer, DrawerSection, DrawerTitle } from '@/components/Drawer';
import { InfoGrid, InfoItem } from '@/components/InfoGrid';
import { Skeleton } from '@/components/Misc';
import { Stepper } from '@/components/Stepper';
import { Badge, Chip, StatusBadge } from '@/components/StatusBadge';
import { useIsAdmin } from '@/features/auth/session';
import { formatAmount } from '@/lib/amount';
import { daysBetween, formatDate } from '@/lib/dates';
import { CATEGORY, COC_COW, labelOf, SERVICE_REPORT, STATUS_TO_CLIENT, WORK_STATUS, WORK_UPDATE } from '@/lib/enums';

import { useProjectActions } from '../actions';
import { useCloseDrawer, useDetailsLink } from '../urlState';
import { ActivityList } from './ActivityList';
import { stepButton, useNextStep } from './NextStep';
import { billingSteps, rejectionNotice, RoundList, SubmissionCountBadge, useSubmissions } from './Submissions';

/** The blue project code pill used in drawer headers */
export function CodePill({ children }: { children: ReactNode }) {
  return <span className="rounded-md bg-brand-50 px-2 py-0.5 text-xs font-semibold tracking-wide text-brand-600 tabular-nums">{children}</span>;
}

/** /projects/:id: a drawer over the list on desktop, a full page on mobile. */
export function ProjectDetailsDrawer() {
  const { id } = useParams();
  const projectId = Number(id);
  // A non-numeric id can't exist: treat it like a deleted project
  if (!Number.isInteger(projectId)) throw new ApiError(404, `/projects/${id ?? ''}`, { status: 404 });

  const close = useCloseDrawer();
  const project = useQuery({ queryKey: projectKeys.detail(projectId), queryFn: () => projectsApi.get(projectId) });

  if (!project.data) {
    return (
      <Drawer label="Project details" mobileTitle="Project details" onClose={close} header={<HeaderSkeleton />}>
        <DetailsSkeleton />
      </Drawer>
    );
  }
  return <Details project={project.data} onClose={close} />;
}

function Details({ project: p, onClose }: { project: Project; onClose: () => void }) {
  const isAdmin = useIsAdmin();
  const location = useLocation();
  const navigate = useNavigate();
  const canEdit = isAdmin && !p.archivedAt;
  const actions = useProjectActions({ onDeleted: () => void navigate({ pathname: '/projects', search: location.search }) });
  const rounds = useSubmissions(p.id);
  const billing = useQuery({ queryKey: billingKeys.forProject(p.id), queryFn: () => billingApi.getForProject(p.id), throwOnError: false });
  const roundList = rounds.data ?? [];
  // Wait for rounds and billing so the button never flashes the wrong step
  const next = useNextStep(p, roundList, billing.data);
  const step = rounds.isPending || billing.isPending ? null : next.step;
  const notice = rejectionNotice(p, roundList);
  const editLink = { pathname: `/projects/${p.id}/edit`, search: location.search };
  const archiveButton = canEdit ? <SquareActionButton tone="archive" label={`Archive ${p.projectCode}`} onClick={() => actions.requestArchive(p)} /> : null;
  const doneText = p.billingStatus === 'collection_done' ? 'All done: payment collected' : p.workUpdate === 'cancelled' ? 'Cancelled' : null;

  // The one next-step button (or the client's two answers), shared by both layouts
  const stepButtons = (mobile: boolean): ReactNode => {
    if (!step) {
      return doneText && !mobile ? <span className="text-sm text-slate-500">{doneText}</span> : null;
    }
    if (step.kind === 'decide') {
      return (
        <div className={mobile ? 'grid grid-cols-2 gap-2' : 'flex items-center gap-2'}>
          <span className="sr-only">Client's reply to round {step.round.roundNo}:</span>
          <Button className="border-red-200 text-red-600 hover:bg-red-50" onClick={() => next.decide('disapproved')}>
            Disapproved
          </Button>
          <Button variant="primary" onClick={() => next.decide('approved')}>
            Approved
          </Button>
        </div>
      );
    }
    const { label, icon } = stepButton(step);
    const main = (
      <Button variant="primary" icon={icon} className={mobile ? 'w-full' : undefined} loading={next.pending} onClick={next.run}>
        {label}
      </Button>
    );
    if (!next.undo) return main;
    // Add invoice gets Undo approval beside it
    return (
      <div className={mobile ? 'grid grid-cols-2 gap-2' : 'flex items-center gap-2'}>
        <Button icon={faRotateLeft} loading={next.undo.pending} onClick={next.undo.run}>
          Undo approval
        </Button>
        {main}
      </div>
    );
  };

  const footer: ReactNode = !isAdmin ? (
    <p className="flex items-center justify-center gap-2 py-1 text-sm text-slate-500 lg:justify-start">
      <FontAwesomeIcon icon={faEye} aria-hidden />
      View only · ask an admin to make changes
    </p>
  ) : p.archivedAt ? (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <Button icon={faRotateLeft} onClick={() => actions.restore(p)}>
        Restore
      </Button>
      <Button variant="danger" icon={faTrashCan} onClick={() => actions.requestDelete(p)}>
        Delete permanently
      </Button>
    </div>
  ) : (
    <>
      {/* Desktop */}
      <div className="hidden items-center justify-between gap-3 lg:flex">
        <div className="flex items-center gap-2">
          {archiveButton}
          <ButtonLink to={editLink} state={location.state} size="sm" className="h-9 rounded-lg" icon={faPen}>
            Edit
          </ButtonLink>
        </div>
        {stepButtons(false)}
      </div>
      {/* Mobile: the archive button sits in the top bar; the next step is the main button */}
      <div className="space-y-2 lg:hidden">
        {stepButtons(true)}
        <ButtonLink to={editLink} state={location.state} variant={step ? 'secondary' : 'primary'} icon={faPen} className="w-full">
          Edit project
        </ButtonLink>
      </div>
    </>
  );

  return (
    <Drawer
      label={`Project ${p.projectCode}`}
      mobileTitle="Project details"
      mobileAction={archiveButton}
      onClose={onClose}
      header={
        <DrawerTitle
          chips={
            <>
              <CodePill>{p.projectCode}</CodePill>
              <Chip>{labelOf(CATEGORY, p.category)}</Chip>
              {p.archivedAt ? <Badge tone="warning">Archived</Badge> : null}
            </>
          }
          title={p.description || 'Untitled project'}
          meta={p.poDate ? `PO/WO date created ${formatDate(p.poDate)}` : undefined}
        />
      }
      footer={footer}
    >
      {p.archivedAt ? (
        <Callout tone="warning" className="lg:mt-5">
          Archived on {formatDate(p.archivedAt)}. Archived projects are read-only and hidden from the dashboard and counts. Restore it to make changes.
        </Callout>
      ) : null}

      <DrawerSection boxed title="Billing progress" aside={<StatusBadge options={STATUS_TO_CLIENT} value={p.statusToClient} empty="Not submitted" />}>
        {rounds.isPending ? (
          <Skeleton className="h-40 w-full rounded-xl" />
        ) : (
          <>
            <Stepper label="Billing progress" steps={billingSteps(p, roundList, billing.data)} />
            {notice && !p.archivedAt ? (
              <Callout tone={notice.tone} className="mt-4">
                <p className="font-semibold">{notice.title}</p>
                {notice.clientNote ? <p className="mt-0.5">Client note: “{notice.clientNote}”</p> : null}
                <p className="mt-0.5">{notice.text}</p>
                {notice.needsEdit && canEdit ? (
                  <Link to={editLink} className="mt-1.5 inline-flex items-center gap-1.5 font-semibold underline underline-offset-2 hover:no-underline">
                    Edit project to fix it
                  </Link>
                ) : null}
              </Callout>
            ) : null}
          </>
        )}
      </DrawerSection>

      <DrawerSection title="Submission history" aside={<SubmissionCountBadge rounds={roundList} />}>
        <RoundList rounds={roundList} loading={rounds.isPending} error={rounds.error} onRetry={() => void rounds.refetch()} />
      </DrawerSection>

      <DrawerSection title="References">
        <InfoGrid>
          <InfoItem label="Project ID">{p.projectCode}</InfoItem>
          <InfoItem label="Category">{labelOf(CATEGORY, p.category)}</InfoItem>
          <InfoItem label="Quotation #">{p.quotationNo}</InfoItem>
          <InfoItem label="PO/WO #">{p.poNo ?? <span className="font-normal text-slate-400 italic">No PO yet</span>}</InfoItem>
          <InfoItem label="PO/WO description" wide>
            {p.description || '—'}
          </InfoItem>
          <InfoItem label="PO/WO date created">{formatDate(p.poDate)}</InfoItem>
          <InfoItem label="Contract amount">{formatAmount(p.contractAmount)}</InfoItem>
          <InfoItem label="Shared references">
            <SharedReferences project={p} />
          </InfoItem>
        </InfoGrid>
      </DrawerSection>

      <DrawerSection title="Schedule & work">
        <InfoGrid>
          <InfoItem label="Work status">
            <StatusBadge options={WORK_STATUS} value={p.workStatus} empty="Not set" />
          </InfoItem>
          <InfoItem label="Duration">{duration(p)}</InfoItem>
          <InfoItem label="Start date">{formatDate(p.startDate)}</InfoItem>
          <InfoItem label="Completion date">{formatDate(p.completionDate)}</InfoItem>
        </InfoGrid>
      </DrawerSection>

      <DrawerSection title="Documents & billing">
        <InfoGrid>
          <InfoItem label="Service report">
            <StatusBadge options={SERVICE_REPORT} value={p.serviceReport} empty="Not set" />
          </InfoItem>
          <InfoItem label="COC/COW">
            <StatusBadge options={COC_COW} value={p.cocCow} empty="Not set" />
          </InfoItem>
          <InfoItem label="Work updates">
            <StatusBadge options={WORK_UPDATE} value={p.workUpdate} empty="Not set" />
          </InfoItem>
          <InfoItem label="Status to client">
            <StatusBadge options={STATUS_TO_CLIENT} value={p.statusToClient} empty="Not submitted" />
          </InfoItem>
          {billing.data ? (
            <>
              <InfoItem label="Invoice #">{billing.data.invoiceNo ?? '—'}</InfoItem>
              <InfoItem label="Invoice date">{formatDate(billing.data.invoiceDate)}</InfoItem>
              <InfoItem label="Collected date">{formatDate(billing.data.collectedDate)}</InfoItem>
            </>
          ) : null}
        </InfoGrid>
      </DrawerSection>

      <DrawerSection title="Activity">
        <ActivityList projectId={p.id} />
      </DrawerSection>

      {actions.dialogs}
      {next.dialogs}
    </Drawer>
  );
}

function duration(p: Project): string {
  const days = daysBetween(p.startDate, p.completionDate);
  if (days !== null) return `${days} ${days === 1 ? 'day' : 'days'}`;
  return p.startDate ? 'In progress' : '—';
}

/** Other projects on the same quotation or PO, as links (or "Not shared with other projects") */
function SharedReferences({ project: p }: { project: Project }) {
  const detailsLink = useDetailsLink();
  const refs = useQuery({ queryKey: projectKeys.references(p.id), queryFn: () => projectsApi.references(p.id), throwOnError: false });

  if (refs.isPending) return <Skeleton className="ml-auto h-4 w-32 lg:ml-0" />;
  if (!refs.data || refs.data.length === 0) return <span className="font-normal text-slate-500">Not shared with other projects</span>;
  return (
    <span className="flex flex-wrap justify-end gap-x-3 gap-y-1 lg:justify-start">
      {refs.data.map((r) => {
        const link = detailsLink(r.id);
        return (
          <Link key={r.id} to={link.to} state={link.state} className="text-brand-600 tabular-nums hover:underline" title={r.description ?? undefined}>
            {r.projectCode}
            <span className="ml-1 font-normal text-slate-400">({r.sharedBy === 'po' ? 'same PO' : 'same quotation'}{r.archived ? ', archived' : ''})</span>
          </Link>
        );
      })}
    </span>
  );
}

function HeaderSkeleton() {
  return (
    <div className="space-y-2">
      <Skeleton className="h-5 w-48" />
      <Skeleton className="h-7 w-4/5" />
    </div>
  );
}

function DetailsSkeleton() {
  return (
    <div className="space-y-4 lg:py-5" aria-busy="true" aria-label="Loading project">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="space-y-2 rounded-2xl bg-white p-4 lg:p-0">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-20 w-full rounded-xl" />
        </div>
      ))}
    </div>
  );
}
