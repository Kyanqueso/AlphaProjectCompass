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
import { faXmark } from '@fortawesome/free-solid-svg-icons';
import { useId, type ReactNode } from 'react';

import { cn } from '@/lib/cn';

import { IconButton } from './Button';

/** Modal: bottom sheet on mobile, centered card on desktop */
export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  /** Buttons, right-aligned on desktop, full-width stacked on mobile */
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  dismissible?: boolean;
  /** For alert-style confirmations */
  role?: 'dialog' | 'alertdialog';
  /** The ✕ button. Off for short confirmations (Esc and the backdrop still close them). */
  showClose?: boolean;
}

const SIZES = { sm: 'lg:max-w-sm', md: 'lg:max-w-md', lg: 'lg:max-w-xl' };

export function Dialog({ open, onClose, title, description, children, footer, size = 'md', dismissible = true, role = 'dialog', showClose = true }: DialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const nodeId = useFloatingNodeId();
  const { refs, context } = useFloating({
    nodeId,
    open,
    onOpenChange: (next) => {
      if (!next && dismissible) onClose();
    },
  });
  const dismiss = useDismiss(context, { outsidePressEvent: 'mousedown' });
  const roleProps = useRole(context, { role });
  const { getFloatingProps } = useInteractions([dismiss, roleProps]);

  return (
    <FloatingNode id={nodeId}>
      {open ? (
    <FloatingPortal>
      <FloatingOverlay
        lockScroll
        className="z-50 flex animate-fade-in items-end justify-center bg-slate-900/40 lg:items-center lg:p-6"
      >
        <FloatingFocusManager context={context} initialFocus={-1}>
          <div
            ref={refs.setFloating}
            aria-labelledby={titleId}
            aria-describedby={description ? descriptionId : undefined}
            className={cn(
              'flex max-h-[92vh] w-full animate-sheet-up flex-col bg-white shadow-xl',
              'rounded-t-2xl lg:rounded-2xl',
              SIZES[size],
            )}
            {...getFloatingProps()}
          >
            {/* Grab handle: a visual cue that it's a sheet on mobile */}
            <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-slate-300 lg:hidden" aria-hidden />
            <div className="flex items-start gap-3 px-6 pt-5 lg:pt-6">
              <div className="min-w-0 flex-1">
                <h2 id={titleId} className="font-display text-xl font-bold text-ink">
                  {title}
                </h2>
                {description ? (
                  <p id={descriptionId} className="mt-2 text-[15px] leading-relaxed text-slate-600">
                    {description}
                  </p>
                ) : null}
              </div>
              {dismissible && showClose ? <IconButton icon={faXmark} label="Close" size="sm" onClick={onClose} className="-mt-1 -mr-2" /> : null}
            </div>
            {children ? <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">{children}</div> : <div className="h-2" />}
            {footer ? (
              <div className="flex flex-col-reverse gap-2.5 px-6 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))] lg:flex-row lg:justify-end">
                {footer}
              </div>
            ) : null}
          </div>
        </FloatingFocusManager>
      </FloatingOverlay>
    </FloatingPortal>
      ) : null}
    </FloatingNode>
  );
}
