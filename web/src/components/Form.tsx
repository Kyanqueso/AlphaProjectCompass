import { faLock } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  forwardRef,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';

import type { Option } from '@/lib/enums';
import { cn } from '@/lib/cn';

const CONTROL =
  'block w-full rounded-xl border bg-white px-3.5 text-sm text-ink placeholder:text-slate-400 ' +
  'focus:border-brand-500 focus:ring-2 focus:ring-brand-100 focus:outline-none ' +
  // Disabled = clearly not typeable: darker fill, muted text, not-allowed cursor
  'disabled:cursor-not-allowed disabled:border-field-disabled-border disabled:bg-field-disabled disabled:text-field-disabled-ink ' +
  'disabled:placeholder:text-field-disabled-ink disabled:opacity-100';

export function controlClass(invalid: boolean | undefined, className?: string) {
  return cn(CONTROL, invalid ? 'border-rose-400' : 'border-slate-200', className);
}

/** Label + control + hint / inline error. `htmlFor` must match the control's id. */
export function Field({
  label,
  htmlFor,
  error,
  hint,
  required,
  locked,
  aside,
  optional,
  children,
  className,
}: {
  label: ReactNode;
  htmlFor: string;
  error?: string | undefined;
  hint?: ReactNode;
  required?: boolean;
  /** Shows a lock icon next to the label (e.g. Status to client before OK for billing) */
  locked?: boolean;
  /** Right side of the label row, e.g. "Forgot password?" */
  aside?: ReactNode;
  /** Adds a small "(optional)" line under the label */
  optional?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label htmlFor={htmlFor} className="flex items-center gap-1.5 text-[13px] font-semibold text-ink">
          {label} {optional ? <p className="text-xs text-slate-400">(optional)</p> : null}
          {required ? <span className="text-rose-600" aria-hidden>*</span> : null}
          {locked ? <FontAwesomeIcon icon={faLock} className="text-xs text-slate-400" aria-label="Locked" /> : null}
        </label>
        {aside}
      </div>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} className="mt-1.5 text-[13px] text-rose-700" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${htmlFor}-hint`} className="mt-1.5 text-[13px] text-slate-500">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean };

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input({ invalid, className, ...rest }, ref) {
  return <input ref={ref} aria-invalid={invalid || undefined} className={controlClass(invalid, cn('h-11', className))} {...rest} />;
});

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean };

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea({ invalid, className, ...rest }, ref) {
  return <textarea ref={ref} aria-invalid={invalid || undefined} className={controlClass(invalid, cn('py-2', className))} rows={3} {...rest} />;
});

type SelectProps<V extends string> = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'children'> & {
  invalid?: boolean;
  /** From enums.ts */
  options?: readonly Option<V>[];
  /** Label of the empty choice (value ""). Omit to have no empty choice. */
  placeholder?: string;
  /** Values to show but not allow, e.g. "Completed" without a completion date */
  disabledValues?: readonly string[];
  children?: ReactNode;
};

function SelectInner<V extends string>(
  { invalid, className, options, placeholder, disabledValues = [], children, ...rest }: SelectProps<V>,
  ref: React.ForwardedRef<HTMLSelectElement>,
) {
  return (
    <select ref={ref} aria-invalid={invalid || undefined} className={controlClass(invalid, cn('h-11 pr-8', className))} {...rest}>
      {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
      {options?.map((o) => (
        <option key={o.value} value={o.value} disabled={disabledValues.includes(o.value)}>
          {o.label}
        </option>
      ))}
      {children}
    </select>
  );
}

export const Select = forwardRef(SelectInner) as <V extends string>(
  props: SelectProps<V> & { ref?: React.Ref<HTMLSelectElement> },
) => ReturnType<typeof SelectInner>;

/** An on/off switch (role="switch"). */
export function Switch({
  checked,
  onChange,
  label,
  description,
  disabled,
  id,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
  id: string;
}) {
  return (
    <div className={cn('flex items-start justify-between gap-4', disabled && 'opacity-50')}>
      <div className="min-w-0">
        <label htmlFor={id} className="text-sm font-medium text-slate-800">
          {label}
        </label>
        {description ? <p className="text-sm text-slate-500">{description}</p> : null}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:cursor-not-allowed',
          checked ? 'bg-brand-600' : 'bg-slate-300',
        )}
      >
        <span className={cn('inline-block size-5 rounded-full bg-white shadow transition-transform', checked ? 'translate-x-5.5' : 'translate-x-0.5')} />
      </button>
    </div>
  );
}

/** Password input with a Show / Hide toggle. */
export const PasswordInput = forwardRef<HTMLInputElement, Omit<InputProps, 'type'> & { shown: boolean; onToggle: () => void }>(
  function PasswordInput({ shown, onToggle, invalid, className, ...rest }, ref) {
    return (
      <div className="relative">
        <input
          ref={ref}
          type={shown ? 'text' : 'password'}
          aria-invalid={invalid || undefined}
          className={controlClass(invalid, cn('h-11 pr-16', className))}
          {...rest}
        />
        <button
          type="button"
          onClick={onToggle}
          className="absolute inset-y-1 right-1 rounded-lg px-3 text-xs font-semibold text-brand-600 hover:underline"
          aria-pressed={shown}
        >
          {shown ? 'Hide' : 'Show'}
        </button>
      </div>
    );
  },
);
