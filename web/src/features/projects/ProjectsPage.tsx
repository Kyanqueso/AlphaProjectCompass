import { faBoxArchive, faCheck, faCircleNotch, faFolderOpen, faMagnifyingGlass, faPen, faPlus } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, type ReactNode } from 'react';
import { Outlet, useLocation } from 'react-router';

import { projectKeys, projectsApi, type ProjectListParams } from '@/api/projects';
import { Button, ButtonLink } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { HeroBand } from '@/components/HeroBand';
import { Pagination } from '@/components/Misc';
import { CardFooter, PageBody, PageCard } from '@/components/PageLayout';
import { SearchBox } from '@/components/SearchBox';
import { SegmentedTabs, Tabs, type TabItem } from '@/components/Tabs';
import { useIsAdmin } from '@/features/auth/session';
import type { ProjectTab } from '@/lib/enums';
import { useIsDesktop } from '@/lib/hooks';

import { useProjectActions } from './actions';
import { useEditTable, WaitForSaves } from './editing';
import { ProjectCards, ProjectCardsSkeleton } from './ProjectCards';
import { ProjectsTable, type RowActions } from './ProjectsTable';
import { FilterChips, FiltersPopover, MatchSummary } from './Toolbar';
import { useProjectsUrlState } from './urlState';

const PAGE_SIZE = 10;

/** Glow for the Add project button */
const PRIMARY_GLOW = 'shadow-brand';

/** Projects list; details and form drawers open on top of it */
export function ProjectsPage() {
  const url = useProjectsUrlState();
  const isAdmin = useIsAdmin();
  const isDesktop = useIsDesktop();
  const location = useLocation();
  const edit = useEditTable();
  const projectActions = useProjectActions();
  const editing = edit.editing && isDesktop; // edit mode is desktop-only

  const listParams: ProjectListParams = { tab: url.tab, ...url.filter, page: url.page - 1, size: PAGE_SIZE };
  const list = useQuery({
    queryKey: projectKeys.list(listParams),
    queryFn: () => projectsApi.list(listParams),
    placeholderData: keepPreviousData,
  });
  const counts = useQuery({
    queryKey: projectKeys.counts(url.filter),
    queryFn: () => projectsApi.counts(url.filter),
    placeholderData: keepPreviousData,
    throwOnError: false,
  });
  // The band's "22 active · 2 cancelled · 3 archived" ignores search and filters
  const totals = useQuery({ queryKey: projectKeys.counts({}), queryFn: () => projectsApi.counts({}), throwOnError: false });

  // Archived projects can't be edited: leave edit mode on the Archive tab
  const { setEditing } = edit;
  useEffect(() => {
    if (url.tab === 'archive') setEditing(false);
  }, [url.tab, setEditing]);

  // Past the last page (e.g. after archiving the only row on it): go to the last page
  const totalPages = list.data?.page.totalPages ?? 0;
  useEffect(() => {
    if (list.data && totalPages > 0 && url.page > totalPages) url.update({ page: totalPages }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- url.update is rebuilt each render
  }, [list.data, totalPages, url.page]);

  const { requestChange } = edit;
  const actions: RowActions = useMemo(
    () => ({
      isAdmin,
      tab: url.tab,
      editing,
      onChange: requestChange,
      onArchive: projectActions.requestArchive,
      onRestore: projectActions.restore,
      onDelete: projectActions.requestDelete,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- handlers read fresh state at call time
    [isAdmin, url.tab, editing, requestChange],
  );

  const rows = edit.withOverrides(list.data?.content ?? []);
  const loading = list.isPending;
  const total = list.data?.page.totalElements ?? 0;
  const first = total === 0 ? 0 : (url.page - 1) * PAGE_SIZE + 1;
  const last = Math.min(url.page * PAGE_SIZE, total);
  const hasSearchOrFilters = url.q !== '' || url.filterCount > 0;
  // A brand-new workspace: nothing in any tab
  const noProjectsAtAll = totals.data !== undefined && totals.data.active + totals.data.cancelled + totals.data.archive === 0;
  // For "Search all tabs": another tab that has matches for the same search/filters
  const otherTabWithMatches = (['active', 'cancelled', 'archive'] as const).find((t) => t !== url.tab && (counts.data?.[t] ?? 0) > 0);

  const tabItems: TabItem<ProjectTab>[] = [
    { value: 'active', label: 'Active', count: counts.data?.active },
    { value: 'cancelled', label: 'Cancelled', count: counts.data?.cancelled },
    { value: 'archive', label: 'Archive', count: counts.data?.archive },
  ];
  const addLink = { pathname: '/projects/new', search: location.search };
  const clearAll = () => url.update({ q: null, category: null, workStatus: null, clientStatus: null });

  const empty: ReactNode = hasSearchOrFilters ? (
    <EmptyState
      icon={faMagnifyingGlass}
      title={url.q ? `No projects match “${url.q}”` : 'No projects match these filters'}
      action={
        <>
          <Button onClick={clearAll}>Clear filters</Button>
          {otherTabWithMatches ? (
            <Button variant="primary" onClick={() => url.update({ tab: otherTabWithMatches })}>
              Search all tabs
            </Button>
          ) : null}
        </>
      }
    >
      Check the number or search by Project ID, Quotation # or description. Filters may also be hiding results.
    </EmptyState>
  ) : noProjectsAtAll || url.tab === 'active' ? (
    <EmptyState
      icon={faFolderOpen}
      title="No projects yet"
      action={
        isAdmin ? (
          <ButtonLink to={addLink} variant="primary" icon={isDesktop ? faPlus : undefined} className="w-full lg:w-auto">
            Add your first project
          </ButtonLink>
        ) : undefined
      }
    >
      {isAdmin
        ? 'Add your first project to start tracking work, documents and client billing in one place.'
        : 'Projects show up here once an admin adds them.'}
    </EmptyState>
  ) : url.tab === 'cancelled' ? (
    <EmptyState icon={faFolderOpen} title="No cancelled projects">
      Projects whose Work updates is set to Cancelled show up here.
    </EmptyState>
  ) : (
    <EmptyState icon={faBoxArchive} title="The Archive is empty">
      Archived projects are kept here, out of the dashboard and counts, until you restore them.
    </EmptyState>
  );

  const summary = loading
    ? 'Loading projects…'
    : total === 0
      ? hasSearchOrFilters
        ? '0 results'
        : 'No projects yet'
      : `Showing ${first}–${last} of ${total} · scroll sideways for more columns`;

  return (
    <>
      <HeroBand
        breadcrumb="Workspace / Projects"
        title="Projects"
        subtitle={
          noProjectsAtAll ? (
            <>
              <span className="lg:hidden">No projects yet</span>
              <span className="hidden lg:inline">Nothing here yet. Projects you add will show up here.</span>
            </>
          ) : totals.data ? (
            <>
              {totals.data.active} active · {totals.data.cancelled} cancelled · {totals.data.archive} archived
              <span className="hidden lg:inline">. Track work, documents and client billing in one place.</span>
            </>
          ) : (
            'Track work, documents and client billing in one place.'
          )
        }
        actions={
          isAdmin ? (
            // Mobile only: on desktop "Add project" sits in the card's tab row
            <ButtonLink to={addLink} variant="accent" icon={faPlus} className="lg:hidden">
              Add project
            </ButtonLink>
          ) : null
        }
      />

      <PageBody>
        <PageCard>
          {/* Tab row */}
          <div className="hidden items-center justify-between gap-4 border-b border-slate-100 px-5 lg:flex">
            <Tabs label="Project tabs" value={url.tab} onChange={(tab) => url.update({ tab })} items={tabItems} />
            {isAdmin ? (
              <div className="flex items-center gap-3 py-3">
                {editing ? (
                  <Button variant="soft" onClick={() => edit.setEditing(false)} loading={edit.status === 'saving'}>
                    {edit.status === 'saving' ? null : <FontAwesomeIcon icon={faPen} className="text-xs" aria-hidden />}
                    Done editing
                  </Button>
                ) : url.tab !== 'archive' ? (
                  <Button icon={faPen} onClick={() => edit.setEditing(true)} disabled={rows.length === 0}>
                    Edit table
                  </Button>
                ) : null}
                <ButtonLink to={addLink} variant="primary" icon={faPlus} className={PRIMARY_GLOW}>
                  Add project
                </ButtonLink>
              </div>
            ) : null}
          </div>

          <div className="space-y-3 p-4 lg:px-5">
            <div className="lg:hidden">
              <SegmentedTabs label="Project tabs" value={url.tab} onChange={(tab) => url.update({ tab })} items={tabItems} />
            </div>
            <div className="flex items-center gap-2">
              <div className="flex min-w-0 flex-1 gap-2 lg:max-w-xl">
                <SearchBox
                  value={url.q}
                  onSearch={(q) => url.update({ q: q || null }, { replace: true })}
                  placeholder="Search Project ID, Quotation #, PO/WO #, description"
                  label="Search projects"
                />
                <FiltersPopover url={url} resultCount={list.data?.page.totalElements} />
              </div>
              <div className="hidden lg:block">
                <MatchSummary url={url} total={loading ? undefined : total} />
              </div>
            </div>
            <FilterChips url={url} />

            {editing ? (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl bg-brand-50 px-4 py-3">
                <FontAwesomeIcon icon={faPen} className="text-sm text-brand-600" aria-hidden />
                <p className="min-w-0 flex-1 text-sm text-slate-600">
                  <span className="font-semibold text-ink">Editing table.</span> Option fields change right here and save as you go. Text and dates
                  are edited from a project's panel.
                </p>
                <span className="text-sm font-semibold text-brand-600" role="status" aria-live="polite">
                  {edit.status === 'saving' ? (
                    <>
                      <FontAwesomeIcon icon={faCircleNotch} spin className="mr-1.5" aria-hidden />
                      Saving…
                    </>
                  ) : edit.status === 'saved' ? (
                    <>
                      <FontAwesomeIcon icon={faCheck} className="mr-1.5" aria-hidden />
                      All changes saved
                    </>
                  ) : null}
                </span>
                <Button size="sm" variant="primary" className="h-9" onClick={() => edit.setEditing(false)} loading={edit.status === 'saving'}>
                  Done editing
                </Button>
              </div>
            ) : null}
          </div>

          {/* Desktop: the table (or its loading / empty state) lives inside the card, with its footer */}
          {isDesktop ? (
            <>
              <ProjectsTable rows={rows} actions={actions} loading={loading} empty={empty} />
              <CardFooter summary={summary}>
                <Pagination page={url.page} totalPages={totalPages} onChange={(page) => url.update({ page })} />
              </CardFooter>
            </>
          ) : null}
        </PageCard>

        {/* Mobile: cards (or their loading / empty state) below the card */}
        {!isDesktop ? (
          loading ? (
            <ProjectCardsSkeleton />
          ) : rows.length === 0 ? (
            <PageCard>{empty}</PageCard>
          ) : (
            <>
              <ProjectCards rows={rows} actions={actions} />
              {totalPages > 1 ? (
                <div className="flex flex-col items-center gap-3 pt-2">
                  <Pagination page={url.page} totalPages={totalPages} onChange={(page) => url.update({ page })} />
                  <p className="text-xs text-slate-500">
                    Showing {first}–{last} of {total}
                  </p>
                </div>
              ) : null}
            </>
          )
        ) : null}
      </PageBody>

      {projectActions.dialogs}
      {edit.warningDialog}
      {editing ? <WaitForSaves pendingCount={edit.pendingCount} /> : null}

      <Outlet />
    </>
  );
}
