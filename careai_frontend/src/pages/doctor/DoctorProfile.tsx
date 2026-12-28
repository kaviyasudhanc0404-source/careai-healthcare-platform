import React, { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useDraft } from '@/hooks/useDraft';
import { apiFetch } from '@/lib/api';
import { dateInput } from '@/lib/person';
import { SPECIALIZATIONS } from '@/lib/specializations';
import { BrandLoader } from '@/components/brand/Logo';
import { DoctorApprovalStatus, type ApprovalState } from '@/components/DoctorApprovalStatus';
import { doctorName } from '@/components/doctors/doctor';
import { Panel } from '@/components/kit';
import { Choice, Field, Stars, TagInput } from '@/components/kit/form';
import SaveBar from '@/components/kit/SaveBar';
import { GENDERS } from '@/components/profile/options';
import DeleteAccountPanel from '@/components/profile/DeleteAccountPanel';
import PasswordPanel from '@/components/profile/PasswordPanel';
import ProfileHead from '@/components/profile/ProfileHead';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

const EMPTY = {
  name: '', email: '', phone: '', dateOfBirth: '', gender: '', upiId: '', address: '', specialization: '',
  experience: '' as string | number, fee: '' as string | number, bio: '', education: '',
  languages: [] as string[], certifications: [] as string[],
};
type Details = typeof EMPTY;
type SavedDoctor = Partial<Details> & ApprovalState & { username?: string; rating?: number };

const DoctorProfile: React.FC = () => {
  const { user, updateUser } = useAuth();
  const { values, set, bind, commit, reset, dirty } = useDraft<Details>({ ...EMPTY, name: user?.name ?? '' });
  const [doctor, setDoctor] = useState<SavedDoctor | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const { doctor } = await apiFetch<{ doctor: SavedDoctor }>('/api/doctors/profile');
      const known = Object.fromEntries(Object.keys(EMPTY).map((key) => [key, doctor[key as keyof Details] ?? EMPTY[key as keyof Details]])) as Details;
      commit({ ...known, dateOfBirth: dateInput(known.dateOfBirth) });
      setDoctor(doctor);
    } catch {
      setFailed(true);
      toast.error('Your profile did not load', { description: 'Reload the page to try again.' });
    }
  }, [commit]);
  useEffect(() => void load(), [load]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { name, email, phone, specialization } = values;
      const experience = Number(values.experience) || 0;
      const fee = Number(values.fee) || 0;
      await apiFetch('/api/doctors/profile', { method: 'PUT', body: JSON.stringify({ ...values, experience, fee }) });
      updateUser({ name, email, phone, specialization, experience, fee });
      toast.success('Profile saved');
      await load();
    } catch (error) {
      toast.error('Profile not saved', { description: error instanceof Error ? error.message : undefined });
    } finally {
      setSaving(false);
    }
  };

  // Without the saved profile the form would overwrite it with empty fields
  if (!doctor) return failed ? <p className="py-24 text-center text-muted-foreground">Your profile did not load.</p> : <BrandLoader label="Opening your profile" />;

  return (
    <>
      <ProfileHead name={doctorName(values.name || user?.name)} line={[values.specialization, values.address].filter(Boolean).join(', ')}>
        {!!doctor.rating && <p className="mt-3 flex items-center gap-2 font-semibold"><Stars value={doctor.rating} />{doctor.rating.toFixed(1)}</p>}
      </ProfileHead>
      <DoctorApprovalStatus {...doctor} />
      <form onSubmit={save} className="mb-5">
        <div className="grid items-start gap-4 sm:gap-5 lg:grid-cols-12">
          <Panel title="What patients see" className="lg:col-span-7">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Specialization" required className="sm:col-span-2"><Choice value={values.specialization} onChange={(value) => set('specialization', value)} options={SPECIALIZATIONS} /></Field>
              <Field label="Years of experience" required><Input type="number" min={0} max={70} required {...bind('experience')} /></Field>
              <Field label="Fee per visit (₹)" required><Input type="number" min={0} required {...bind('fee')} /></Field>
              <Field label="Bio" required className="sm:col-span-2" hint="How you work and what you treat most"><Textarea rows={5} {...bind('bio')} /></Field>
              <Field label="Education" required className="sm:col-span-2" hint="One per line"><Textarea rows={3} {...bind('education')} /></Field>
              <Field label="Certificates" required className="sm:col-span-2"><TagInput value={values.certifications} onChange={(value) => set('certifications', value)} placeholder="Type one and press Enter" /></Field>
              <Field label="Languages" required className="sm:col-span-2"><TagInput value={values.languages} onChange={(value) => set('languages', value)} placeholder="Tamil, English" /></Field>
              <Field label="Clinic address" required className="sm:col-span-2"><Input autoComplete="street-address" {...bind('address')} /></Field>
            </div>
          </Panel>
          <Panel title="Your account" className="lg:col-span-5">
            <div className="space-y-5">
              <Field label="Full name" required><Input autoComplete="name" required {...bind('name')} /></Field>
              <Field label="Email" required hint={doctor.username && `You can also sign in as ${doctor.username}`}><Input type="email" autoComplete="email" required {...bind('email')} /></Field>
              <Field label="Phone" required><Input type="tel" autoComplete="tel" placeholder="+91" {...bind('phone')} /></Field>
              <Field label="Date of birth"><Input type="date" max={format(new Date(), 'yyyy-MM-dd')} {...bind('dateOfBirth')} /></Field>
              <Field label="Gender"><Choice value={values.gender} onChange={(value) => set('gender', value)} options={GENDERS} /></Field>
              <Field label="UPI ID"><Input placeholder="name@bank" {...bind('upiId')} /></Field>
            </div>
          </Panel>
        </div>
        <SaveBar show={dirty} saving={saving} onUndo={reset} />
      </form>
      <PasswordPanel />
      <DeleteAccountPanel role="doctor" />
    </>
  );
};

export default DoctorProfile;
