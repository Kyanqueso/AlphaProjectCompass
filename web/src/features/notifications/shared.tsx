import { faClock } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router';

import { notificationKeys, notificationsApi, type Notification } from '@/api/notifications';
import { initials } from '@/components/Misc';
import { cn } from '@/lib/cn';
import { formatRelative } from '@/lib/dates';
import type { NotificationType } from '@/lib/enums';
import { showToast } from '@/lib/toast';

/** Unread badge count: refreshes every 60 s and whenever the window regains focus. */
export function useUnreadCount(): number | undefined {
  const { data } = useQuery({
    queryKey: notificationKeys.unreadCount(),
    queryFn: notificationsApi.unreadCount,
    refetchInterval: 60_000,
    refetchOnWindowFocus: 'always',
    staleTime: 0,
    throwOnError: false, // a badge never takes over the page
  });
  return data?.count;
}

export function useMarkAllRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: notificationsApi.markAllRead,
    onSuccess: () => qc.invalidateQueries({ queryKey: notificationKeys.all }),
    onError: () => showToast({ message: "Couldn't mark notifications as read. Try again.", tone: 'error' }),
  });
}

/** Mark read, then open the project (if it still exists) */
export function useOpenNotification() {
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();

  return (n: Notification) => {
    if (!n.readAt) {
      notificationsApi
        .markRead(n.id)
        .then(() => qc.invalidateQueries({ queryKey: notificationKeys.all }))
        .catch(() => undefined); // opening the project matters more than the read flag
    }
    if (n.projectId !== null) {
      void navigate(`/projects/${n.projectId}`, { state: { backTo: location.pathname + location.search } });
    }
  };
}

/** The chip under each notification: which part of the workflow it's about. */
const CHIPS: Record<NotificationType, { label: string; className: string }> = {
  disapproved: { label: 'Returned', className: 'bg-rose-50 text-rose-700' },
  submitted: { label: 'Billing', className: 'bg-accent-50 text-accent-700' },
  approved: { label: 'Billing', className: 'bg-accent-50 text-accent-700' },
  invoicing: { label: 'Billing', className: 'bg-accent-50 text-accent-700' },
  after30days: { label: 'Billing', className: 'bg-accent-50 text-accent-700' },
  due_soon: { label: 'Work', className: 'bg-slate-100 text-slate-600' },
  work_updates: { label: 'Work', className: 'bg-slate-100 text-slate-600' },
  archived: { label: 'Archived', className: 'bg-slate-100 text-slate-600' },
};

/** The message, with its leading project code in brand blue ("PRJ-2026-0147 was submitted…"). */
function Message({ n }: { n: Notification }) {
  const code = n.projectCode;
  if (code && n.message.startsWith(code)) {
    return (
      <>
        <span className="font-semibold text-brand-600">{code}</span>
        {n.message.slice(code.length)}
      </>
    );
  }
  return <>{n.message}</>;
}

/** One notification row (bell dropdown and the notifications page). */
export function NotificationItem({ notification: n, onOpen }: { notification: Notification; onOpen: (n: Notification) => void }) {
  const unread = n.readAt === null;
  const chip = CHIPS[n.type];
  return (
    <button
      type="button"
      onClick={() => onOpen(n)}
      className={cn('flex w-full items-start gap-3 px-5 py-3.5 text-left transition-colors hover:bg-brand-50/60', unread ? 'bg-unread' : 'bg-white')}
    >
      <span
        className={cn(
          'flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
          n.type === 'disapproved' ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-600',
        )}
        aria-hidden
      >
        {n.actorName ? initials(n.actorName) : <FontAwesomeIcon icon={faClock} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm leading-snug text-ink">
          <Message n={n} />
        </span>
        <span className="mt-1.5 flex items-center gap-2">
          <span className={cn('rounded-md px-1.5 py-0.5 text-xs font-semibold', chip.className)}>{chip.label}</span>
          <span className="text-xs text-slate-400">{formatRelative(n.createdAt)}</span>
          {n.projectId === null && n.projectCode ? <span className="text-xs text-slate-400">· project deleted</span> : null}
        </span>
      </span>
      {unread ? (
        <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-600">
          <span className="sr-only">Unread</span>
        </span>
      ) : null}
    </button>
  );
}
