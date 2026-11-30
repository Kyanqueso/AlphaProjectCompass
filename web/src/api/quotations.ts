import { api, type Page, type PageParams } from './http';
import type { PurchaseOrder } from './purchaseOrders';

// Mirrors QuotationResponse.java
export interface Quotation {
  id: number;
  quotationNo: string;
}

export interface QuotationRequest {
  quotationNo: string;
}

export type QuotationListParams = PageParams & { q?: string };

export const quotationKeys = {
  all: ['quotations'] as const,
  list: (params: QuotationListParams) => [...quotationKeys.all, 'list', params] as const,
  detail: (id: number) => [...quotationKeys.all, 'detail', id] as const,
  purchaseOrders: (id: number) => [...quotationKeys.detail(id), 'purchase-orders'] as const,
};

export const quotationsApi = {
  /** q = search on the quotation # (the project form's dropdown) */
  list: (params: QuotationListParams = {}) => api.get<Page<Quotation>>('/quotations', params),
  get: (id: number) => api.get<Quotation>(`/quotations/${id}`),
  /** The PO/WO dropdown: only POs of the chosen quotation */
  purchaseOrders: (id: number) => api.get<PurchaseOrder[]>(`/quotations/${id}/purchase-orders`),
  /** 409 if the number already exists */
  create: (body: QuotationRequest) => api.post<Quotation>('/quotations', body),
  update: (id: number, body: QuotationRequest) => api.put<Quotation>(`/quotations/${id}`, body),
};
