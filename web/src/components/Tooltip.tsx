import {
  autoUpdate,
  flip,
  FloatingNode,
  FloatingPortal,
  offset,
  shift,
  useDismiss,
  useFloating,
  useFloatingNodeId,
  useFocus,
  useHover,
  useInteractions,
  useRole,
} from '@floating-ui/react';
import { useState, type ReactNode } from 'react';

import { cn } from '@/lib/cn';

/** Tooltip wrapped in a span so it works on disabled controls */
export function Tooltip({
  content,
  children,
  className,
  focusable = false,
}: {
  content: ReactNode;
  children: ReactNode;
  className?: string;
  /** Make the wrapper focusable when the control itself isn't */
  focusable?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const nodeId = useFloatingNodeId();
  const { refs, floatingStyles, context } = useFloating({
    nodeId,
    open,
    onOpenChange: setOpen,
    placement: 'top',
    whileElementsMounted: autoUpdate,
    middleware: [offset(6), flip(), shift({ padding: 8 })],
  });
  const hover = useHover(context, { move: false, delay: { open: 150 } });
  const focus = useFocus(context);
  const dismiss = useDismiss(context);
  const role = useRole(context, { role: 'tooltip' });
  const { getReferenceProps, getFloatingProps } = useInteractions([hover, focus, dismiss, role]);

  return (
    <>
      <span ref={refs.setReference} className={cn('inline-flex', className)} tabIndex={focusable ? 0 : undefined} {...getReferenceProps()}>
        {children}
      </span>
      <FloatingNode id={nodeId}>
      {open ? (
        <FloatingPortal>
          <div
            ref={refs.setFloating}
            style={floatingStyles}
            className="z-[60] max-w-64 rounded-md bg-slate-900 px-2.5 py-1.5 text-xs leading-snug text-white shadow-lg"
            {...getFloatingProps()}
          >
            {content}
          </div>
        </FloatingPortal>
      ) : null}
      </FloatingNode>
    </>
  );
}
