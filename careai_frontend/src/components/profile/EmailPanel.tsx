import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useBusy } from '@/hooks/useBusy';
import { apiFetch } from '@/lib/api';
import { Mail } from '@/components/icons';
import { CodeInput, Field, PasswordInput, ResendCode } from '@/components/kit/form';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import AccountRow from './AccountRow';

/** Email row on every profile page, with its dialog */
const EmailPanel: React.FC = () => {
  const { user } = useAuth();
  return <AccountRow icon={Mail} title="Email address" text={user?.email ?? ''} action="Change email" dialog={(close) => <EmailDialog onClose={close} />} />;
};

/** The new address and the password first, then the code that was sent to the new address */
const EmailDialog: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { user, updateUser } = useAuth();
  const [form, setForm] = useState({ email: '', password: '' });
  const [sentTo, setSentTo] = useState('');
  const [code, setCode] = useState('');
  const { busy, run } = useBusy();
  const set = (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [field]: e.target.value });

  const sendCode = () => run(async () => setSentTo((await apiFetch<{ email: string }>('/api/account/email-code', { method: 'POST', body: JSON.stringify(form) })).email));
  const confirm = () => run(async () => {
    updateUser(await apiFetch<{ email: string }>('/api/account/email', { method: 'PUT', body: JSON.stringify({ code }) }));
    toast.success('Email address changed');
    onClose();
  });

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="max-w-md">
        <DialogTitle>{sentTo ? 'Check your new email' : 'Change email address'}</DialogTitle>
        <DialogDescription>{sentTo ? `We sent a 6-digit code to ${sentTo}. It works for 10 minutes.` : 'You sign in with it, and all our emails go there.'}</DialogDescription>
        <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); (sentTo ? confirm : sendCode)(); }}>
          {sentTo ? <Field label="Code from the email"><CodeInput value={code} onChange={setCode} /></Field> : (
            <>
              <Field label="New email address"><Input autoFocus type="email" autoComplete="email" required value={form.email} onChange={set('email')} /></Field>
              <Field label="Current password"><PasswordInput autoComplete="current-password" required value={form.password} onChange={set('password')} /></Field>
            </>
          )}
          <Button type="submit" size="lg" className="w-full" disabled={busy || (!!sentTo && code.length !== 6)}>
            {sentTo ? (busy ? 'Saving' : 'Use this address') : (busy ? 'Sending' : 'Email me a code')}
          </Button>
          {sentTo ? <div className="text-center"><ResendCode onResend={sendCode} disabled={busy} /></div> : (
            <p className="text-center text-sm text-muted-foreground">
              Forgot your password, or signed up with Google?{' '}
              <Link to="/forgot-password" state={{ login: user?.email }} className="font-semibold text-primary underline-offset-4 hover:underline">Make a new one</Link>
            </p>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default EmailPanel;
