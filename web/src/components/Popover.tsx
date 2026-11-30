import {
  autoUpdate,
  flip,
  FloatingFocusManager,
  FloatingNode,
  FloatingPortal,
  offset,
  shift,
  size,
  useClick,
  useDismiss,
  useFloating,
  useFloatingNodeId,
  useInteractions,
  useRole,
  type Placement,
} from '@floating-ui/react';
import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';

import { cn } from '@/lib/cn';

/** Click-to-open panel anchored to a trigger */
export function Popover({
  open,
  onOpenChange,
  renderTrigger,
  children,
  placement = 'bottom-end',
  label,
  className,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  renderTrigger: (ref: Ref<HTMLButtonElement>, props: ButtonHTMLAttributes<HTMLButtonElement>) => ReactNode;
  children: ReactNode;
  placement?: Placement;
  /** Accessible name of the panel */
  label: string;
  className?: string;
}) {
  const nodeId = useFloatingNodeId();
  const { refs, floatingStyles, context } = useFloating({
    nodeId,
    open,
    onOpenChange,
    placement,
    whileElementsMounted: autoUpdate,
    middleware: [
      offset(8),
      flip({ padding: 8 }),
      shift({ padding: 8 }),
      size({
        padding: 8,
        apply({ availableWidth, availableHeight, elements }) {
          elements.floating.style.maxWidth = `${availableWidth}px`;
          elements.floating.style.maxHeight = `${Math.max(240, availableHeight)}px`;
        },
      }),
    ],
  });
  const click = useClick(context);
  const dismiss = useDismiss(context);
  const role = useRole(context, { role: 'dialog' });
  const { getReferenceProps, getFloatingProps } = useInteractions([click, dismiss, role]);

  return (
    <>
      {renderTrigger(refs.setReference, getReferenceProps() as ButtonHTMLAttributes<HTMLButtonElement>)}
      <FloatingNode id={nodeId}>
      {open ? (
        <FloatingPortal>
          <FloatingFocusManager context={context} modal={false} initialFocus={-1}>
            <div
              ref={refs.setFloating}
              style={floatingStyles}
              aria-label={label}
              className={cn('z-50 flex animate-fade-in flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl', className)}
              {...getFloatingProps()}
            >
              {children}
            </div>
          </FloatingFocusManager>
        </FloatingPortal>
      ) : null}
      </FloatingNode>
    </>
  );
}
