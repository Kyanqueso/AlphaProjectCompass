import type { Role } from '@/lib/enums';

import { api, type Page, type PageParams } from './http';

// Mirrors UserResponse.java
export interface User {
  id: string;
  fullName: string;
  email: string;
  role: Role;
  createdAt: string;
}

export const userKeys = {
  all: ['users'] as const,
  me: () => [...userKeys.all, 'me'] as const,
  list: (params: PageParams) => [...userKeys.all, 'list', params] as const,
};

export const usersApi = {
  /** The signed-in user, including their role (admin / viewer) */
  me: () => api.get<User>('/users/me'),
  /** Active users only */
  list: (params: PageParams = {}) => api.get<Page<User>>('/users', params),
  get: (id: string) => api.get<User>(`/users/${id}`),
  /** 409 when it would leave no admin */
  updateRole: (id: string, role: Role) => api.patch<User>(`/users/${id}/role`, { role }),
  /** Soft delete: their name stays on past activity. 409 for the last admin. */
  remove: (id: string) => api.delete(`/users/${id}`),
};
