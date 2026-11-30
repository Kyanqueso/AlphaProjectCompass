import { faBell, faEnvelope } from '@fortawesome/free-solid-svg-icons';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { errorMessage } from '@/api/errors';
import { notificationKeys, notificationsApi, type NotificationListParams, type NotificationSettings } from '@/api/notifications';
import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { EmptyState } from '@/components/EmptyState';
import { Switch } from '@/components/Form';
import { Card, Skeleton } from '@/components/Misc';
import { Tabs } from '@/components/Tabs';
import { NotificationItem, useMarkAllRead, useOpenNotification, useUnreadCount } from '@/features/notifications/shared';
import { cn } from '@/lib/cn';
import { FREQUENCY } from '@/lib/enums';
import { showToast } from '@/lib/toast';

type Tab = 'all' | 'unread' | 'billing' | 'work';

const TAB_PARAMS: Record<Tab, NotificationListParams> = {
  all: {},
  unread: { unreadOnly: true },
  billing: { group: 'billing' },
  work: { group: 'work' },
};

export function NotificationsSection() {
  const [tab, setTab] = useState<Tab>('all');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const unread = useUnreadCount();
  const markAllRead = useMarkAllRead();
  const open = useOpenNotification();

  const feed = useInfiniteQuery({
    queryKey: [...notificationKeys.all, 'feed', tab],
    queryFn: ({ pageParam }) => notificationsApi.list({ ...TAB_PARAMS[tab], page: pageParam, size: 20 }),
    initialPageParam: 0,
    getNextPageParam: (last) => (last.page.number + 1 < last.page.totalPages ? last.page.number + 1 : undefined),
  });
  const items = feed.data?.pages.flatMap((p) => p.content) ?? [];

  return (
    <Card
      title="Notifications"
      action={
        <div className="flex items-center gap-1">
          <Button size="sm" variant="ghost" disabled={!unread} loading={markAllRead.isPending} onClick={() => markAllRead.mutate()}>
            Mark all as read
          </Button>
          <Button size="sm" icon={faEnvelope} onClick={() => setSettingsOpen(true)}>
            Email settings
          </Button>
        </div>
      }
    >
      <div className="border-b border-slate-100 px-4 lg:px-5">
        <Tabs<Tab>
          label="Notification filters"
          value={tab}
          onChange={setTab}
          items={[
            { value: 'all', label: 'All' },
            { value: 'unread', label: 'Unread', count: unread },
            { value: 'billing', label: 'Billing' },
            { value: 'work', label: 'Work' },
          ]}
        />
      </div>

      {feed.isPending ? (
        <div className="space-y-3 p-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState compact icon={faBell} title={tab === 'unread' ? "You're all caught up" : 'No notifications here yet'}>
          {tab === 'unread' ? 'New project updates will show up here.' : undefined}
        </EmptyState>
      ) : (
        <>
          <div className="divide-y divide-slate-100">
            {items.map((n) => (
              <NotificationItem key={n.id} notification={n} onOpen={open} />
            ))}
          </div>
          {feed.hasNextPage ? (
            <div className="border-t border-slate-100 p-3 text-center">
              <Button size="sm" variant="ghost" loading={feed.isFetchingNextPage} onClick={() => void feed.fetchNextPage()}>
                Show more
              </Button>
            </div>
          ) : null}
        </>
      )}

      {settingsOpen ? <EmailSettingsDialog onClose={() => setSettingsOpen(false)} /> : null}
    </Card>
  );
}

type SettingKey = 'onSubmitted' | 'onApproved' | 'onDisapproved' | 'onInvoicing' | 'onDueSoon' | 'onWorkUpdates' | 'onArchived';

const GROUPS: Array<{ title: string; items: Array<{ key: SettingKey; label: string }> }> = [
  {
    title: 'Billing',
    items: [
      { key: 'onSubmitted', label: 'Submitted to client' },
      { key: 'onApproved', label: 'Client approved' },
      { key: 'onDisapproved', label: 'Client disapproved' },
      { key: 'onInvoicing', label: 'Moved to invoicing' },
    ],
  },
  {
    title: 'Work',
    items: [
      { key: 'onDueSoon', label: 'Starting or due soon' },
      { key: 'onWorkUpdates', label: 'Work updates changed' },
      { key: 'onArchived', label: 'Project archived' },
    ],
  },
];

/** Email only: the bell always shows everything. Save keeps, Cancel throws the changes away. */
function EmailSettingsDialog({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const settings = useQuery({ queryKey: notificationKeys.settings(), queryFn: notificationsApi.getSettings, throwOnError: false });
  const [draft, setDraft] = useState<NotificationSettings | null>(null);

  useEffect(() => {
    if (settings.data && draft === null) setDraft(settings.data);
  }, [settings.data, draft]);

  const save = useMutation({
    mutationFn: (s: NotificationSettings) => {
      const { updatedAt, ...body } = s;
      void updatedAt;
      return notificationsApi.updateSettings(body);
    },
    onSuccess: (saved) => {
      qc.setQueryData(notificationKeys.settings(), saved);
      showToast({ message: 'Email settings saved', tone: 'success' });
      onClose();
    },
  });

  const set = <K extends keyof NotificationSettings>(key: K, value: NotificationSettings[K]) =>
    setDraft((d) => (d ? { ...d, [key]: value } : d));

  return (
    <Dialog
      open
      onClose={onClose}
      dismissible={!save.isPending}
      title="Email settings"
      description="Choose which updates also reach your inbox. The bell always shows everything."
      footer={
        <>
          <Button onClick={onClose} disabled={save.isPending}>
            Cancel
          </Button>
          <Button variant="primary" disabled={!draft} loading={save.isPending} onClick={() => draft && save.mutate(draft)}>
            {save.isError ? 'Try again' : 'Save'}
          </Button>
        </>
      }
    >
      {!draft ? (
        settings.isError ? (
          <p className="text-sm text-slate-600">{errorMessage(settings.error)}</p>
        ) : (
          <div className="space-y-3">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-8 w-full" />
            ))}
          </div>
        )
      ) : (
        <div className="space-y-5">
          <Switch id="email-enabled" label="Email notifications" description="Master switch for every email below." checked={draft.emailEnabled} onChange={(v) => set('emailEnabled', v)} />

          <div className={cn('space-y-5 transition-opacity', !draft.emailEnabled && 'opacity-50')} aria-disabled={!draft.emailEnabled}>
            <fieldset disabled={!draft.emailEnabled}>
              <legend className="mb-2 text-sm font-medium text-slate-800">How often</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {FREQUENCY.map((f) => (
                  <label
                    key={f.value}
                    className={cn(
                      'flex items-center gap-2 rounded-lg border p-3 text-sm',
                      draft.emailEnabled ? 'cursor-pointer' : 'cursor-not-allowed',
                      draft.frequency === f.value ? 'border-brand-500 bg-brand-50 ring-1 ring-brand-500' : 'border-slate-300',
                    )}
                  >
                    <input type="radio" name="frequency" className="accent-brand-600" checked={draft.frequency === f.value} onChange={() => set('frequency', f.value)} />
                    {f.label}
                  </label>
                ))}
              </div>
            </fieldset>

            {GROUPS.map((group) => (
              <fieldset key={group.title} className="space-y-3">
                <legend className="mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">{group.title}</legend>
                {group.items.map((item) => (
                  <Switch
                    key={item.key}
                    id={`email-${item.key}`}
                    label={item.label}
                    checked={draft[item.key]}
                    disabled={!draft.emailEnabled}
                    onChange={(v) => set(item.key, v)}
                  />
                ))}
              </fieldset>
            ))}
          </div>

          {save.isError ? (
            <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">
              {errorMessage(save.error)}
            </p>
          ) : null}
        </div>
      )}
    </Dialog>
  );
}
