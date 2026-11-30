import { useState, type ReactNode } from 'react';

import { errorMessage } from '@/api/errors';

import { Button } from './Button';
import { Dialog } from './Dialog';

/** Confirm dialog; async onConfirm shows a spinner and inline errors */
export function ConfirmDialog({
  open,
  onClose,
  title,
  description,
  children,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'primary',
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger';
  onConfirm: () => Promise<unknown> | void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    setError(null);
    onClose();
  };

  const confirm = async () => {
    setPending(true);
    setError(null);
    try {
      await onConfirm();
      close();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      title={title}
      description={description}
      role="alertdialog"
      dismissible={!pending}
      footer={
        <>
          <Button onClick={close} disabled={pending}>
            {cancelLabel}
          </Button>
          <Button variant={tone} onClick={() => void confirm()} loading={pending}>
            {error ? 'Try again' : confirmLabel}
          </Button>
        </>
      }
    >
      {children}
      {error ? (
        <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">
          {error}
        </p>
      ) : null}
    </Dialog>
  );
}
