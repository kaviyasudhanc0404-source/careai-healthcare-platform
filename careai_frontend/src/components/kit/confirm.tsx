import React, { useEffect, useState } from 'react';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { buttonVariants } from '@/components/ui/button';

interface ConfirmOptions {
  title: string;
  text?: string;
  /** Label of the confirm button: name the action, e.g. "Delete chat" */
  action: string;
}
interface Request extends ConfirmOptions {
  resolve: (ok: boolean) => void;
}

let show: ((request: Request) => void) | null = null;

/** Ask before something that cannot be undone: `if (!(await confirmAction({...}))) return;` */
// eslint-disable-next-line react-refresh/only-export-components
export const confirmAction = (options: ConfirmOptions) =>
  new Promise<boolean>((resolve) => (show ? show({ ...options, resolve }) : resolve(false)));

/** Rendered once in App */
export const ConfirmHost: React.FC = () => {
  const [request, setRequest] = useState<Request | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    show = (next) => {
      setRequest(next);
      setOpen(true);
    };
    return () => {
      show = null;
    };
  }, []);

  const answer = (ok: boolean) => {
    request?.resolve(ok);
    setOpen(false);
  };

  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && answer(false)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{request?.title}</AlertDialogTitle>
          <AlertDialogDescription>{request?.text ?? 'This cannot be undone.'}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep it</AlertDialogCancel>
          <AlertDialogAction className={buttonVariants({ variant: 'destructive' })} onClick={() => answer(true)}>
            {request?.action}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
