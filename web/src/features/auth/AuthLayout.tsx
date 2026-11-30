import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { CheckCircleIcon } from '@/components/icons';
import { Logo } from '@/components/Logo';
import { cn } from '@/lib/cn';

/** Layout for the sign-in, password and invite pages */
export function AuthLayout({
  title,
  subtitle,
  icon,
  notice,
  children,
  below,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Optional tile above the title (mail, timer) */
  icon?: { node: ReactNode; tone: 'brand' | 'accent' };
  /** Optional banner at the top of the card (e.g. "Password updated") */
  notice?: ReactNode;
  children: ReactNode;
  /** Optional small print under the © line */
  below?: ReactNode;
}) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-canvas px-4 py-10">
      <Logo className="mb-5" />
      <div className="w-full max-w-[380px] rounded-2xl bg-white p-6 shadow-auth">
        {notice}
        {icon ? (
          <span
            className={cn(
              'mx-auto mb-3 flex size-11 items-center justify-center rounded-xl',
              icon.tone === 'brand' ? 'bg-brand-50 text-brand-600' : 'bg-accent-50 text-accent-500',
            )}
          >
            {icon.node}
          </span>
        ) : null}
        <h1 className="text-center font-display text-2xl font-bold text-ink">{title}</h1>
        {subtitle ? <p className="mt-1.5 text-center text-sm text-slate-500">{subtitle}</p> : null}
        <div className="mt-6">{children}</div>
      </div>
      <p className="mt-6 text-xs text-slate-400">© {new Date().getFullYear()} Project Tracker</p>
      {below}
    </main>
  );
}

export function FormError({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2.5 text-sm text-rose-800">
      {children}
    </p>
  );
}

/** Blue banner at the top of the card, with a check icon */
export function Notice({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="mb-5 flex items-start gap-2 rounded-xl bg-brand-50 px-3 py-2.5 text-[13px] font-medium text-brand-800">
      <CheckCircleIcon size={16} className="mt-px shrink-0 text-brand-600" />
      {children}
    </p>
  );
}

export function BackToSignIn() {
  return (
    <p className="mt-4 text-center">
      <Link to="/login" className="text-[13px] font-semibold text-ink hover:underline">
        Back to sign in
      </Link>
    </p>
  );
}
