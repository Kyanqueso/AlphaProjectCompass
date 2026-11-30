import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faBoxArchive, faCircleNotch, faTrashCan } from '@fortawesome/free-solid-svg-icons';
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router';

import { cn } from '@/lib/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'soft' | 'accent' | 'dark' | 'danger' | 'ghost' | 'danger-ghost';
export type ButtonSize = 'sm' | 'md';

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-brand-600 text-white hover:bg-brand-700 disabled:bg-brand-300',
  secondary: 'border border-slate-200 bg-white text-ink hover:bg-slate-50 disabled:text-slate-400',
  soft: 'border border-brand-100 bg-brand-50 text-brand-600 hover:bg-brand-100 disabled:opacity-60',
  accent: 'bg-accent-500 text-ink hover:bg-accent-600 disabled:opacity-60',
  dark: 'bg-ink text-white hover:bg-black disabled:bg-slate-400',
  danger: 'bg-rose-600 text-white hover:bg-rose-700 disabled:bg-rose-300',
  ghost: 'text-slate-700 hover:bg-slate-100 disabled:text-slate-400',
  'danger-ghost': 'text-rose-700 hover:bg-rose-50 disabled:text-rose-300',
};

const SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 gap-1.5 rounded-lg px-3 text-sm',
  md: 'h-11 gap-2 rounded-xl px-4 text-sm',
};

export function buttonClasses(variant: ButtonVariant = 'secondary', size: ButtonSize = 'md', className?: string) {
  return cn(
    'inline-flex shrink-0 items-center justify-center font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed',
    VARIANTS[variant],
    SIZES[size],
    className,
  );
}

interface CommonProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconDefinition;
}

export interface ButtonProps extends CommonProps, ButtonHTMLAttributes<HTMLButtonElement> {
  /** Shows a spinner and disables the button */
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant, size, icon, loading = false, className, children, disabled, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={buttonClasses(variant, size, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? (
        <FontAwesomeIcon icon={faCircleNotch} spin aria-hidden />
      ) : icon ? (
        <FontAwesomeIcon icon={icon} aria-hidden />
      ) : null}
      {children}
    </button>
  );
});

export function ButtonLink({ variant, size, icon, className, children, ...rest }: CommonProps & LinkProps & { children?: ReactNode }) {
  return (
    <Link className={buttonClasses(variant, size, className)} {...rest}>
      {icon ? <FontAwesomeIcon icon={icon} aria-hidden /> : null}
      {children}
    </Link>
  );
}

/** Icon-only button; `label` is its accessible name and tooltip */
export const IconButton = forwardRef<
  HTMLButtonElement,
  { icon: IconDefinition; label: string; variant?: ButtonVariant; size?: ButtonSize } & ButtonHTMLAttributes<HTMLButtonElement>
>(function IconButton({ icon, label, variant = 'ghost', size = 'md', className, type = 'button', ...rest }, ref) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={cn(buttonClasses(variant, size), size === 'sm' ? 'w-8 px-0' : 'w-10 px-0', className)}
      {...rest}
    >
      <FontAwesomeIcon icon={icon} aria-hidden />
    </button>
  );
});

/** Square icon button for rows and cards: archive (undoable) or danger (permanent) */
export function SquareActionButton({ label, onClick, tone }: { label: string; onClick: () => void; tone: 'archive' | 'danger' }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        'flex size-9 shrink-0 items-center justify-center rounded-lg transition-colors',
        tone === 'danger'
          ? 'bg-red-600 text-white shadow-danger hover:bg-red-700'
          : 'border border-slate-200 bg-white text-slate-500 hover:border-amber-200 hover:bg-amber-50 hover:text-amber-700',
      )}
    >
      <FontAwesomeIcon icon={tone === 'danger' ? faTrashCan : faBoxArchive} className="text-sm" aria-hidden />
    </button>
  );
}
