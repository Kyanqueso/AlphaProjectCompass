import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';

import { errorMessage } from '@/api/errors';
import { notificationKeys, notificationsApi, type Notification } from '@/api/notifications';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { BellIcon } from '@/components/icons';
import { Skeleton } from '@/components/Misc';
import { Popover } from '@/components/Popover';
import { cn } from '@/lib/cn';

import { NotificationItem, useMarkAllRead, useOpenNotification, useUnreadCount } from './shared';

const LATEST = { size: 4 };

/** Header bell: newest 4 notifications + unread count. Closes on outside click or Esc. */
export function BellDropdown() {
  const [open, setOpen] = useState(false);
  const unread = useUnreadCount();
  const markAllRead = useMarkAllRead();
  const openNotification = useOpenNotification();
  const latest = useQuery({
    queryKey: notificationKeys.list(LATEST),
    queryFn: () => notificationsApi.list(LATEST),
    enabled: open,
    throwOnError: false,
  });

  const onOpen = (n: Notification) => {
    setOpen(false);
    openNotification(n);
  };

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      label="Notifications"
      className="w-[min(400px,calc(100vw-16px))] rounded-2xl"
      renderTrigger={(ref, props) => (
        <button
          ref={ref}
          type="button"
          aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
          className={cn(
            'relative flex size-10 items-center justify-center rounded-xl transition-colors',
            open ? 'bg-brand-600 text-white' : 'bg-canvas text-ink hover:bg-slate-200/70',
          )}
          {...props}
        >
          <BellIcon size={20} />
          {unread ? <span className="absolute top-2 right-2 size-2.5 rounded-[3px] bg-accent-500" aria-hidden /> : null}
        </button>
      )}
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
        <div className="flex items-center gap-2">
          <p className="font-display text-lg font-bold text-ink">Notifications</p>
          {unread ? <span className="rounded-full bg-accent-500 px-2 py-0.5 text-xs font-bold text-ink">{unread} new</span> : null}
        </div>
        {unread ? (
          <button
            type="button"
            disabled={markAllRead.isPending}
            onClick={() => markAllRead.mutate()}
            className="text-sm font-semibold text-brand-600 hover:underline disabled:opacity-50"
          >
            Mark all read
          </button>
        ) : null}
      </div>

      <div className="min-h-0 flex-1 divide-y divide-slate-100 overflow-y-auto">
        {latest.isPending ? (
          Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="flex gap-3 px-5 py-3.5">
              <Skeleton className="size-9 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3.5 w-4/5" />
                <Skeleton className="h-3 w-1/3" />
              </div>
            </div>
          ))
        ) : latest.isError ? (
          <div className="px-5 py-6 text-center text-sm text-slate-600">
            {errorMessage(latest.error)}
            <div className="mt-2">
              <Button size="sm" onClick={() => void latest.refetch()}>
                Try again
              </Button>
            </div>
          </div>
        ) : latest.data.content.length === 0 ? (
          <EmptyState compact title="No notifications yet">
            You'll see project updates here.
          </EmptyState>
        ) : (
          latest.data.content.map((n) => <NotificationItem key={n.id} notification={n} onOpen={onOpen} />)
        )}
      </div>

      <Link
        to="/people#notifications"
        onClick={() => setOpen(false)}
        className="block border-t border-slate-100 px-5 py-3.5 text-center text-sm font-semibold text-brand-600 hover:bg-slate-50"
      >
        View all notifications
      </Link>
    </Popover>
  );
}
