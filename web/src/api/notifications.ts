import type { Frequency, NotificationGroup, NotificationType } from '@/lib/enums';

import { api, type Page, type PageParams } from './http';

// Mirrors NotificationResponse.java; projectId is null once the project is deleted
export interface Notification {
  id: number;
  projectId: number | null;
  projectCode: string | null;
  /** Who caused it (for the initials); null = the system, e.g. the 30-day reminder */
  actorName: string | null;
  type: NotificationType;
  message: string;
  readAt: string | null;
  createdAt: string;
}

export interface UnreadCount {
  count: number;
}

// Mirrors NotificationSettingsResponse.java (these only control email; the bell shows everything)
export interface NotificationSettings {
  emailEnabled: boolean;
  frequency: Frequency;
  onSubmitted: boolean;
  onApproved: boolean;
  onDisapproved: boolean;
  onInvoicing: boolean;
  onDueSoon: boolean;
  onWorkUpdates: boolean;
  onArchived: boolean;
  updatedAt: string | null;
}

/** PUT sends every field */
export type UpdateNotificationSettingsRequest = Omit<NotificationSettings, 'updatedAt'>;

export type NotificationListParams = PageParams & { unreadOnly?: boolean; group?: NotificationGroup };

export const notificationKeys = {
  all: ['notifications'] as const,
  list: (params: NotificationListParams) => [...notificationKeys.all, 'list', params] as const,
  unreadCount: () => [...notificationKeys.all, 'unread-count'] as const,
  settings: () => [...notificationKeys.all, 'settings'] as const,
};

export const notificationsApi = {
  /** Newest first by default */
  list: (params: NotificationListParams = {}) => api.get<Page<Notification>>('/notifications', params),
  unreadCount: () => api.get<UnreadCount>('/notifications/unread-count'),
  markRead: (id: number) => api.patch<Notification>(`/notifications/${id}/read`),
  markAllRead: () => api.post<void>('/notifications/read-all'),
  getSettings: () => api.get<NotificationSettings>('/notifications/settings'),
  updateSettings: (body: UpdateNotificationSettingsRequest) =>
    api.put<NotificationSettings>('/notifications/settings', body),
};
