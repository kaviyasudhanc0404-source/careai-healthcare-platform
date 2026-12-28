import React, { useState } from 'react';
import { cn } from '@/lib/utils';
import { describePasswordRules, usePublicSettings } from '@/hooks/usePublicSettings';
import { Check } from '@/components/icons';
import { Field, PasswordInput } from '@/components/kit/form';

const STRENGTH = [
  { label: '', color: '' },
  { label: 'Weak', color: 'bg-ruby-500' },
  { label: 'Fair', color: 'bg-honey-400' },
  { label: 'Strong', color: 'bg-mint-500' },
];

/** 0 = empty, 1 = weak, 2 = fair, 3 = strong */
const strengthOf = (password: string) => {
  if (!password) return 0;
  const has = (pattern: RegExp) => pattern.test(password);
  if (password.length >= 8 && has(/[a-z]/) && has(/[A-Z]/) && has(/\d/) && has(/[^A-Za-z0-9]/)) return 3;
  return password.length >= 6 && has(/[a-zA-Z]/) && has(/\d/) ? 2 : 1;
};

/** The password rules set by the admin, checked against what has been typed */
function usePasswordRules(password: string) {
  const rules = usePublicSettings()?.passwordRules;
  const checks = rules
    ? [
        { label: `${rules.minLength}+ characters`, ok: password.length >= rules.minLength },
        rules.requireUppercase && { label: 'Uppercase letter', ok: /[A-Z]/.test(password) },
        rules.requireNumbers && { label: 'Number', ok: /\d/.test(password) },
        rules.requireSymbols && { label: 'Symbol', ok: /[^A-Za-z0-9]/.test(password) },
      ].filter(Boolean) as { label: string; ok: boolean }[]
    : [];
  const problem = rules && checks.some(({ ok }) => !ok) ? `Use ${describePasswordRules(rules)}` : undefined;
  return { checks, problem };
}

/** Password field that shows its strength and which rules are met */
// eslint-disable-next-line react-refresh/only-export-components
const NewPassword: React.FC<{ value: string; onChange: (value: string) => void; error?: string; label: string }> = ({ value, onChange, error, label }) => {
  const { checks } = usePasswordRules(value);
  const strength = strengthOf(value);
  return (
    <div className="space-y-3">
      <Field label={label} error={error}><PasswordInput autoComplete="new-password" value={value} onChange={(e) => onChange(e.target.value)} /></Field>
      {value && (
        <div className="animate-fade-up space-y-2.5">
          <div className="flex items-center gap-1.5">
            {[1, 2, 3].map((step) => <span key={step} className={cn('h-1.5 flex-1 rounded-full transition-colors duration-300', strength >= step ? STRENGTH[strength].color : 'bg-border')} />)}
            <span className="w-12 text-right text-xs font-semibold">{STRENGTH[strength].label}</span>
          </div>
          <ul className="flex flex-wrap gap-1.5">
            {checks.map(({ label, ok }) => (
              <li key={label} className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition-colors', ok ? 'bg-mint-100 text-mint-700' : 'bg-muted text-muted-foreground')}>
                {ok && <Check className="h-3 w-3" />}{label}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

/**
 * A new password typed twice: render `fields`, then call `check()` when the form is sent.
 * It returns the password, or shows what is wrong and returns undefined.
 */
export function useNewPassword(label = 'Password') {
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [errors, setErrors] = useState<{ password?: string; repeat?: string }>({});
  const { problem } = usePasswordRules(password);

  const check = () => {
    const found = {
      password: password ? problem : 'Choose a password',
      repeat: password === repeat ? undefined : "The passwords don't match",
    };
    setErrors(found);
    return found.password || found.repeat ? undefined : password;
  };
  const fields = (
    <>
      <NewPassword label={label} value={password} onChange={setPassword} error={errors.password} />
      <Field label={`Repeat ${label.toLowerCase()}`} error={errors.repeat}>
        <PasswordInput autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} />
      </Field>
    </>
  );
  return { fields, check };
}
