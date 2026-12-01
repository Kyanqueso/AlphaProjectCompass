import { zodResolver } from '@hookform/resolvers/zod';
import { faTrash, faUserPlus } from '@fortawesome/free-solid-svg-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { errorMessage } from '@/api/errors';
import { ApiError } from '@/api/http';
import { inviteKeys, invitesApi, type Invite } from '@/api/invites';
import { userKeys, usersApi, type User } from '@/api/users';
import { Button, IconButton } from '@/components/Button';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Dialog } from '@/components/Dialog';
import { Field, Input } from '@/components/Form';
import { Avatar, Card, Skeleton } from '@/components/Misc';
import { Badge, StatusBadge } from '@/components/StatusBadge';
import { Tooltip } from '@/components/Tooltip';
import { useCurrentUser, useIsAdmin } from '@/features/auth/session';
import { cancelInviteEmail, sendInviteEmail } from '@/lib/auth';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/dates';
import { labelOf, ROLE, type Role } from '@/lib/enums';
import { showToast } from '@/lib/toast';

const ALL_USERS = { size: 200, sort: 'fullName' };
const LAST_ADMIN = 'There must always be at least one admin.';
const NOT_YOURSELF = "You can't remove yourself.";

export function UsersSection() {
  const isAdmin = useIsAdmin();
  const me = useCurrentUser();
  const qc = useQueryClient();
  const [inviting, setInviting] = useState(false);
  const [removing, setRemoving] = useState<User | null>(null);
  const [deletingInvite, setDeletingInvite] = useState<Invite | null>(null);

  const users = useQuery({ queryKey: userKeys.list(ALL_USERS), queryFn: () => usersApi.list(ALL_USERS) });
  const invites = useQuery({ queryKey: inviteKeys.open(), queryFn: invitesApi.listOpen, enabled: isAdmin, throwOnError: false });

  const adminCount = users.data?.content.filter((u) => u.role === 'admin').length ?? 0;
  const isLastAdmin = (u: User) => u.role === 'admin' && adminCount <= 1;

  const changeRole = useMutation({
    mutationFn: ({ user, role }: { user: User; role: Role }) => usersApi.updateRole(user.id, role),
    onSuccess: (updated) => {
      void qc.invalidateQueries({ queryKey: userKeys.all });
      showToast({ message: `${updated.fullName} is now ${labelOf(ROLE, updated.role)}`, tone: 'success' });
    },
    onError: (e) => showToast({ message: errorMessage(e), tone: 'error' }),
  });

  const inviteAgain = useMutation({
    mutationFn: async (invite: Invite) => {
      const created = await invitesApi.create({ email: invite.email, fullName: invite.fullName, role: invite.role });
      return { created, emailError: await emailInvite(created, true) };
    },
    onSuccess: ({ created, emailError }) => {
      void qc.invalidateQueries({ queryKey: inviteKeys.all });
      if (emailError) showToast({ message: `Invite renewed, but the email wasn't sent: ${emailError}`, tone: 'error' });
      else showToast({ message: `New 7-day invite sent to ${created.email}`, tone: 'success' });
    },
    onError: (e) => showToast({ message: errorMessage(e), tone: 'error' }),
  });

  // The backend's timestamps are local time without a zone, so compare in local time too
  const now = format(new Date(), "yyyy-MM-dd'T'HH:mm:ss");

  return (
    <Card
      title={`Users${users.data ? ` · ${users.data.page.totalElements}` : ''}`}
      action={
        isAdmin ? (
          <Button size="sm" variant="primary" icon={faUserPlus} onClick={() => setInviting(true)}>
            Invite user
          </Button>
        ) : null
      }
    >
      {users.isPending ? (
        <div className="space-y-3 p-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {users.data?.content.map((u) => (
            <li key={u.id} className="flex flex-wrap items-center gap-3 px-4 py-3 lg:px-5">
              <Avatar name={u.fullName} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-900">
                  {u.fullName}
                  {u.id === me.id ? <span className="font-normal text-slate-500"> (you)</span> : null}
                </p>
                <p className="truncate text-sm text-slate-600">{u.email}</p>
              </div>
              {isAdmin ? (
                <div className="flex items-center gap-1">
                  <RoleSelect
                    user={u}
                    locked={isLastAdmin(u)}
                    pending={changeRole.isPending && changeRole.variables?.user.id === u.id}
                    onChange={(role) => changeRole.mutate({ user: u, role })}
                  />
                  {u.id === me.id || isLastAdmin(u) ? (
                    <Tooltip content={u.id === me.id ? NOT_YOURSELF : LAST_ADMIN} focusable>
                      <IconButton icon={faTrash} label={`Remove ${u.fullName}`} variant="danger-ghost" size="sm" disabled />
                    </Tooltip>
                  ) : (
                    <IconButton icon={faTrash} label={`Remove ${u.fullName}`} variant="danger-ghost" size="sm" onClick={() => setRemoving(u)} />
                  )}
                </div>
              ) : (
                <StatusBadge options={ROLE} value={u.role} />
              )}
            </li>
          ))}

          {/* Invites not accepted yet (admins only) */}
          {invites.data?.map((invite) => {
            const expired = invite.expiresAt <= now;
            return (
              <li key={`invite-${invite.id}`} className="flex flex-wrap items-center gap-3 bg-slate-50/60 px-4 py-3 lg:px-5">
                <Avatar name={invite.fullName} />
                {/* keeps the name readable; on phones the buttons wrap onto their own line */}
                <div className="min-w-40 flex-1">
                  <p className="truncate text-sm font-medium text-slate-900">{invite.fullName}</p>
                  <p className="truncate text-sm text-slate-600">
                    {invite.email} · {labelOf(ROLE, invite.role)}
                  </p>
                </div>
                <div className="ml-auto flex items-center gap-2">
                  {expired ? (
                    <>
                      <Badge tone="warning">Invite expired</Badge>
                      <Button
                        size="sm"
                        loading={inviteAgain.isPending && inviteAgain.variables?.id === invite.id}
                        onClick={() => inviteAgain.mutate(invite)}
                      >
                        Invite again
                      </Button>
                    </>
                  ) : (
                    <div className="text-right">
                      <Badge tone="info">Invited · Pending</Badge>
                      <p className="mt-0.5 text-xs text-slate-500">Expires {formatDate(invite.expiresAt)}</p>
                    </div>
                  )}
                  <IconButton
                    icon={faTrash}
                    label={`Delete invite for ${invite.email}`}
                    variant="danger-ghost"
                    size="sm"
                    onClick={() => setDeletingInvite(invite)}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {inviting ? <InviteDialog onClose={() => setInviting(false)} /> : null}
      <ConfirmDialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title={`Remove ${removing?.fullName ?? ''}?`}
        description="They lose access straight away. Their name stays on the project activity they made."
        confirmLabel="Remove user"
        tone="danger"
        onConfirm={async () => {
          if (!removing) return;
          await usersApi.remove(removing.id);
          void qc.invalidateQueries({ queryKey: userKeys.all });
          showToast({ message: `${removing.fullName} was removed` });
        }}
      />
      <ConfirmDialog
        open={deletingInvite !== null}
        onClose={() => setDeletingInvite(null)}
        title={`Delete the invite for ${deletingInvite?.email ?? ''}?`}
        description="The link in their email stops working. You can invite them again later."
        confirmLabel="Delete invite"
        tone="danger"
        onConfirm={async () => {
          if (!deletingInvite) return;
          await invitesApi.revoke(deletingInvite.id);
          await cancelInviteEmail(deletingInvite.email).catch(() => undefined);
          void qc.invalidateQueries({ queryKey: inviteKeys.all });
          showToast({ message: `Invite for ${deletingInvite.email} deleted` });
        }}
      />
    </Card>
  );
}

function RoleSelect({ user, locked, pending, onChange }: { user: User; locked: boolean; pending: boolean; onChange: (role: Role) => void }) {
  const select = (
    <select
      aria-label={`Role for ${user.fullName}`}
      value={user.role}
      disabled={locked || pending}
      onChange={(e) => onChange(e.target.value as Role)}
      className="h-8 rounded-md border border-slate-300 bg-white pr-7 pl-2 text-sm disabled:cursor-not-allowed disabled:border-field-disabled-border disabled:bg-field-disabled disabled:text-field-disabled-ink"
    >
      {ROLE.map((r) => (
        <option key={r.value} value={r.value}>
          {r.label}
        </option>
      ))}
    </select>
  );
  return locked ? (
    <Tooltip content={LAST_ADMIN} focusable>
      {select}
    </Tooltip>
  ) : (
    select
  );
}

const inviteSchema = z.object({
  fullName: z.string().trim().min(1, 'Enter their full name'),
  email: z.string().trim().min(1, 'Enter their work email').email('Enter a valid email'),
  role: z.enum(['viewer', 'admin']),
});
type InviteValues = z.infer<typeof inviteSchema>;

/** Neon emails the invite (local mode: the backend logs the link); returns an error message or null */
async function emailInvite(invite: Invite, resend: boolean): Promise<string | null> {
  try {
    await sendInviteEmail(invite.email, invite.role, resend);
    return null;
  } catch (e) {
    return errorMessage(e);
  }
}

const ROLE_CARDS: Array<{ value: Role; title: string; body: string }> = [
  { value: 'viewer', title: 'Viewer', body: 'Can see everything, change nothing.' },
  { value: 'admin', title: 'Admin', body: 'Can add, edit, archive and invite.' },
];

function InviteDialog({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors },
  } = useForm<InviteValues>({ resolver: zodResolver(inviteSchema), defaultValues: { fullName: '', email: '', role: 'viewer' } });
  const role = watch('role');

  const invite = useMutation({
    mutationFn: async (v: InviteValues) => {
      const created = await invitesApi.create({ email: v.email, fullName: v.fullName, role: v.role });
      return { created, emailError: await emailInvite(created, false) };
    },
    onSuccess: ({ created, emailError }) => {
      void qc.invalidateQueries({ queryKey: inviteKeys.all });
      if (emailError) showToast({ message: `Invite saved, but the email wasn't sent: ${emailError}. Use Invite again to retry.`, tone: 'error' });
      else showToast({ message: `Invite sent to ${created.email}`, tone: 'success' });
      onClose();
    },
    onError: (e) => {
      // Duplicate email (existing user or pending invite) → inline under the email field
      if (e instanceof ApiError && e.status === 409) setError('email', { message: e.message });
      else setError('root', { message: errorMessage(e) });
    },
  });

  return (
    <Dialog
      open
      onClose={onClose}
      dismissible={!invite.isPending}
      title="Invite user"
      description="They get an email with a link to set up their account. The invite lasts 7 days."
      footer={
        <>
          <Button onClick={onClose} disabled={invite.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="invite-form" variant="primary" loading={invite.isPending}>
            Send invite
          </Button>
        </>
      }
    >
      <form id="invite-form" onSubmit={handleSubmit((v) => invite.mutate(v))} noValidate className="space-y-4">
        {errors.root?.message ? (
          <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">
            {errors.root.message}
          </p>
        ) : null}
        <Field label="Full name" htmlFor="invite-name" required error={errors.fullName?.message}>
          <Input id="invite-name" autoComplete="off" invalid={!!errors.fullName} {...register('fullName')} />
        </Field>
        <Field label="Work email" htmlFor="invite-email" required error={errors.email?.message}>
          <Input id="invite-email" type="email" autoComplete="off" invalid={!!errors.email} {...register('email')} />
        </Field>
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-slate-800">Role</legend>
          <div className="grid grid-cols-2 gap-2">
            {ROLE_CARDS.map((card) => (
              <label
                key={card.value}
                className={cn(
                  'cursor-pointer rounded-lg border p-3',
                  role === card.value ? 'border-brand-500 bg-brand-50 ring-1 ring-brand-500' : 'border-slate-300 hover:bg-slate-50',
                )}
              >
                <span className="flex items-center gap-2 text-sm font-medium text-slate-900">
                  <input type="radio" value={card.value} className="accent-brand-600" {...register('role')} />
                  {card.title}
                </span>
                <span className="mt-1 block text-xs text-slate-600">{card.body}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </form>
    </Dialog>
  );
}
