import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Navigate, useNavigate, useSearchParams } from 'react-router';
import { z } from 'zod';

import { errorMessage } from '@/api/errors';
import { Button } from '@/components/Button';
import { Field, Input, PasswordInput } from '@/components/Form';
import { FullPageSpinner } from '@/components/Misc';
import { acceptInvitation, EmailNotVerifiedError, InvalidCredentialsError, signIn, signUp, usesNeonAuth } from '@/lib/auth';
import { queryClient } from '@/lib/queryClient';

import { AuthLayout, FormError } from './AuthLayout';
import { useSessionStatus } from './session';
import { VerifyCodeForm } from './VerifyEmail';

const signUpSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name'),
  email: z.string().trim().min(1, 'Enter your email').email('Enter a valid email'),
  password: z.string().min(8, 'Use at least 8 characters.'),
});
const signInSchema = signUpSchema.pick({ email: true }).extend({ password: z.string().min(1, 'Enter your password') });
type Values = z.infer<typeof signUpSchema>;

type Step = { kind: 'signUp' } | { kind: 'signIn' } | { kind: 'verify'; email: string };

/** /auth/accept-invitation?invitationId=…: the link in Neon's invite email. Create an account (or sign in), then join. */
export function AcceptInvitationPage() {
  const [params] = useSearchParams();
  const invitationId = params.get('invitationId') ?? '';
  const status = useSessionStatus();
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>({ kind: 'signUp' });
  const [shown, setShown] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Signed in: join the Neon workspace, then the app (GET /users/me creates the profile from the invite)
  useEffect(() => {
    if (status !== 'signedIn') return;
    void acceptInvitation(invitationId).then(() => {
      queryClient.clear();
      void navigate('/', { replace: true });
    });
  }, [status, invitationId, navigate]);

  const signingUp = step.kind === 'signUp';
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(signingUp ? signUpSchema : (signInSchema as unknown as typeof signUpSchema)),
    defaultValues: { name: '', email: '', password: '' },
  });

  if (!usesNeonAuth) return <Navigate to="/login" replace />;
  if (status !== 'signedOut') return <FullPageSpinner />;

  const onSubmit = async ({ name, email, password }: Values) => {
    try {
      if (signingUp) {
        const signedIn = await signUp(name, email, password);
        if (!signedIn) setStep({ kind: 'verify', email: email.trim() });
      } else {
        await signIn(email, password);
      }
    } catch (e) {
      if (e instanceof EmailNotVerifiedError) {
        setStep({ kind: 'verify', email: email.trim() });
        return;
      }
      setError('root', { message: e instanceof InvalidCredentialsError ? e.message : errorMessage(e) });
    }
  };

  const switchTo = (kind: 'signUp' | 'signIn') => {
    reset({ name: '', email: '', password: '' });
    setNotice(null);
    setStep({ kind });
  };

  if (step.kind === 'verify') {
    return (
      <AuthLayout
        title="Verify your email"
        subtitle={
          <>
            We sent a code to <strong className="font-semibold text-ink">{step.email}</strong>.
          </>
        }
      >
        <VerifyCodeForm
          email={step.email}
          onVerified={(signedIn) => {
            // Signed in → the effect above joins and opens the app; otherwise sign in once
            if (!signedIn) {
              switchTo('signIn');
              setNotice('Email verified. Sign in to join.');
            }
          }}
        />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title={signingUp ? "You're invited" : 'Sign in to join'}
      subtitle={signingUp ? 'Create your account to join Alpha Project Compass. Use the email the invite was sent to.' : undefined}
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {notice ? <p className="rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-800">{notice}</p> : null}
        {errors.root?.message ? <FormError>{errors.root.message}</FormError> : null}
        {signingUp ? (
          <Field label="Full name" htmlFor="name" error={errors.name?.message}>
            <Input id="name" autoComplete="name" autoFocus invalid={!!errors.name} {...register('name')} />
          </Field>
        ) : null}
        <Field label="Email" htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" autoFocus={!signingUp} invalid={!!errors.email} {...register('email')} />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password?.message} hint={signingUp ? 'At least 8 characters.' : undefined}>
          <PasswordInput
            id="password"
            autoComplete={signingUp ? 'new-password' : 'current-password'}
            invalid={!!errors.password}
            shown={shown}
            onToggle={() => setShown((s) => !s)}
            {...register('password')}
          />
        </Field>
        <Button type="submit" variant="primary" className="w-full" loading={isSubmitting}>
          {signingUp ? 'Create account' : 'Sign in'}
        </Button>
      </form>
      <p className="mt-5 text-center text-sm text-slate-500">
        {signingUp ? 'Already have an account? ' : 'New here? '}
        <button type="button" className="font-semibold text-brand-600 hover:underline" onClick={() => switchTo(signingUp ? 'signIn' : 'signUp')}>
          {signingUp ? 'Sign in' : 'Create an account'}
        </button>
      </p>
    </AuthLayout>
  );
}
