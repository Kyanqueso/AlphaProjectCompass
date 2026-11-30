import { api, type Page, type PageParams } from './http';

// Mirrors PurchaseOrderResponse.java
export interface PurchaseOrder {
  id: number;
  poNo: string;
  quotationId: number;
  quotationNo: string;
}

export interface PurchaseOrderRequest {
  poNo: string;
  quotationId: number;
}

export const purchaseOrderKeys = {
  all: ['purchase-orders'] as const,
  list: (params: PageParams) => [...purchaseOrderKeys.all, 'list', params] as const,
  detail: (id: number) => [...purchaseOrderKeys.all, 'detail', id] as const,
};

export const purchaseOrdersApi = {
  list: (params: PageParams = {}) => api.get<Page<PurchaseOrder>>('/purchase-orders', params),
  get: (id: number) => api.get<PurchaseOrder>(`/purchase-orders/${id}`),
  /** 409 if the number already exists */
  create: (body: PurchaseOrderRequest) => api.post<PurchaseOrder>('/purchase-orders', body),
  /** 409 if the PO is used by projects and its quotation would change */
  update: (id: number, body: PurchaseOrderRequest) => api.put<PurchaseOrder>(`/purchase-orders/${id}`, body),
};
