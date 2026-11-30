import type { Category, WorkStatus } from '@/lib/enums';

import { api } from './http';

// Mirrors DashboardResponse.java. Only active projects count (not archived, not cancelled).
export interface Dashboard {
  /** 0 = empty account: show "Welcome, <name>" and "Add your first project" */
  totalActive: number;
  kpis: {
    activeWork: number;
    submitted: number;
    approved: number;
    disapproved: number;
  };
  /** Next 14 days, max 5, soonest first */
  schedule: ScheduleItem[];
  /** No status update in 30+ days (billing not finished), max 5, longest-waiting first */
  worthALook: FollowUpItem[];
  /** One bucket per enum value, in enums order, zeros included */
  workStatus: Bucket<WorkStatus>[];
  category: Bucket<Category>[];
}

export interface ScheduleItem {
  projectId: number;
  projectCode: string;
  description: string | null;
  date: string;
  kind: 'start' | 'completion';
}

export interface FollowUpItem {
  projectId: number;
  projectCode: string;
  description: string | null;
  lastStatusUpdate: string;
  daysSinceUpdate: number;
}

export interface Bucket<V extends string> {
  value: V;
  count: number;
}

export const dashboardKeys = {
  all: ['dashboard'] as const,
};

export const dashboardApi = {
  get: () => api.get<Dashboard>('/dashboard'),
};
