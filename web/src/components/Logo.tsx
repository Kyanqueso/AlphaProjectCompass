import { cn } from '@/lib/cn';

/** Logo mark and wordmark */
export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <rect width="32" height="32" rx="8" className="fill-brand-600" />
      <rect x="8" y="9" width="13" height="3.6" rx="1.8" fill="white" />
      <rect x="8" y="15" width="8" height="3.6" rx="1.8" fill="white" />
      <circle cx="21.5" cy="21.5" r="3.8" className="fill-accent-500" />
    </svg>
  );
}

export function Logo({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <span className={cn('inline-flex min-w-0 items-center gap-2.5', className)}>
      <LogoMark size={size} />
      {/* smaller on phones, and cut off with … rather than push the page sideways */}
      <span className="truncate font-display text-base font-bold tracking-tight text-ink sm:text-lg">AlphaProjectCompass</span>
    </span>
  );
}
