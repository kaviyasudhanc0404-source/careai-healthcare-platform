import React, { createContext, useContext, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api';
import { send } from '@/lib/send';
import { useDraft } from '@/hooks/useDraft';
import { useLoad } from '@/hooks/useLoad';
import { clearPublicSettingsCache } from '@/hooks/usePublicSettings';
import { BRAND, BrandLoader } from '@/components/brand/Logo';
import { Calendar, Globe, Mail, Send, Shield, Users, type IconType } from '@/components/icons';
import { Facts, PageHeader, Panel, Segmented } from '@/components/kit';
import { Field } from '@/components/kit/form';
import SaveBar from '@/components/kit/SaveBar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';

/** Every setting here is enforced by the backend (models/SystemSettings.ts) */
interface SystemSettings {
  supportEmail: string; supportPhone: string;
  allowUserRegistration: boolean; allowDoctorRegistration: boolean; autoApproveDoctors: boolean; doctorVerificationDays: number;
  maxAppointmentsPerPatientPerDay: number; appointmentCancellationHours: number;
  enableAppointmentRating: boolean; enablePlatformReviews: boolean;
  passwordMinLength: number; passwordRequireUppercase: boolean; passwordRequireNumbers: boolean; passwordRequireSymbols: boolean;
}
type Keys<T> = { [K in keyof SystemSettings]: SystemSettings[K] extends T ? K : never }[keyof SystemSettings];
interface EmailStatus { provider: string; configured: boolean; senderEmail: string; senderName: string }

type Tab = 'general' | 'accounts' | 'booking' | 'passwords' | 'email';
const TABS: { value: Tab; label: string; icon: IconType }[] = [
  { value: 'general', label: 'Contact', icon: Globe },
  { value: 'accounts', label: 'Sign-up', icon: Users },
  { value: 'booking', label: 'Booking', icon: Calendar },
  { value: 'passwords', label: 'Passwords', icon: Shield },
  { value: 'email', label: 'Email', icon: Mail },
];

type Draft = ReturnType<typeof useDraft<SystemSettings>>;
const SettingsDraft = createContext<Draft | null>(null);
const useSettings = () => useContext(SettingsDraft)!;

const Toggle: React.FC<{ field: Keys<boolean>; label: string; hint?: string }> = ({ field, label, hint }) => {
  const { values, set } = useSettings();
  return (
    <label htmlFor={field} className="flex cursor-pointer items-center justify-between gap-5 py-4 first:pt-0 last:pb-0">
      <span><span className="block font-semibold">{label}</span>{hint && <span className="block text-sm text-muted-foreground">{hint}</span>}</span>
      <Switch id={field} checked={values[field]} onCheckedChange={(checked) => set(field, checked)} />
    </label>
  );
};
const Amount: React.FC<{ field: Keys<number>; label: string; min: number; max: number; hint?: string }> = ({ field, label, min, max, hint }) => {
  const { values, set } = useSettings();
  return <Field label={label} hint={hint ?? `${min} to ${max}`}><Input type="number" required min={min} max={max} value={values[field] || values[field] === 0 ? values[field] : ''} onChange={(e) => set(field, e.target.valueAsNumber)} /></Field>;
};

const AdminSettings: React.FC = () => {
  const { data } = useLoad<{ settings: SystemSettings }>('/api/admin/settings');
  return (
    <>
      <PageHeader title="Settings" />
      {data ? <SettingsForm initial={data.settings} /> : <BrandLoader label="Loading settings" />}
    </>
  );
};

const SettingsForm: React.FC<{ initial: SystemSettings }> = ({ initial }) => {
  const draft = useDraft(initial);
  const { values, bind, commit, reset, dirty } = draft;
  const [tab, setTab] = useState<Tab>('general');
  const [saving, setSaving] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { settings } = await apiFetch<{ settings: SystemSettings }>('/api/admin/settings', { method: 'PUT', body: JSON.stringify(values) });
      commit(settings);
      clearPublicSettingsCache();
      toast.success('Settings saved');
    } catch (error) {
      toast.error('Settings not saved', { description: error instanceof Error ? error.message : undefined });
    } finally {
      setSaving(false);
    }
  };

  return (
    <SettingsDraft.Provider value={draft}>
      <Segmented<Tab> label="Settings for" options={TABS} value={tab} onChange={setTab} className="mb-5" />
      <form onSubmit={save} className="max-w-3xl space-y-4 sm:space-y-5">
        {tab === 'general' && (
          <Panel title="Contact details" description="Shown on the contact page. Its messages go to the support email.">
            <div className="grid gap-5 sm:grid-cols-2"><Field label="Support email"><Input type="email" {...bind('supportEmail')} /></Field><Field label="Support phone"><Input type="tel" {...bind('supportPhone')} /></Field></div>
          </Panel>
        )}
        {tab === 'accounts' && (
          <>
            <Panel title="New accounts"><div className="divide-y"><Toggle field="allowUserRegistration" label="Patients can sign up" /><Toggle field="allowDoctorRegistration" label="Doctors can sign up" /></div></Panel>
            <Panel title="Approving doctors">
              <div className="divide-y"><Toggle field="autoApproveDoctors" label="Approve without review" hint="Doctors are approved as soon as their profile is complete." /></div>
              <div className="mt-5 border-t pt-5"><Amount field="doctorVerificationDays" label="Days to complete a profile" min={1} max={30} hint="Unfinished doctor accounts are warned, then removed." /></div>
            </Panel>
          </>
        )}
        {tab === 'booking' && (
          <>
            <Panel title="Limits">
              <div className="grid gap-5 sm:grid-cols-2">
                <Amount field="maxAppointmentsPerPatientPerDay" label="Bookings per patient in a day" min={1} max={10} />
                <Amount field="appointmentCancellationHours" label="Hours to cancel before a visit" min={0} max={72} hint="Later than this, patients cannot cancel a confirmed visit." />
              </div>
            </Panel>
            <Panel title="Reviews"><div className="divide-y"><Toggle field="enableAppointmentRating" label="Patients can rate doctors" hint="After a finished visit" /><Toggle field="enablePlatformReviews" label={`People can review ${BRAND}`} hint="On the home page, once you publish the review" /></div></Panel>
          </>
        )}
        {tab === 'passwords' && (
          <Panel title="Password rules" description="Used at sign-up and when a password changes.">
            <Amount field="passwordMinLength" label="Shortest length" min={6} max={32} />
            <div className="mt-5 divide-y border-t pt-4"><Toggle field="passwordRequireUppercase" label="Needs an uppercase letter" /><Toggle field="passwordRequireNumbers" label="Needs a number" /><Toggle field="passwordRequireSymbols" label="Needs a symbol" /></div>
          </Panel>
        )}
        {tab === 'email' && <EmailPanel />}
        <SaveBar show={dirty} saving={saving} onUndo={reset} />
      </form>
    </SettingsDraft.Provider>
  );
};

const EmailPanel: React.FC = () => {
  const [status, setStatus] = useState<EmailStatus | null>(null);
  const [testing, setTesting] = useState(false);
  useEffect(() => {
    apiFetch<EmailStatus>('/api/admin/email/status').then(setStatus).catch(() => undefined);
  }, []);
  const test = async () => {
    setTesting(true);
    await send('POST', '/api/admin/email/test', 'Test email sent to you');
    setTesting(false);
  };
  return (
    <Panel title="Outgoing email" description="Codes, notices and visit updates.">
      <Facts items={[['Service', status?.provider || 'Brevo'], ['Status', status ? (status.configured ? 'Ready' : 'Not set up') : 'Checking'], ['Sender', status?.senderEmail && `${status.senderName}\n${status.senderEmail}`]]} />
      <p className="my-5 text-sm text-muted-foreground">The key and sender are set on the server, in its .env file.</p>
      <Button type="button" variant="outline" onClick={test} disabled={!status?.configured || testing}><Send />{testing ? 'Sending' : 'Send me a test'}</Button>
    </Panel>
  );
};

export default AdminSettings;
