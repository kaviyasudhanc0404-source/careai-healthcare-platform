import React from 'react';
import { format } from 'date-fns';
import { useAuth } from '@/contexts/AuthContext';
import { useAccount } from '@/hooks/useAccount';
import { getProfileCompletionPercentage } from '@/lib/profileHelper';
import { BrandLoader } from '@/components/brand/Logo';
import { Panel } from '@/components/kit';
import { Choice, Field } from '@/components/kit/form';
import SaveBar from '@/components/kit/SaveBar';
import AccountFields from '@/components/profile/AccountFields';
import { BLOOD_TYPES, GENDERS } from '@/components/profile/options';
import DeleteAccountPanel from '@/components/profile/DeleteAccountPanel';
import EmailPanel from '@/components/profile/EmailPanel';
import PasswordPanel from '@/components/profile/PasswordPanel';
import ProfileHead from '@/components/profile/ProfileHead';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';

const PatientProfile: React.FC = () => {
  const { user } = useAuth();
  const { values, set, bind, reset, dirty, loading, saving, save } = useAccount();
  if (loading) return <BrandLoader label="Opening your profile" />;
  const filled = getProfileCompletionPercentage(values);

  return (
    <>
      <ProfileHead name={values.name || values.username || 'Your profile'} line={[user?.email, user?.createdAt && `Member since ${format(new Date(user.createdAt), 'MMMM yyyy')}`].filter(Boolean).join(', ')}>
        {filled < 100 && <div className="mt-5 max-w-xs"><p className="mb-2 text-sm">{filled}% filled in</p><Progress value={filled} aria-label="Profile filled in" className="h-2 bg-ink-foreground/15 [&>*]:bg-spark" /></div>}
      </ProfileHead>
      <form onSubmit={save} className="mb-5">
        <div className="grid items-start gap-4 sm:gap-5 lg:grid-cols-12">
          <Panel title="About you" className="lg:col-span-7">
            <div className="grid gap-5 sm:grid-cols-2">
              <AccountFields bind={bind} />
              <Field label="Date of birth"><Input type="date" max={format(new Date(), 'yyyy-MM-dd')} {...bind('dateOfBirth')} /></Field>
              <Field label="Gender"><Choice value={values.gender} onChange={(value) => set('gender', value)} options={GENDERS} /></Field>
              <Field label="Address" className="sm:col-span-2"><Input autoComplete="street-address" {...bind('address')} /></Field>
            </div>
          </Panel>
          <Panel title="For your doctor" description="Useful in an emergency too." className="lg:col-span-5">
            <div className="space-y-5">
              <Field label="Blood group"><Choice value={values.bloodType} onChange={(value) => set('bloodType', value)} options={BLOOD_TYPES} /></Field>
              <Field label="Allergies" hint="For example penicillin, peanuts"><Input {...bind('allergies')} /></Field>
              <Field label="Emergency contact" hint="A phone number of someone close to you"><Input type="tel" placeholder="+91" {...bind('emergencyContact')} /></Field>
            </div>
          </Panel>
        </div>
        <SaveBar show={dirty} saving={saving} onUndo={reset} />
      </form>
      <EmailPanel />
      <PasswordPanel />
      <DeleteAccountPanel role="patient" />
    </>
  );
};

export default PatientProfile;
