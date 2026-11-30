import type { BillingStatus } from '@/lib/enums';

import { api, request, type Page, type PageParams } from './http';
import { projectKeys } from './projects';

// Mirrors BillingRecordResponse.java: one record per project
export interface BillingRecord {
  id: number;
  projectId: number;
  projectCode: string;
  projectDescription: string | null;
  invoiceNo: string | null;
  invoiceDate: string | null;
  collectedDate: string | null;
  status: BillingStatus;
  createdAt: string;
  updatedAt: string;
}

// Mirrors BillingRecordRequest.java. POST needs projectId; PUT ignores it and replaces every field.
export interface BillingRecordRequest {
  projectId?: number;
  invoiceNo: string | null;
  invoiceDate: string | null;
  collectedDate: string | null;
  status: BillingStatus;
}

export interface BillingCounts {
  all: number;
  ongoing: number;
  invoicing: number;
  collectionDone: number;
}

export interface BillableProject {
  id: number;
  projectCode: string;
  description: string | null;
}

export type BillingListParams = PageParams & { status?: BillingStatus; q?: string };

export const billingKeys = {
  all: ['billing'] as const,
  list: (params: BillingListParams) => [...billingKeys.all, 'list', params] as const,
  counts: (q: string | undefined) => [...billingKeys.all, 'counts', q ?? ''] as const,
  billableProjects: () => [...billingKeys.all, 'billable-projects'] as const,
  forProject: (projectId: number) => [...projectKeys.detail(projectId), 'billing'] as const,
};

export const billingApi = {
  list: (params: BillingListParams) => api.get<Page<BillingRecord>>('/billing', params),
  counts: (q?: string) => api.get<BillingCounts>('/billing/counts', { q }),
  /** Active projects without a billing record (the Add dialog's Project dropdown) */
  billableProjects: () => api.get<BillableProject[]>('/billing/billable-projects'),
  get: (id: number) => api.get<BillingRecord>(`/billing/${id}`),
  /** null when the project has no billing record yet (the backend answers 204) */
  getForProject: async (projectId: number) =>
    (await request<BillingRecord | undefined>('GET', `/projects/${projectId}/billing`)) ?? null,
  create: (body: BillingRecordRequest) => api.post<BillingRecord>('/billing', body),
  update: (id: number, body: BillingRecordRequest) => api.put<BillingRecord>(`/billing/${id}`, body),
  /** "Remove record": the project goes back to ongoing */
  remove: (id: number) => api.delete(`/billing/${id}`),
};
