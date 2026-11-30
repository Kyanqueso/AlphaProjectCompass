import { faCheck, faXmark } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import type { ReactNode } from 'react';

import { cn } from '@/lib/cn';

/** Vertical steps: done, current, error or upcoming */
export type StepState = 'done' | 'current' | 'error' | 'upcoming';

export interface Step {
  label: ReactNode;
  note?: ReactNode;
  state: StepState;
}

const NOTE: Record<StepState, string> = {
  done: 'text-slate-400',
  current: 'text-accent-700',
  error: 'text-red-600',
  upcoming: 'text-slate-400',
};

export function Stepper({ steps, label }: { steps: Step[]; label: string }) {
  return (
    <ol aria-label={label}>
      {steps.map((step, i) => (
        <li key={i} className="relative flex gap-3 pb-5 last:pb-0">
          {i < steps.length - 1 ? (
            <span
              className={cn('absolute top-8 bottom-0 left-[15px] w-0.5', step.state === 'done' ? 'bg-brand-600' : 'bg-slate-200')}
              aria-hidden
            />
          ) : null}
          <span
            className={cn(
              'relative flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold',
              step.state === 'done' && 'bg-brand-600 text-white',
              step.state === 'error' && 'bg-red-600 text-white',
              step.state === 'current' && 'border-2 border-accent-500 bg-white text-accent-700',
              step.state === 'upcoming' && 'border-2 border-slate-200 bg-white text-slate-400',
            )}
            aria-hidden
          >
            {step.state === 'done' ? <FontAwesomeIcon icon={faCheck} /> : step.state === 'error' ? <FontAwesomeIcon icon={faXmark} /> : i + 1}
          </span>
          <div className="min-w-0 pt-1">
            <p className={cn('text-sm font-semibold', step.state === 'upcoming' ? 'text-slate-400' : 'text-ink')}>
              {step.label}
              <span className="sr-only">
                {{ done: ' (done)', current: ' (in progress)', error: ' (problem)', upcoming: ' (not yet)' }[step.state]}
              </span>
            </p>
            {step.note ? <p className={cn('mt-0.5 text-xs', NOTE[step.state])}>{step.note}</p> : null}
          </div>
        </li>
      ))}
    </ol>
  );
}
