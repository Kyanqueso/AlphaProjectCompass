import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useLocation, useNavigate } from 'react-router';
import { z } from 'zod';

import { errorMessage } from '@/api/errors';
import { Button, ButtonLink } from '@/components/Button';
import { Field, Input, PasswordInput } from '@/components/Form';
import { MailIcon } from '@/components/icons';
import { requestPasswordReset, resetPassword, signOut, usesNeonAuth } from '@/lib/auth';
import { showToast } from '@/lib/toast';

import { AuthLayout, BackToSignIn, FormError } from './AuthLayout';

// ---------- /forgot-password ----------

const emailSchema = z.object({ email: z.string().trim().min(1, 'Enter your email').email('Enter a valid email') });

/** Always moves on so it doesn't reveal who has an account */
export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof emailSchema>>({ resolver: zodResolver(emailSchema), defaultValues: { email: '' } });

  const onSubmit = async ({ email }: { email: string }) => {
    try {
      await requestPasswordReset(email);
      // Neon emails a code, entered on the reset page; local mode shows the "check your email" step
      void navigate(usesNeonAuth ? '/reset-password' : '/forgot-password/sent', { state: { email: email.trim() } });
    } catch (e) {
      setError('root', { message: errorMessage(e) });
    }
  };

  return (
    <AuthLayout title="Reset password" subtitle={`We'll email you a ${usesNeonAuth ? 'code' : 'link'} to set a new one.`}>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {errors.root?.message ? <FormError>{errors.root.message}</FormError> : null}
        <Field label="Email" htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" autoFocus invalid={!!errors.email} {...register('email')} />
        </Field>
        <Button type="submit" variant="primary" className="w-full" loading={isSubmitting}>
          {usesNeonAuth ? 'Send reset code' : 'Send reset link'}
        </Button>
      </form>
      <BackToSignIn />
    </AuthLayout>
  );
}

// ---------- /forgot-password/sent (local mode) ----------

export function ForgotPasswordSentPage() {
  const location = useLocation();
  const email = (location.state as { email?: string } | null)?.email;
  return (
    <AuthLayout
      icon={{ node: <MailIcon size={20} />, tone: 'brand' }}
      title="Check your email"
      subtitle={
        <>
          We sent a reset link to {email ? <strong className="font-semibold text-ink">{email}</strong> : 'your email'}.
        </>
      }
    >
      {/* Local mode has no email to open, so this button stands in for the link in it */}
      <ButtonLink to="/reset-password" state={{ email }} variant="primary" className="w-full">
        Open reset link (from email)
      </ButtonLink>
      <BackToSignIn />
    </AuthLayout>
  );
}

// ---------- /reset-password ----------

const passwordRule = z.string().min(8, 'Use at least 8 characters.');
const neonResetSchema = z.object({
  email: z.string().trim().min(1, 'Enter your email').email('Enter a valid email'),
  code: z.string().trim().min(4, 'Enter the code from the email.'),
  password: passwordRule,
});
type ResetValues = z.infer<typeof neonResetSchema>;
const localResetSchema = neonResetSchema.pick({ password: true });

/** Neon: emailed code + new password. Local mode: just a new password (nothing is stored). */
export function ResetPasswordPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [shown, setShown] = useState(false);
  const [resending, setResending] = useState(false);
  const knownEmail = (location.state as { email?: string } | null)?.email ?? '';
  const {
    register,
    handleSubmit,
    setError,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<ResetValues>({
    resolver: zodResolver(usesNeonAuth ? neonResetSchema : (localResetSchema as unknown as typeof neonResetSchema)),
    mode: 'onChange',
    defaultValues: { email: knownEmail, code: '', password: '' },
  });

  const onSubmit = async ({ email, code, password }: ResetValues) => {
    try {
      await resetPassword(email, code, password);
      await signOut(); // sign in again with the new password
      void navigate('/login?updated=1', { replace: true });
    } catch (e) {
      setError('root', { message: errorMessage(e, "Couldn't reset your password. The code may be wrong or expired.") });
    }
  };

  const resend = async () => {
    const email = getValues('email').trim();
    if (!email) {
      setError('email', { message: 'Enter your email' });
      return;
    }
    setResending(true);
    await requestPasswordReset(email);
    setResending(false);
    showToast({ message: `If ${email} has an account, a new code is on its way`, tone: 'success' });
  };

  return (
    <AuthLayout
      title="New password"
      subtitle={usesNeonAuth ? (knownEmail ? `We sent a code to ${knownEmail}.` : 'Enter the code we emailed you.') : knownEmail ? `For ${knownEmail}` : undefined}
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {errors.root?.message ? <FormError>{errors.root.message}</FormError> : null}
        {usesNeonAuth ? (
          <>
            {knownEmail ? null : (
              <Field label="Email" htmlFor="email" error={errors.email?.message}>
                <Input id="email" type="email" autoComplete="email" invalid={!!errors.email} {...register('email')} />
              </Field>
            )}
            <Field label="Reset code" htmlFor="code" error={errors.code?.message}>
              <Input
                id="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                invalid={!!errors.code}
                className="text-center text-lg tracking-[0.4em] tabular-nums"
                {...register('code')}
              />
            </Field>
          </>
        ) : null}
        <Field label="New password" htmlFor="password" error={errors.password?.message} hint="At least 8 characters.">
          <PasswordInput
            id="password"
            autoComplete="new-password"
            autoFocus={!usesNeonAuth}
            invalid={!!errors.password}
            shown={shown}
            onToggle={() => setShown((s) => !s)}
            {...register('password')}
          />
        </Field>
        <Button type="submit" variant="primary" className="w-full" loading={isSubmitting}>
          Save password
        </Button>
        {usesNeonAuth ? (
          <p className="text-center text-sm text-slate-500">
            No email?{' '}
            <button type="button" className="font-semibold text-brand-600 hover:underline disabled:opacity-50" disabled={resending} onClick={() => void resend()}>
              Send a new code
            </button>
          </p>
        ) : null}
      </form>
      <BackToSignIn />
    </AuthLayout>
  );
}
