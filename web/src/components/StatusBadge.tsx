import { optionOf, type Option, type Tone } from '@/lib/enums';
import { cn } from '@/lib/cn';

const TONES: Record<Tone, string> = {
  neutral: 'bg-slate-100 text-slate-600',
  info: 'bg-brand-50 text-brand-700',
  success: 'bg-emerald-50 text-emerald-700',
  warning: 'bg-accent-50 text-accent-700',
  danger: 'bg-rose-50 text-rose-700',
  solid: 'bg-brand-600 text-white',
  outline: 'border border-brand-200 bg-white text-brand-600',
  muted: 'border border-slate-200 bg-white text-slate-500',
};

/** A small rounded label. Color is never the only signal: the text is always there. */
export function Badge({ tone = 'neutral', children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold whitespace-nowrap', TONES[tone], className)}>
      {children}
    </span>
  );
}

/** Badge for an enums.ts value; shows `empty` when there is none */
export function StatusBadge<V extends string>({
  options,
  value,
  className,
  empty,
}: {
  options: readonly Option<V>[];
  value: V | null | undefined;
  className?: string;
  /** Shown instead of the dash when there's no value, e.g. "Not submitted" */
  empty?: string;
}) {
  const option = optionOf(options, value);
  if (!option) {
    return empty ? <Badge className={className}>{empty}</Badge> : <span className="text-sm text-slate-400">—</span>;
  }
  return (
    <Badge tone={option.tone} className={className}>
      {option.label}
    </Badge>
  );
}

/** The outlined category chip from the projects table */
export function Chip({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium whitespace-nowrap text-slate-600', className)}>
      {children}
    </span>
  );
}
