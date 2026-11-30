import { useQuery } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';

import type { FullPageErrorKind } from '@/api/errors';
import { userKeys, usersApi } from '@/api/users';
import { Button, ButtonLink, buttonClasses } from '@/components/Button';
import { HorseIllustration } from '@/components/HorseIllustration';
import { useSessionStatus } from '@/features/auth/session';
import { cn } from '@/lib/cn';
import { labelOf, ROLE } from '@/lib/enums';

/** Standalone 404, 403 and busy pages with two buttons */
const CODE: Record<FullPageErrorKind, string> = { notFound: '404', forbidden: '403', busy: '503' };

export function ErrorPage({ kind }: { kind: FullPageErrorKind }) {
  const status = useSessionStatus();
  // Not useMe(): that one throws to the error boundary, and this *is* the error boundary
  const me = useQuery({
    queryKey: userKeys.me(),
    queryFn: usersApi.me,
    enabled: status === 'signedIn',
    throwOnError: false,
    retry: false,
  }).data;
  const adminEmails = useQuery({
    queryKey: userKeys.list({ size: 200 }),
    queryFn: () => usersApi.list({ size: 200 }),
    enabled: me !== undefined,
    throwOnError: false,
    retry: false,
    select: (page) => page.content.filter((u) => u.role === 'admin').map((u) => u.email),
  }).data;

  const mailAdmins = (subject: string, body: string) =>
    `mailto:${(adminEmails ?? []).join(',')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  // Blue glow on the main button
  const primary = 'shadow-brand';

  const content: { title: string; sentence: ReactNode; actions: ReactNode; small?: ReactNode } = {
    notFound: {
      title: 'Page not found',
      sentence: "The page you're looking for doesn't exist or may have been moved. Check the address, or return to the dashboard to continue.",
      actions: (
        <>
          <ButtonLink to="/" variant="primary" className={primary}>Back to dashboard</ButtonLink>
          <ButtonLink to="/projects">View projects</ButtonLink>
        </>
      ),
    },
    forbidden: {
      title: "You don't have access to this page",
      sentence: me
        ? `Your account has ${labelOf(ROLE, me.role)} permissions, which don't include this page. If you need access, ask an admin.`
        : "Your account's permissions don't include this page. If you need access, ask an admin.",
      actions: (
        <>
          <ButtonLink to="/" variant="primary" className={primary}>Back to dashboard</ButtonLink>
          <a
            className={buttonClasses('secondary')}
            href={mailAdmins('Access request for Project Tracker', `Could I get access to ${window.location.href}?`)}
          >
            Request access
          </a>
        </>
      ),
      small: me ? `Signed in as ${me.email} (${labelOf(ROLE, me.role)})` : undefined,
    },
    busy: {
      title: "We're a little busy right now",
      sentence: "Project Tracker couldn't load this page. Your work is safe and nothing was lost. Please try again in a moment.",
      actions: (
        <>
          {/* A full reload is the simplest reliable retry: every query on the page starts fresh */}
          <Button variant="primary" className={primary} onClick={() => window.location.reload()}>Try again</Button>
          <ButtonLink to="/">Back to dashboard</ButtonLink>
        </>
      ),
      small: 'If this keeps happening, let your workspace administrator know.',
    },
  }[kind];

  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-4 py-12">
      <div className="grid w-full max-w-4xl items-center gap-8 lg:grid-cols-[320px_1fr] lg:gap-14">
        <Illustration code={CODE[kind]} />
        <div className="text-center lg:text-left">
          <p className="font-display text-7xl leading-none font-bold tracking-tight text-brand-600 lg:text-8xl">{CODE[kind]}</p>
          <h1 className="mt-4 font-display text-2xl font-bold text-ink lg:text-3xl">{content.title}</h1>
          <p className="mx-auto mt-3 max-w-md text-[15px] text-slate-600 lg:mx-0">{content.sentence}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3 lg:justify-start">{content.actions}</div>
          {content.small ? <p className="mt-5 text-xs text-slate-500">{content.small}</p> : null}
        </div>
      </div>
    </main>
  );
}

/** /illustrations/error-<code>.png, or the placeholder until that file is added */
function Illustration({ code }: { code: string }) {
  const [missing, setMissing] = useState(false);
  return (
    <div className="mx-auto w-56 lg:w-80">
      {missing ? (
        <HorseIllustration className={cn('w-full', code === '503' && '[&_circle:first-child]:fill-accent-50')} />
      ) : (
        <img src={`/illustrations/error-${code}.png`} alt="" className="w-full" onError={() => setMissing(true)} />
      )}
    </div>
  );
}
