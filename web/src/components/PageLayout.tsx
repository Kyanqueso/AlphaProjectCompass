import type { ReactNode } from 'react';

import { cn } from '@/lib/cn';

/** The content area under a <HeroBand>: pulled up so its first card overlaps the blue band. */
export function PageBody({ children }: { children: ReactNode }) {
  return <div className="relative mx-auto -mt-14 max-w-screen-2xl space-y-3 px-4 pb-10 lg:-mt-16 lg:px-8">{children}</div>;
}

/** The white rounded card that holds a page's tabs, toolbar and table. */
export function PageCard({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cn('overflow-hidden rounded-2xl bg-white shadow-card', className)}>{children}</section>;
}

/** Bottom bar of a table card: "Showing 1–9 of 22 …" on the left, pagination on the right. */
export function CardFooter({ summary, children }: { summary: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 px-5 py-4">
      <p className="text-sm text-slate-500" aria-live="polite">
        {summary}
      </p>
      {children}
    </div>
  );
}
