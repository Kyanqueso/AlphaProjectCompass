import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';

import { errorMessage } from '@/api/errors';
import { Button } from '@/components/Button';
import { Field, Input } from '@/components/Form';
import { MailIcon } from '@/components/icons';
import { sendVerificationCode, verifyEmail } from '@/lib/auth';
import { showToast } from '@/lib/toast';

import { AuthLayout, BackToSignIn, FormError } from './AuthLayout';

/** Code field + Verify + Resend; calls onVerified(signedIn) once the code is accepted */
export function VerifyCodeForm({ email, onVerified }: { email: string; onVerified: (signedIn: boolean) => void }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'verify' | 'resend' | null>(null);

  const verify = async () => {
    if (code.trim().length < 4) {
      setError('Enter the code from the email.');
      return;
    }
    setBusy('verify');
    setError(null);
    try {
      onVerified(await verifyEmail(email, code));
    } catch (e) {
      setError(errorMessage(e, 'That code is wrong or expired.'));
    } finally {
      setBusy(null);
    }
  };

  const resend = async () => {
    setBusy('resend');
    setError(null);
    try {
      await sendVerificationCode(email);
      showToast({ message: `New code sent to ${email}`, tone: 'success' });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void verify();
      }}
    >
      {error ? <FormError>{error}</FormError> : null}
      <Field label="Verification code" htmlFor="code">
        <Input
          id="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
          className="text-center text-lg tracking-[0.4em] tabular-nums"
        />
      </Field>
      <Button type="submit" variant="primary" className="w-full" loading={busy === 'verify'}>
        Verify email
      </Button>
      <p className="text-center text-sm text-slate-500">
        No email?{' '}
        <button type="button" className="font-semibold text-brand-600 hover:underline disabled:opacity-50" disabled={busy !== null} onClick={() => void resend()}>
          Send a new code
        </button>
      </p>
    </form>
  );
}

/** /verify-email: for a sign-in whose email isn't verified yet (the code was just sent) */
export function VerifyEmailPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const state = location.state as { email?: string; redirect?: string } | null;
  if (!state?.email) return <Navigate to="/login" replace />;
  const { email, redirect } = state;

  return (
    <AuthLayout
      icon={{ node: <MailIcon size={20} />, tone: 'brand' }}
      title="Verify your email"
      subtitle={
        <>
          We sent a code to <strong className="font-semibold text-ink">{email}</strong>.
        </>
      }
    >
      <VerifyCodeForm
        email={email}
        onVerified={(signedIn) => {
          if (signedIn) void navigate(redirect && redirect.startsWith('/') && !redirect.startsWith('//') ? redirect : '/', { replace: true });
          else void navigate('/login?verified=1', { replace: true });
        }}
      />
      <BackToSignIn />
    </AuthLayout>
  );
}
