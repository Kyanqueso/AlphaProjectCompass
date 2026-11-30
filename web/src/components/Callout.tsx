import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { faCircleExclamation, faCircleInfo, faLock } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import type { ReactNode } from 'react';

import { cn } from '@/lib/cn';

/** Tinted notice box: warning, danger or info */
const TONES = {
  warning: { box: 'bg-accent-50 text-accent-700', icon: faLock },
  danger: { box: 'bg-red-50 text-red-700', icon: faCircleExclamation },
  info: { box: 'bg-brand-50 text-brand-800', icon: faCircleInfo },
} satisfies Record<string, { box: string; icon: IconDefinition }>;

export function Callout({
  tone,
  icon,
  children,
  className,
}: {
  tone: keyof typeof TONES;
  icon?: IconDefinition;
  children: ReactNode;
  className?: string;
}) {
  const t = TONES[tone];
  return (
    <div role={tone === 'danger' ? 'alert' : 'note'} className={cn('flex items-start gap-2.5 rounded-xl px-3.5 py-3 text-[13px] leading-relaxed', t.box, className)}>
      <FontAwesomeIcon icon={icon ?? t.icon} className="mt-0.5 shrink-0" aria-hidden />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
