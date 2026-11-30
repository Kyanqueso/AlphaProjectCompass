import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import type { ReactNode } from 'react';

import { cn } from '@/lib/cn';

/** Empty / no results block */
export function EmptyState({
  icon,
  title,
  children,
  action,
  compact = false,
}: {
  icon?: IconDefinition;
  title: ReactNode;
  children?: ReactNode;
  /** One or more buttons */
  action?: ReactNode;
  /** Smaller version for cards (dashboard, details sections) */
  compact?: boolean;
}) {
  return (
    <div className={cn('flex flex-col items-center text-center', compact ? 'px-4 py-6' : 'px-6 py-14')}>
      {icon ? (
        <span className={cn('flex items-center justify-center rounded-xl bg-brand-50 text-brand-600', compact ? 'size-10' : 'size-12 text-lg')}>
          <FontAwesomeIcon icon={icon} aria-hidden />
        </span>
      ) : null}
      <p className={cn('font-display font-bold text-ink', icon && 'mt-4', compact ? 'text-sm' : 'text-lg')}>{title}</p>
      {children ? <div className="mt-1.5 max-w-sm text-sm text-slate-500">{children}</div> : null}
      {action ? <div className="mt-5 flex w-full flex-wrap justify-center gap-2.5">{action}</div> : null}
    </div>
  );
}
