import { useNavigate, useLocation, useSearchParams } from 'react-router';

import type { ProjectFilter } from '@/api/projects';
import {
  CATEGORY,
  isOptionValue,
  PROJECT_TAB,
  STATUS_TO_CLIENT,
  WORK_STATUS,
  type Category,
  type ProjectTab,
  type StatusToClient,
  type WorkStatus,
} from '@/lib/enums';

/** Projects list state lives in the URL (page is 1-based here) */
export interface ProjectsUrlState {
  tab: ProjectTab;
  q: string;
  category: Category | undefined;
  workStatus: WorkStatus | undefined;
  clientStatus: StatusToClient | undefined;
  page: number;
}

type Changes = Partial<Record<'tab' | 'q' | 'category' | 'workStatus' | 'clientStatus' | 'page', string | number | null>>;

export function useProjectsUrlState() {
  const [params, setParams] = useSearchParams();

  const tabParam = params.get('tab');
  const categoryParam = params.get('category');
  const workStatusParam = params.get('workStatus');
  const clientStatusParam = params.get('clientStatus');
  const state: ProjectsUrlState = {
    tab: isOptionValue(PROJECT_TAB, tabParam) ? tabParam : 'active',
    q: params.get('q')?.trim() ?? '',
    category: isOptionValue(CATEGORY, categoryParam) ? categoryParam : undefined,
    workStatus: isOptionValue(WORK_STATUS, workStatusParam) ? workStatusParam : undefined,
    clientStatus: isOptionValue(STATUS_TO_CLIENT, clientStatusParam) ? clientStatusParam : undefined,
    page: Math.max(1, Number(params.get('page')) || 1),
  };

  const filter: ProjectFilter = {
    ...(state.q ? { q: state.q } : {}),
    ...(state.category ? { category: state.category } : {}),
    ...(state.workStatus ? { workStatus: state.workStatus } : {}),
    ...(state.clientStatus ? { clientStatus: state.clientStatus } : {}),
  };

  /** Updates the URL; anything but a page change goes back to page 1 */
  const update = (changes: Changes, { replace = false }: { replace?: boolean } = {}) => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [key, value] of Object.entries(changes)) {
          if (value === null || value === undefined || value === '') next.delete(key);
          else next.set(key, String(value));
        }
        if (!('page' in changes)) next.delete('page');
        if (next.get('tab') === 'active') next.delete('tab');
        if (next.get('page') === '1') next.delete('page');
        return next;
      },
      { replace },
    );
  };

  const filterCount = [state.category, state.workStatus, state.clientStatus].filter(Boolean).length;

  return { ...state, filter, filterCount, update };
}

/** Link target for a project's details, keeping the list's params (and where to go back to). */
export function useDetailsLink() {
  const location = useLocation();
  const onProjects = location.pathname.startsWith('/projects');
  return (projectId: number) => ({
    to: { pathname: `/projects/${projectId}`, search: onProjects ? location.search : '' },
    state: onProjects ? location.state : { backTo: location.pathname + location.search },
  });
}

/** Closes a drawer, back to where the user came from */
export function useCloseDrawer() {
  const navigate = useNavigate();
  const location = useLocation();
  return () => {
    const backTo = (location.state as { backTo?: string } | null)?.backTo;
    void navigate(backTo ?? `/projects${location.search}`);
  };
}
