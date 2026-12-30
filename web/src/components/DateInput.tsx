import { faCalendar } from '@fortawesome/free-regular-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useEffect, useRef, useState } from 'react';

import { cn } from '@/lib/cn';
import { formatDate, ISO_DATE, parseDisplayDate } from '@/lib/dates';

import { controlClass } from './Form';

/** Date field in DD MMM YYYY; value is YYYY-MM-DD. Mouse: type or use the button. Touch: tap anywhere for the calendar. */
export function DateInput({
  id,
  value,
  onChange,
  onBlur,
  invalid,
  disabled,
  placeholder = 'DD MMM YYYY',
  describedBy,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  invalid?: boolean;
  disabled?: boolean;
  placeholder?: string;
  describedBy?: string;
}) {
  const [text, setText] = useState(() => toText(value));
  const picker = useRef<HTMLInputElement>(null);

  // Follow outside changes (form reset, "completion date sets Completed", picker)
  useEffect(() => {
    setText((current) => (parseDisplayDate(current) === value ? current : toText(value)));
  }, [value]);

  const commit = () => {
    const t = text.trim();
    if (t === '') {
      if (value !== '') onChange('');
      return;
    }
    const iso = parseDisplayDate(t);
    if (iso) {
      setText(formatDate(iso));
      if (iso !== value) onChange(iso);
    } else if (t !== value) {
      onChange(t); // not a date: validation shows the error
    }
  };

  return (
    <div className="relative">
      <input
        id={id}
        type="text"
        autoComplete="off"
        value={text}
        placeholder={placeholder}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          commit();
          onBlur?.();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault(); // don't submit the form half-typed
            commit();
          }
        }}
        className={cn(controlClass(invalid), 'h-11 pr-11')}
      />
      <button
        type="button"
        disabled={disabled}
        aria-label="Pick a date"
        onClick={() => picker.current?.showPicker?.()}
        className="absolute inset-y-1 right-1 flex w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-50"
      >
        <FontAwesomeIcon icon={faCalendar} aria-hidden />
      </button>
      {/* The browser's calendar. On touch it covers the field, because iOS only opens it from a real tap */}
      <input
        ref={picker}
        type="date"
        tabIndex={-1}
        aria-label="Pick a date"
        disabled={disabled}
        value={ISO_DATE.test(value) ? value : ''}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        className={cn(
          'pointer-events-none absolute right-2 bottom-0 size-px opacity-0',
          'pointer-coarse:pointer-events-auto pointer-coarse:inset-0 pointer-coarse:size-full pointer-coarse:appearance-none pointer-coarse:text-base',
          // Chromium opens the calendar only from this icon, so it fills the field too
          '[&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:size-full',
        )}
      />
    </div>
  );
}

function toText(value: string): string {
  return ISO_DATE.test(value) ? formatDate(value) : value;
}
