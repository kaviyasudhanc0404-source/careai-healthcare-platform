import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useBusy } from '@/hooks/useBusy';
import { ApiError, apiFetch } from '@/lib/api';
import AuthLayout from '@/components/site/AuthLayout';
import { CodeInput, Field, ResendCode } from '@/components/kit/form';
import { useNewPassword } from '@/components/profile/NewPassword';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type Step = 'account' | 'code' | 'password';

const TEXT: Record<Step, { title: string; action: string; busy: string }> = {
  account: { title: 'Forgot your password?', action: 'Email me a code', busy: 'Sending' },
  code: { title: 'Check your email', action: 'Continue', busy: 'Checking' },
  password: { title: 'Choose a new password', action: 'Save password', busy: 'Saving' },
};

/** Who are you, the code from the email, the new password: one question at a time */
const ForgotPassword: React.FC = () => {
  const [step, setStep] = useState<Step>('account');
  const [login, setLogin] = useState<string>(useLocation().state?.login ?? '');
  const [code, setCode] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [error, setError] = useState<string>();
  const [unknown, setUnknown] = useState(false); // nobody registered with this login
  const newPassword = useNewPassword('New password');
  const { busy, run } = useBusy();
  const { endSession } = useAuth();
  const navigate = useNavigate();

  const post = <T,>(action: string, body: object) => apiFetch<T>(`/api/account/password/${action}`, { method: 'POST', body: JSON.stringify({ login, ...body }) });
  const sendCode = async () => setSentTo((await post<{ email: string }>('forgot', {})).email);

  const next: Record<Step, () => void> = {
    account: () => {
      setError(login.trim() ? undefined : 'Enter your email or username');
      setUnknown(false);
      if (login.trim()) run(() => sendCode().then(() => setStep('code'), (failure: Error) => {
        setError(failure.message);
        setUnknown(failure instanceof ApiError && failure.status === 404);
      }));
    },
    code: () => run(async () => {
      setError(undefined);
      await post('code', { code }).then(() => setStep('password'), (failure: Error) => setError(failure.message));
    }),
    password: () => {
      const password = newPassword.check();
      if (password) run(async () => {
        await post('reset', { code, password });
        endSession(); // every earlier session has ended, this one too
        toast.success('Password changed. Sign in with the new one.');
        navigate('/login', { replace: true, state: { login } });
      });
    },
  };

  return (
    <AuthLayout mode="forgot" title={TEXT[step].title}>
      <form key={step} noValidate className="animate-fade-up space-y-5" onSubmit={(e) => { e.preventDefault(); next[step](); }}>
        {step === 'account' && (
          <Field label="Email or username" hint="We send a code to the email address of your account." error={error}>
            <Input autoFocus autoComplete="username" value={login} onChange={(e) => { setLogin(e.target.value); setError(undefined); setUnknown(false); }} />
          </Field>
        )}
        {step === 'code' && (
          <>
            <p className="text-pretty">We sent a code with 6 digits to <strong className="break-words">{sentTo}</strong>. It works for 10 minutes. Look in the spam folder too.</p>
            <Field label="Code from the email" error={error}><CodeInput value={code} onChange={setCode} /></Field>
          </>
        )}
        {step === 'password' && newPassword.fields}
        <Button type="submit" size="lg" className="w-full" disabled={busy || (step === 'code' && code.length !== 6)}>{busy ? TEXT[step].busy : TEXT[step].action}</Button>
        {unknown && <Button asChild variant="outline" size="lg" className="w-full animate-fade-up"><Link to="/signup">Create an account</Link></Button>}
        {step === 'code' && (
          <div className="-mx-3 flex items-center justify-between">
            <Button type="button" variant="ghost" size="sm" onClick={() => { setCode(''); setError(undefined); setStep('account'); }}>Use another account</Button>
            <ResendCode onResend={() => run(sendCode)} disabled={busy} />
          </div>
        )}
      </form>
    </AuthLayout>
  );
};

export default ForgotPassword;
