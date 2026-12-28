import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { fieldErrors } from '@/lib/validation';
import { SPECIALIZATIONS } from '@/lib/specializations';
import { useAuth } from '@/contexts/AuthContext';
import { usePublicSettings } from '@/hooks/usePublicSettings';
import AuthLayout, { type AuthRole } from '@/components/site/AuthLayout';
import { BRAND } from '@/components/brand/Logo';
import { Loader2 } from '@/components/icons';
import { Choice, Field } from '@/components/kit/form';
import { useNewPassword } from '@/components/profile/NewPassword';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const signupSchema = z.object({
  username: z.string()
    .min(3, 'Use at least 3 characters')
    .max(20, 'Use 20 characters or fewer')
    .regex(/^[a-zA-Z0-9_]+$/, 'Use only letters, numbers and underscores'),
  email: z.string().regex(
    /^[a-zA-Z0-9][a-zA-Z0-9._-]{2,}@[a-zA-Z0-9][a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
    'Enter a valid email, with at least 3 characters before the @',
  ),
});

const Signup: React.FC = () => {
  const [form, setForm] = useState({ username: '', email: '', specialization: '', experience: '', fee: '' });
  const [role, setRole] = useState<AuthRole>(new URLSearchParams(window.location.search).get('role') === 'doctor' ? 'doctor' : 'patient');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { signup, isLoading } = useAuth();
  const navigate = useNavigate();
  const settings = usePublicSettings();

  const newPassword = useNewPassword();
  // The admin can close registration
  const open = (role === 'doctor' ? settings?.allowDoctorRegistration : settings?.allowUserRegistration) ?? true;

  const set = (field: keyof typeof form, value: string) => setForm((prev) => ({ ...prev, [field]: value }));
  const update = (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => set(field, e.target.value);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const found = fieldErrors(signupSchema, form);
    const password = newPassword.check();
    setErrors(found);
    if (Object.keys(found).length || !password) return;
    try {
      await signup({
        name: form.username,
        username: form.username,
        email: form.email,
        password,
        role,
        ...(role === 'doctor' && {
          specialization: form.specialization,
          experience: parseInt(form.experience) || 0,
          fee: parseInt(form.fee) || 0,
        }),
      });
      toast.success(`Welcome to ${BRAND}`);
      navigate(`/${role}/dashboard`);
    } catch (error) {
      toast.error('Could not create the account', { description: (error as Error).message || 'Please try again.' });
    }
  };

  return (
    <AuthLayout mode="signup" role={role} onRole={setRole} title="Create your account">
      {!open ? (
        <p className="rounded-tile bg-honey-100 p-5 text-honey-800">New {role} accounts are closed at the moment. Please check back later.</p>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <Field label="Username" hint="3 to 20 letters, numbers or underscores" error={errors.username}>
            <Input autoFocus autoComplete="username" value={form.username} onChange={update('username')} />
          </Field>
          <Field label="Email" error={errors.email}>
            <Input type="email" autoComplete="email" value={form.email} onChange={update('email')} />
          </Field>
          {role === 'doctor' && (
            <div className="grid animate-fade-up grid-cols-2 gap-4">
              <Field label="Specialization" className="col-span-2"><Choice value={form.specialization} onChange={(value) => set('specialization', value)} options={SPECIALIZATIONS} /></Field>
              <Field label="Years of experience"><Input type="number" min={0} max={60} value={form.experience} onChange={update('experience')} /></Field>
              <Field label="Fee per visit (₹)"><Input type="number" min={0} value={form.fee} onChange={update('fee')} /></Field>
            </div>
          )}
          {newPassword.fields}
          <Button type="submit" size="lg" className="w-full" disabled={isLoading}>
            {isLoading && <Loader2 className="animate-spin" />}{isLoading ? 'Creating account' : 'Create account'}
          </Button>
        </form>
      )}
    </AuthLayout>
  );
};

export default Signup;
