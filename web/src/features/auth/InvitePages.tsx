import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';

import { errorMessage } from '@/api/errors';
import { ApiError } from '@/api/http';
import { inviteKeys, invitesApi } from '@/api/invites';
import { Button, ButtonLink } from '@/components/Button';
import { Field, Input } from '@/components/Form';
import { TimerIcon } from '@/components/icons';
import { FullPageSpinner } from '@/components/Misc';
import { completeInvite, LOCAL_PASSWORD } from '@/lib/auth';
import { labelOf, ROLE } from '@/lib/enums';
import { queryClient } from '@/lib/queryClient';
import { showToast } from '@/lib/toast';

import { AuthLayout, FormError } from './AuthLayout';

/** /invite/:token (local mode): set up the account. Expired, used or unknown tokens go to /invite/expired. */
export function InviteSetupPage() {
  const { token = '' } = useParams();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [rootError, setRootError] = useState<string | null>(null);
  const invite = useQuery({
    queryKey: inviteKeys.lookup(token),
    queryFn: () => invitesApi.lookup(token),
    throwOnError: false,
    retry: false,
  });

  if (invite.isPending) return <FullPageSpinner />;
  if (invite.error instanceof ApiError && invite.error.status === 404) return <Navigate to="/invite/expired" replace />;
  if (invite.data && invite.data.status !== 'pending') return <Navigate to="/invite/expired" replace />;

  const onSubmit = async () => {
    if (!invite.data) return;
    setSubmitting(true);
    setRootError(null);
    try {
      const user = await completeInvite(token);
      queryClient.clear();
      showToast({ message: `Welcome, ${user.fullName.split(' ')[0] ?? user.fullName}!`, tone: 'success' });
      void navigate('/', { replace: true });
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        void navigate('/invite/expired', { replace: true });
        return;
      }
      setRootError(errorMessage(e));
    } finally {
      setSubmitting(false);
    }
  };

  if (!invite.data) {
    return (
      <AuthLayout title="Set up your account">
        <FormError>{errorMessage(invite.error)}</FormError>
        <Button className="mt-4 w-full" onClick={() => void invite.refetch()}>
          Try again
        </Button>
      </AuthLayout>
    );
  }

  const { email, role, invitedByName } = invite.data;
  return (
    <AuthLayout
      title="Set up your account"
      subtitle={`${invitedByName ?? 'An admin'} invited you as a ${labelOf(ROLE, role)}.`}
    >
      <form
        noValidate
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void onSubmit();
        }}
      >
        {rootError ? <FormError>{rootError}</FormError> : null}
        <Field label="Email" htmlFor="email" hint={`Local mode: you'll sign in with the password “${LOCAL_PASSWORD}”.`}>
          <Input id="email" type="email" value={email} disabled />
        </Field>
        <Button type="submit" variant="primary" className="w-full" loading={submitting}>
          Create account
        </Button>
      </form>
    </AuthLayout>
  );
}

export function InviteExpiredPage() {
  return (
    <AuthLayout
      icon={{ node: <TimerIcon size={20} />, tone: 'accent' }}
      title="This invite has expired"
      subtitle="Invite links work for 7 days. Ask your admin to send you a new invite."
    >
      <ButtonLink to="/login" className="w-full">
        Back to sign in
      </ButtonLink>
    </AuthLayout>
  );
}
