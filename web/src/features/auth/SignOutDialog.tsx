import { useState } from 'react';

import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { SignOutIcon } from '@/components/icons';

import { useSignOut } from './session';

/** Sign-out confirm, no account details */
export function SignOutDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const signOut = useSignOut();
  const [pending, setPending] = useState(false);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Sign out?"
      description="You'll go back to the sign-in page. Everything you've saved stays as it is."
      size="sm"
      role="alertdialog"
      showClose={false}
      dismissible={!pending}
      footer={
        <>
          <Button onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button
            variant="dark"
            loading={pending}
            onClick={() => {
              setPending(true);
              void signOut();
            }}
          >
            {pending ? null : <SignOutIcon size={18} />}
            Sign out
          </Button>
        </>
      }
    />
  );
}
