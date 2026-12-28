import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useBusy } from '@/hooks/useBusy';
import { apiFetch } from '@/lib/api';
import { saveToken } from '@/lib/session';
import { Lock } from '@/components/icons';
import { Field, PasswordInput } from '@/components/kit/form';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import AccountRow from './AccountRow';
import { useNewPassword } from './NewPassword';

/** Password row on every profile page, with its dialog */
const PasswordPanel: React.FC = () => (
  <AccountRow icon={Lock} title="Password" text="Change it if someone else may know it." action="Change password" dialog={(close) => <PasswordDialog onClose={close} />} />
);

/** First the current password; the new one is asked only once that is right */
const PasswordDialog: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { user } = useAuth();
  const [current, setCurrent] = useState('');
  const [error, setError] = useState<string>();
  const [confirmed, setConfirmed] = useState(false);
  const newPassword = useNewPassword('New password');
  const { busy, run } = useBusy();

  const checkCurrent = () => run(async () => {
    setError(current ? undefined : 'Enter your current password');
    if (!current) return;
    await apiFetch('/api/account/password/check', { method: 'POST', body: JSON.stringify({ password: current }) })
      .then(() => setConfirmed(true), (failure: Error) => setError(failure.message));
  });

  const change = () => {
    const password = newPassword.check();
    if (!password) return;
    run(async () => {
      const { token } = await apiFetch<{ token: string }>('/api/account/password', { method: 'PUT', body: JSON.stringify({ current, password }) });
      saveToken(token); // the old one stopped working on every device
      toast.success('Password changed');
      onClose();
    });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogTitle>{confirmed ? 'Choose a new password' : 'Change password'}</DialogTitle>
        <DialogDescription>{confirmed ? 'You stay signed in here. Other devices are signed out.' : 'First, enter the password you use now.'}</DialogDescription>
        <form noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); (confirmed ? change : checkCurrent)(); }}>
          {confirmed ? newPassword.fields : (
            <Field label="Current password" error={error}><PasswordInput autoFocus autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} /></Field>
          )}
          <Button type="submit" size="lg" className="w-full" disabled={busy}>{confirmed ? (busy ? 'Saving' : 'Change password') : (busy ? 'Checking' : 'Continue')}</Button>
          {!confirmed && (
            <p className="text-center text-sm text-muted-foreground">
              Forgot it, or signed up with Google?{' '}
              <Link to="/forgot-password" state={{ login: user?.email }} className="font-semibold text-primary underline-offset-4 hover:underline">Get a code by email</Link>
            </p>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default PasswordPanel;
