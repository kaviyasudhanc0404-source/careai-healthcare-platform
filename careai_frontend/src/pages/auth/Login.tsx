import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { useAuth } from '@/contexts/AuthContext';
import AuthLayout, { type AuthRole } from '@/components/site/AuthLayout';
import { Loader2 } from '@/components/icons';
import { Field, PasswordInput } from '@/components/kit/form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { fieldErrors } from '@/lib/validation';

const loginSchema = z.object({
  email: z.string().min(1, 'Enter your email or username'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const Login: React.FC = () => {
  const [form, setForm] = useState({ email: useLocation().state?.login ?? '', password: '' });
  const [role, setRole] = useState<AuthRole>('patient');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { login, isLoading } = useAuth();
  const navigate = useNavigate();

  const update = (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [field]: e.target.value });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const found = fieldErrors(loginSchema, form);
    setErrors(found);
    if (Object.keys(found).length) return;
    try {
      const user = await login(form.email, form.password, role);
      toast.success(`Welcome back, ${user.name}`);
      navigate(`/${user.role}/dashboard`); // the account's real role: admins sign in here too
    } catch (error) {
      toast.error('Could not sign you in', { description: (error as Error).message || 'Check your details and try again.' });
    }
  };

  return (
    <AuthLayout mode="login" role={role} onRole={setRole} title="Welcome back">
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <Field label="Email or username" error={errors.email}>
          <Input autoFocus autoComplete="username" value={form.email} onChange={update('email')} />
        </Field>
        <Field label="Password" error={errors.password}>
          <PasswordInput autoComplete="current-password" value={form.password} onChange={update('password')} />
        </Field>
        <Link to="/forgot-password" state={{ login: form.email }} className="!mt-3 block w-fit text-sm font-semibold text-primary underline-offset-4 hover:underline">Forgot password?</Link>
        <Button type="submit" size="lg" className="w-full" disabled={isLoading}>
          {isLoading && <Loader2 className="animate-spin" />}{isLoading ? 'Signing in' : 'Sign in'}
        </Button>
      </form>
    </AuthLayout>
  );
};

export default Login;
