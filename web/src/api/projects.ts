import type {
  BillingStatus,
  Category,
  CocCow,
  ProjectTab,
  ServiceReport,
  StatusToClient,
  WorkStatus,
  WorkUpdate,
} from '@/lib/enums';

import { api, type Page, type PageParams } from './http';

// Mirrors ProjectResponse.java. Dates are "YYYY-MM-DD", timestamps "YYYY-MM-DDTHH:mm:ss".
export interface Project {
  id: number;
  projectCode: string;
  quotationId: number;
  quotationNo: string;
  poId: number | null;
  poNo: string | null;
  category: Category;
  description: string | null;
  poDate: string | null;
  contractAmount: number | null;
  workStatus: WorkStatus | null;
  startDate: string | null;
  completionDate: string | null;
  serviceReport: ServiceReport | null;
  cocCow: CocCow | null;
  workUpdate: WorkUpdate | null;
  statusToClient: StatusToClient | null;
  billingStatus: BillingStatus;
  archivedAt: string | null;
  createdById: string | null;
  createdByName: string | null;
  createdAt: string;
  updatedAt: string;
  /** Send back on PATCH. A 409 with code "stale_version" means someone else saved first. */
  version: number;
  /** Disapproved submission rounds ("Rejected 2 times") */
  rejectedCount: number;
  /** Code of another project on the same PO ("Shares PO with …"), or null */
  sharesPoWith: string | null;
}

// Mirrors CreateProjectRequest.java
export interface CreateProjectRequest {
  quotationId: number;
  poId?: number | null;
  category: Category;
  description?: string | null;
  poDate?: string | null;
  contractAmount?: number | null;
  workStatus?: WorkStatus | null;
  startDate?: string | null;
  completionDate?: string | null;
  serviceReport?: ServiceReport | null;
  cocCow?: CocCow | null;
  workUpdate?: WorkUpdate | null;
}

/** Fields a PATCH can empty by listing them in `clear` (UpdateProjectRequest.ClearableField) */
export type ClearableField =
  | 'poId'
  | 'description'
  | 'poDate'
  | 'contractAmount'
  | 'workStatus'
  | 'startDate'
  | 'completionDate'
  | 'serviceReport'
  | 'cocCow'
  | 'workUpdate';

// Mirrors UpdateProjectRequest.java; empty a field by listing it in `clear`
export interface UpdateProjectRequest {
  clear?: ClearableField[];
  /** Move to another quotation; a PO that doesn't belong to it is cleared unless poId picks a new one */
  quotationId?: number;
  version: number;
  poId?: number;
  category?: Category;
  description?: string;
  poDate?: string;
  contractAmount?: number;
  workStatus?: WorkStatus;
  startDate?: string;
  completionDate?: string;
  serviceReport?: ServiceReport;
  cocCow?: CocCow;
  workUpdate?: WorkUpdate;
}

/** Search + filter popover. Every field optional. */
export type ProjectFilter = {
  q?: string;
  category?: Category;
  workStatus?: WorkStatus;
  clientStatus?: StatusToClient;
};

export type ProjectListParams = ProjectFilter & PageParams & { tab?: ProjectTab };

export interface ProjectCounts {
  active: number;
  cancelled: number;
  archive: number;
}

export interface ProjectReference {
  id: number;
  projectCode: string;
  description: string | null;
  sharedBy: 'quotation' | 'po';
  archived: boolean;
}

// Mirrors ActivityResponse.java: one row per changed field
export interface Activity {
  id: number;
  projectId: number;
  userId: string | null;
  userName: string | null;
  field: string;
  oldValue: string | null;
  newValue: string | null;
  createdAt: string;
}

// Everything about a project lives under projectKeys.detail(id)
export const projectKeys = {
  all: ['projects'] as const,
  lists: () => [...projectKeys.all, 'list'] as const,
  list: (params: ProjectListParams) => [...projectKeys.lists(), params] as const,
  counts: (filter: ProjectFilter) => [...projectKeys.all, 'counts', filter] as const,
  detail: (id: number) => [...projectKeys.all, 'detail', id] as const,
  references: (id: number) => [...projectKeys.detail(id), 'references'] as const,
  activity: (id: number, params: PageParams) => [...projectKeys.detail(id), 'activity', params] as const,
};

export const projectsApi = {
  list: (params: ProjectListParams) => api.get<Page<Project>>('/projects', params),
  counts: (filter: ProjectFilter) => api.get<ProjectCounts>('/projects/counts', filter),
  get: (id: number) => api.get<Project>(`/projects/${id}`),
  create: (body: CreateProjectRequest) => api.post<Project>('/projects', body),
  update: (id: number, body: UpdateProjectRequest) => api.patch<Project>(`/projects/${id}`, body),
  archive: (id: number) => api.post<Project>(`/projects/${id}/archive`),
  restore: (id: number) => api.post<Project>(`/projects/${id}/restore`),
  /** Only archived projects. Can't be undone. */
  deletePermanently: (id: number) => api.delete(`/projects/${id}`),
  references: (id: number) => api.get<ProjectReference[]>(`/projects/${id}/references`),
  activity: (id: number, params: PageParams = {}) => api.get<Page<Activity>>(`/projects/${id}/activity`, params),
};
