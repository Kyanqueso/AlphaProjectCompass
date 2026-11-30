import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { z } from 'zod';

import { errorMessage } from '@/api/errors';
import { Button } from '@/components/Button';
import { Field, Input, PasswordInput } from '@/components/Form';
import { EmailNotVerifiedError, InvalidCredentialsError, LOCAL_PASSWORD, signIn, usesNeonAuth } from '@/lib/auth';

import { AuthLayout, FormError, Notice } from './AuthLayout';

const schema = z.object({
  email: z.string().trim().min(1, 'Enter your email').email('Enter a valid email'),
  password: z.string().min(1, 'Enter your password'),
});
type Values = z.infer<typeof schema>;

/** Success is handled by <PublicOnly>: once signed in it goes to ?redirect= or the dashboard. */
export function LoginPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    resetField,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } });

  const onSubmit = async ({ email, password }: Values) => {
    try {
      await signIn(email, password);
    } catch (e) {
      // Unverified email: a code was just sent, so go enter it
      if (e instanceof EmailNotVerifiedError) {
        void navigate('/verify-email', { state: { email: email.trim(), redirect: params.get('redirect') ?? undefined } });
        return;
      }
      // Keep the email, clear the password
      resetField('password');
      setError('root', { message: e instanceof InvalidCredentialsError ? e.message : errorMessage(e) });
    }
  };

  return (
    <AuthLayout
      title="Sign in"
      notice={
        params.get('updated') === '1' ? (
          <Notice>Password updated. Sign in with your new password.</Notice>
        ) : params.get('verified') === '1' ? (
          <Notice>Email verified. Sign in to continue.</Notice>
        ) : undefined
      }
      below={
        !usesNeonAuth ? (
          <p className="mt-2 max-w-[380px] text-center text-xs text-slate-400">
            Local mode: any active user's email, password “{LOCAL_PASSWORD}”.
          </p>
        ) : undefined
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {errors.root?.message ? <FormError>{errors.root.message}</FormError> : null}

        <Field label="Email" htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" autoFocus invalid={!!errors.email} {...register('email')} />
        </Field>

        <Field
          label="Password"
          htmlFor="password"
          error={errors.password?.message}
          aside={
            <Link to="/forgot-password" className="text-xs font-semibold text-brand-600 hover:underline">
              Forgot password?
            </Link>
          }
        >
          <PasswordInput
            id="password"
            autoComplete="current-password"
            invalid={!!errors.password}
            shown={showPassword}
            onToggle={() => setShowPassword((s) => !s)}
            {...register('password')}
          />
        </Field>

        <Button type="submit" variant="primary" className="w-full" loading={isSubmitting}>
          Sign in
        </Button>
      </form>
    </AuthLayout>
  );
}
