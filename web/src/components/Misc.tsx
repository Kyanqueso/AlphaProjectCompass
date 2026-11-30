import { faChevronLeft, faChevronRight, faCircleNotch } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';

import { cn } from '@/lib/cn';

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-md bg-slate-200/80', className)} aria-hidden />;
}

export function FullPageSpinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex min-h-[50vh] items-center justify-center text-slate-500" role="status">
      <FontAwesomeIcon icon={faCircleNotch} spin className="mr-2" aria-hidden />
      {label}
    </div>
  );
}

const AVATAR_COLORS = ['bg-brand-100 text-brand-800', 'bg-emerald-100 text-emerald-800', 'bg-amber-100 text-amber-800', 'bg-sky-100 text-sky-800', 'bg-rose-100 text-rose-800'];

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '')).toUpperCase() || '?';
}

/** Initials in a circle; the color is stable per name (or brand blue for the signed-in user). */
export function Avatar({ name, size = 'md', tone }: { name: string; size?: 'sm' | 'md' | 'lg'; tone?: 'brand' }) {
  const color =
    tone === 'brand'
      ? 'bg-brand-600 text-white'
      : AVATAR_COLORS[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % AVATAR_COLORS.length];
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-semibold',
        color,
        size === 'sm' && 'size-7 text-xs',
        size === 'md' && 'size-9 text-sm',
        size === 'lg' && 'size-12 text-base',
      )}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

/** Square page buttons (current page in solid black) with previous / next. `page` is 1-based. */
export function Pagination({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (page: number) => void }) {
  if (totalPages <= 1) return null;
  const pages = [...new Set([1, page - 1, page, page + 1, totalPages])].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
  const square = 'flex size-9 items-center justify-center rounded-lg border text-sm font-semibold tabular-nums';

  return (
    <nav aria-label="Pagination" className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => onChange(page - 1)}
        disabled={page <= 1}
        aria-label="Previous page"
        className={cn(square, 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:text-slate-300')}
      >
        <FontAwesomeIcon icon={faChevronLeft} className="text-xs" aria-hidden />
      </button>
      {pages.map((p, i) => (
        <span key={p} className="flex items-center gap-1.5">
          {i > 0 && p - (pages[i - 1] ?? p) > 1 ? <span className="px-0.5 text-slate-400">…</span> : null}
          <button
            type="button"
            onClick={() => onChange(p)}
            aria-current={p === page ? 'page' : undefined}
            className={cn(square, p === page ? 'border-ink bg-ink text-white' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50')}
          >
            {p}
          </button>
        </span>
      ))}
      <button
        type="button"
        onClick={() => onChange(page + 1)}
        disabled={page >= totalPages}
        aria-label="Next page"
        className={cn(square, 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:text-slate-300')}
      >
        <FontAwesomeIcon icon={faChevronRight} className="text-xs" aria-hidden />
      </button>
    </nav>
  );
}

/** A white card with an optional header row. */
export function Card({
  title,
  action,
  children,
  className,
  bodyClassName,
}: {
  title?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    // min-w-0: inside a grid, let the card shrink so long lines truncate instead of overflowing
    <section className={cn('min-w-0 rounded-xl border border-slate-200 bg-white', className)}>
      {title || action ? (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-slate-100 px-4 py-3 lg:px-5">
          {title ? <h2 className="text-sm font-semibold text-slate-900">{title}</h2> : <span />}
          {action}
        </div>
      ) : null}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}
