import {
  FloatingFocusManager,
  FloatingNode,
  FloatingOverlay,
  FloatingPortal,
  useDismiss,
  useFloating,
  useFloatingNodeId,
  useInteractions,
  useRole,
} from '@floating-ui/react';
import { faChevronLeft, faXmark } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import type { ReactNode } from 'react';

import { cn } from '@/lib/cn';

/** Side panel on desktop, full page on mobile; the page underneath stays mounted */
export function Drawer({
  label,
  onClose,
  mobileTitle,
  mobileAction,
  header,
  children,
  footer,
}: {
  /** Accessible name of the panel */
  label: string;
  onClose: () => void;
  /** Text of the mobile top bar, e.g. "Project details" */
  mobileTitle: string;
  /** Right side of the mobile top bar, e.g. the archive button */
  mobileAction?: ReactNode;
  /** Chips and title (and an optional meta line) */
  header?: ReactNode;
  children: ReactNode;
  /** Sticky bottom bar */
  footer?: ReactNode;
}) {
  const nodeId = useFloatingNodeId();
  const { refs, context } = useFloating({
    nodeId,
    open: true,
    onOpenChange: (open) => {
      if (!open) onClose();
    },
  });
  const dismiss = useDismiss(context, { outsidePressEvent: 'mousedown' });
  const role = useRole(context, { role: 'dialog' });
  const { getFloatingProps } = useInteractions([dismiss, role]);

  return (
    <FloatingNode id={nodeId}>
      <FloatingPortal>
        <FloatingOverlay lockScroll className="z-40 animate-fade-in lg:bg-slate-900/30">
          <FloatingFocusManager context={context} initialFocus={-1}>
            <div
              ref={refs.setFloating}
              aria-label={label}
              className="fixed inset-0 flex animate-drawer-in flex-col bg-canvas lg:inset-y-0 lg:right-0 lg:left-auto lg:w-[min(720px,100vw)] lg:bg-white lg:shadow-2xl"
              {...getFloatingProps()}
            >
              {/* Mobile top bar */}
              <div className="flex h-14 shrink-0 items-center gap-1 border-b border-slate-100 bg-white px-2 lg:hidden">
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Back"
                  className="flex size-10 items-center justify-center rounded-xl text-ink hover:bg-slate-100"
                >
                  <FontAwesomeIcon icon={faChevronLeft} aria-hidden />
                </button>
                <span className="min-w-0 flex-1 truncate font-display text-base font-bold text-ink">{mobileTitle}</span>
                {mobileAction ? <div className="pr-2">{mobileAction}</div> : null}
              </div>

              {/* Desktop header */}
              <div className="hidden shrink-0 items-start gap-4 border-b border-slate-100 px-6 pt-6 pb-5 lg:flex">
                <div className="min-w-0 flex-1">{header}</div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-canvas text-slate-600 hover:bg-slate-200"
                >
                  <FontAwesomeIcon icon={faXmark} aria-hidden />
                </button>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto">
                <div className="space-y-3 p-3 lg:space-y-0 lg:px-6 lg:py-0">
                  {/* Mobile: the header is the first card */}
                  {header ? <div className="rounded-2xl bg-white p-4 shadow-sm lg:hidden">{header}</div> : null}
                  {children}
                </div>
              </div>

              {footer ? (
                <div className="shrink-0 border-t border-slate-100 bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:bg-soft lg:px-6">
                  {footer}
                </div>
              ) : null}
            </div>
          </FloatingFocusManager>
        </FloatingOverlay>
      </FloatingPortal>
    </FloatingNode>
  );
}

/** Chips row + big title (+ optional meta line), used as a drawer's `header`. */
export function DrawerTitle({ chips, title, meta }: { chips?: ReactNode; title: ReactNode; meta?: ReactNode }) {
  return (
    <div>
      {chips ? <div className="mb-2 flex flex-wrap items-center gap-2">{chips}</div> : null}
      <h2 className="font-display text-xl leading-snug font-bold text-ink lg:text-2xl">{title}</h2>
      {meta ? <p className="mt-1.5 text-xs text-slate-400">{meta}</p> : null}
    </div>
  );
}

/** Drawer section: card on mobile, flat or boxed block on desktop */
export function DrawerSection({
  title,
  aside,
  boxed = false,
  children,
  className,
}: {
  title: ReactNode;
  /** Right side of the title row, usually a badge */
  aside?: ReactNode;
  boxed?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        'rounded-2xl bg-white p-4 shadow-sm',
        boxed
          ? 'lg:my-5 lg:border lg:border-slate-200 lg:p-5 lg:shadow-none'
          : 'lg:rounded-none lg:border-b lg:border-slate-100 lg:px-0 lg:py-5 lg:shadow-none lg:last:border-b-0',
        className,
      )}
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="font-display text-[15px] font-bold text-ink">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}
