import type { ReactNode } from 'react';

import { cn } from '@/lib/cn';

/** Read-only label / value pairs */
export function InfoGrid({ children, className }: { children: ReactNode; className?: string }) {
  return <dl className={cn('divide-y divide-slate-100 lg:grid lg:grid-cols-2 lg:gap-x-8 lg:gap-y-4 lg:divide-y-0', className)}>{children}</dl>;
}

export function InfoItem({ label, children, wide = false }: { label: ReactNode; children: ReactNode; wide?: boolean }) {
  return (
    <div className={cn('flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0 lg:block lg:py-0', wide && 'lg:col-span-2')}>
      <dt className="shrink-0 text-sm text-slate-500 lg:text-xs lg:text-slate-400">{label}</dt>
      <dd className="min-w-0 text-right text-sm font-semibold text-ink lg:mt-1 lg:text-left">{children}</dd>
    </div>
  );
}
