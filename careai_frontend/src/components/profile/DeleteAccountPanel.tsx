import React, { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useBusy } from '@/hooks/useBusy';
import { apiFetch } from '@/lib/api';
import { clearSession } from '@/lib/session';
import { Mail, Trash2, X } from '@/components/icons';
import { CodeInput, Field, ResendCode } from '@/components/kit/form';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import AccountRow from './AccountRow';

const LOST = {
  patient: ['Your profile and health details', 'Reports and their files', 'Visits, messages and call summaries', 'Chats with Nalan and your ratings'],
  doctor: ['Your profile and working hours', "All your visits, also in your patients' accounts", 'Messages, call summaries and ratings', 'Your chats with Nalan'],
};
const NOTE = {
  patient: 'Upcoming visits are cancelled. Download any report you want to keep first.',
  doctor: 'Upcoming visits are cancelled and those patients are told by email.',
};

/** Last row of the patient and doctor profile */
const DeleteAccountPanel: React.FC<{ role: keyof typeof LOST }> = ({ role }) => (
  <AccountRow
    icon={Trash2} tone="bad" title="Delete account" text="Removes your account and everything in it, for good."
    action="Delete account" dialog={(close) => <DeleteDialog role={role} onClose={close} />}
  />
);

/** What is lost, then a code from the email, then done */
const DeleteDialog: React.FC<{ role: keyof typeof LOST; onClose: () => void }> = ({ role, onClose }) => {
  const { logout } = useAuth();
  const [sentTo, setSentTo] = useState('');
  const [code, setCode] = useState('');
  const [deleted, setDeleted] = useState(false);
  const { busy, run } = useBusy();

  const sendCode = () => run(async () => setSentTo((await apiFetch<{ email: string }>('/api/account/deletion-code', { method: 'POST' })).email));
  const remove = () => run(async () => {
    await apiFetch('/api/account', { method: 'DELETE', body: JSON.stringify({ code }) });
    clearSession();
    setDeleted(true);
  });
  // While it works the dialog stays open; once deleted, closing it leaves the account area
  const close = () => {
    if (deleted) logout();
    else if (!busy) onClose();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent className="max-w-md">
        {deleted ? (
          <>
            <DialogTitle>Your account is deleted</DialogTitle>
            <DialogDescription>Your data has been removed for good. We sent you one last email to confirm it.</DialogDescription>
            <Button size="lg" onClick={close}>Go to the home page</Button>
          </>
        ) : sentTo ? (
          <>
            <DialogTitle>Enter the code to delete your account</DialogTitle>
            <DialogDescription>We sent a 6-digit code to {sentTo}. This is the last step and it cannot be undone.</DialogDescription>
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); remove(); }}>
              <Field label="Code from the email"><CodeInput value={code} onChange={setCode} /></Field>
              <Button type="submit" size="lg" variant="destructive" className="w-full" disabled={busy || code.length !== 6}>{busy ? 'Deleting' : 'Delete my account for good'}</Button>
              <div className="text-center"><ResendCode onResend={sendCode} disabled={busy} /></div>
            </form>
          </>
        ) : (
          <>
            <DialogTitle>Delete your account?</DialogTitle>
            <DialogDescription>This is removed for good. Nobody can bring it back, not even our team.</DialogDescription>
            <ul className="space-y-2.5 rounded-tile bg-ruby-100 p-4 text-sm font-medium text-ruby-800">
              {LOST[role].map((item) => <li key={item} className="flex items-start gap-2.5"><X className="mt-0.5 h-4 w-4 shrink-0" />{item}</li>)}
            </ul>
            <p className="text-sm text-muted-foreground">{NOTE[role]}</p>
            <div className="flex flex-col gap-2 sm:flex-row-reverse">
              <Button className="sm:flex-1" onClick={sendCode} disabled={busy}><Mail />{busy ? 'Sending' : 'Email me a code'}</Button>
              <Button variant="outline" className="sm:flex-1" onClick={onClose}>Keep my account</Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default DeleteAccountPanel;
