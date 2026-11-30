/** Small toast store usable from anywhere */
export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface Toast {
  id: number;
  message: string;
  tone: 'default' | 'success' | 'error';
  action?: ToastAction;
  /** Auto-dismiss delay. Toasts with an Undo action use 6 seconds. */
  durationMs: number;
}

type Listener = () => void;

let toasts: readonly Toast[] = [];
let nextId = 1;
const listeners = new Set<Listener>();
const timers = new Map<number, ReturnType<typeof setTimeout>>();

function emit() {
  listeners.forEach((listener) => listener());
}

export function showToast(input: {
  message: string;
  tone?: Toast['tone'];
  action?: ToastAction;
  durationMs?: number;
}): number {
  const toast: Toast = {
    id: nextId++,
    message: input.message,
    tone: input.tone ?? 'default',
    ...(input.action ? { action: input.action } : {}),
    durationMs: input.durationMs ?? (input.action ? 6000 : 4000),
  };
  toasts = [...toasts, toast];
  timers.set(toast.id, setTimeout(() => dismissToast(toast.id), toast.durationMs));
  emit();
  return toast.id;
}

export function dismissToast(id: number) {
  clearTimeout(timers.get(id));
  timers.delete(id);
  toasts = toasts.filter((t) => t.id !== id);
  emit();
}

export function subscribeToasts(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getToasts(): readonly Toast[] {
  return toasts;
}
