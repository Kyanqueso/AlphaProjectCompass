import { faCircleCheck, faCircleExclamation, faXmark } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useSyncExternalStore } from 'react';

import { cn } from '@/lib/cn';
import { dismissToast, getToasts, subscribeToasts } from '@/lib/toast';

/** Renders the toast store, bottom center. Announced to screen readers. */
export function Toaster() {
  const toasts = useSyncExternalStore(subscribeToasts, getToasts);

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-6 z-[70] flex flex-col items-center gap-2 px-4"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          role={t.tone === 'error' ? 'alert' : 'status'}
          className="pointer-events-auto flex w-full max-w-md animate-sheet-up items-center gap-3 rounded-xl bg-slate-900 py-2.5 pr-2 pl-4 text-sm text-white shadow-lg"
        >
          {t.tone !== 'default' ? (
            <FontAwesomeIcon
              icon={t.tone === 'error' ? faCircleExclamation : faCircleCheck}
              className={cn(t.tone === 'error' ? 'text-rose-300' : 'text-emerald-300')}
              aria-hidden
            />
          ) : null}
          <span className="min-w-0 flex-1">{t.message}</span>
          {t.action ? (
            <button
              type="button"
              className="rounded-md px-2 py-1 font-semibold text-brand-200 hover:bg-white/10"
              onClick={() => {
                t.action?.onClick();
                dismissToast(t.id);
              }}
            >
              {t.action.label}
            </button>
          ) : null}
          <button
            type="button"
            aria-label="Dismiss"
            className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
            onClick={() => dismissToast(t.id)}
          >
            <FontAwesomeIcon icon={faXmark} aria-hidden />
          </button>
        </div>
      ))}
    </div>
  );
}
