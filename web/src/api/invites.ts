import type { Role } from '@/lib/enums';

import { api } from './http';
import type { User } from './users';

// Mirrors InviteResponse.java (admin list). Expired = acceptedAt null and expiresAt in the past.
export interface Invite {
  id: number;
  email: string;
  fullName: string;
  role: Role;
  invitedById: string | null;
  invitedByName: string | null;
  expiresAt: string;
  acceptedAt: string | null;
}

export interface CreateInviteRequest {
  email: string;
  fullName: string;
  role: Role;
}

// Mirrors InviteLookupResponse.java (public invite page)
export interface InviteLookup {
  email: string;
  fullName: string;
  role: Role;
  invitedByName: string | null;
  expiresAt: string;
  /** expired / accepted → go to /invite/expired */
  status: 'pending' | 'expired' | 'accepted';
}

export const inviteKeys = {
  all: ['invites'] as const,
  open: () => [...inviteKeys.all, 'open'] as const,
  lookup: (token: string) => [...inviteKeys.all, 'token', token] as const,
};

export const invitesApi = {
  /** Not yet accepted, expired ones included (admin) */
  listOpen: () => api.get<Invite[]>('/invites'),
  /** Also "Invite again" for an expired invite. 409 for an existing user or a pending invite. */
  create: (body: CreateInviteRequest) => api.post<Invite>('/invites', body),
  lookup: (token: string) => api.get<InviteLookup>(`/invites/token/${encodeURIComponent(token)}`),
  /** Creates the user profile. 409 if expired or already used. */
  accept: (token: string) => api.post<User>(`/invites/token/${encodeURIComponent(token)}/accept`),
  revoke: (id: number) => api.delete(`/invites/${id}`),
};
