import React, { createContext, useContext, useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api';
import { clearPublicSettingsCache } from '@/hooks/usePublicSettings';
import {
  Settings,
  Globe,
  Shield,
  Mail,
  Save,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Users,
  Calendar,
  LucideIcon
} from 'lucide-react';

/** Every setting here is enforced by the backend (see careai_backend/src/models/SystemSettings.ts) */
interface SystemSettings {
  supportEmail: string;
  supportPhone: string;
  allowUserRegistration: boolean;
  allowDoctorRegistration: boolean;
  autoApproveDoctors: boolean;
  doctorVerificationDays: number;
  maxAppointmentsPerPatientPerDay: number;
  appointmentCancellationHours: number;
  enableAppointmentRating: boolean;
  enablePlatformReviews: boolean;
  passwordMinLength: number;
  passwordRequireUppercase: boolean;
  passwordRequireNumbers: boolean;
  passwordRequireSymbols: boolean;
}

type BooleanSetting = { [K in keyof SystemSettings]: SystemSettings[K] extends boolean ? K : never }[keyof SystemSettings];
type NumberSetting = { [K in keyof SystemSettings]: SystemSettings[K] extends number ? K : never }[keyof SystemSettings];

interface EmailStatus {
  provider: string;
  configured: boolean;
  senderEmail: string;
  senderName: string;
}

const TABS: { value: string; label: string; icon: LucideIcon }[] = [
  { value: 'general', label: 'General', icon: Globe },
  { value: 'users', label: 'Registration', icon: Users },
  { value: 'appointments', label: 'Appointments', icon: Calendar },
  { value: 'security', label: 'Security', icon: Shield },
  { value: 'email', label: 'Email', icon: Mail },
];

/** The form state, shared with the field components below */
const SettingsForm = createContext<{
  settings: SystemSettings;
  update: <K extends keyof SystemSettings>(field: K, value: SystemSettings[K]) => void;
} | null>(null);
const useSettingsForm = () => useContext(SettingsForm)!;

/** A labelled on/off switch for one boolean setting */
const ToggleRow = ({ field, label, hint }: { field: BooleanSetting; label: string; hint?: string }) => {
  const { settings, update } = useSettingsForm();
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="space-y-0.5">
        <Label htmlFor={field}>{label}</Label>
        {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      </div>
      <Switch id={field} checked={settings[field]} onCheckedChange={(checked) => update(field, checked)} />
    </div>
  );
};

/** A labelled number input for one numeric setting */
const NumberField = ({ field, label, min, max, hint }: { field: NumberSetting; label: string; min: number; max: number; hint?: string }) => {
  const { settings, update } = useSettingsForm();
  return (
    <div className="space-y-2">
      <Label htmlFor={field}>{label}</Label>
      <Input
        id={field}
        type="number"
        min={min}
        max={max}
        value={settings[field]}
        onChange={(e) => update(field, Number(e.target.value))}
      />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
};

const Section = ({ title, description, children }: { title: string; description: string; children: React.ReactNode }) => (
  <Card>
    <CardHeader>
      <CardTitle>{title}</CardTitle>
      <CardDescription>{description}</CardDescription>
    </CardHeader>
    <CardContent className="space-y-4">{children}</CardContent>
  </Card>
);

const AdminSettings: React.FC = () => {
  const [isSaving, setIsSaving] = useState(false);
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [hasChanges, setHasChanges] = useState(false);
  const [emailStatus, setEmailStatus] = useState<EmailStatus | null>(null);
  const [isSendingTest, setIsSendingTest] = useState(false);

  useEffect(() => {
    apiFetch<{ settings: SystemSettings }>('/api/admin/settings')
      .then((response) => setSettings(response.settings))
      .catch((error) => toast.error('Failed to load settings', { description: error.message }));
    apiFetch<EmailStatus>('/api/admin/email/status')
      .then(setEmailStatus)
      .catch(() => setEmailStatus(null));
  }, []);

  const update = <K extends keyof SystemSettings>(field: K, value: SystemSettings[K]) => {
    setSettings((current) => current && { ...current, [field]: value });
    setHasChanges(true);
  };

  const handleSave = async () => {
    if (!settings) return;
    setIsSaving(true);
    try {
      const response = await apiFetch<{ settings: SystemSettings }>('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(settings)
      });
      setSettings(response.settings);
      setHasChanges(false);
      clearPublicSettingsCache();
      toast.success('Settings saved');
    } catch (error: any) {
      toast.error('Failed to save settings', { description: error.message });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSendTestEmail = async () => {
    setIsSendingTest(true);
    try {
      const response = await apiFetch<{ message: string }>('/api/admin/email/test', { method: 'POST' });
      toast.success('Test email sent', { description: response.message });
    } catch (error: any) {
      toast.error('Test email failed', { description: error.message });
    } finally {
      setIsSendingTest(false);
    }
  };

  if (!settings) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <RefreshCw className="h-12 w-12 animate-spin mx-auto text-primary" />
          <p className="text-muted-foreground">Loading settings...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-4 lg:p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
        >
          <div className="flex items-center space-x-3">
            <div className="p-3 rounded-xl" style={{ backgroundColor: '#30C4D8' }}>
              <Settings className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl lg:text-3xl font-bold">System Settings</h1>
              <p className="text-muted-foreground">Manage your healthcare platform configuration</p>
            </div>
          </div>
          {hasChanges && (
            <Badge variant="secondary" className="w-fit gap-1">
              <AlertCircle className="h-3 w-3" />
              Unsaved Changes
            </Badge>
          )}
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
          <SettingsForm.Provider value={{ settings, update }}>
          <Tabs defaultValue="general" className="space-y-6">
            <TabsList className="grid w-full grid-cols-5 h-auto p-1 gap-1">
              {TABS.map(({ value, label, icon: Icon }) => (
                <TabsTrigger key={value} value={value} className="flex items-center gap-2 p-2 text-xs md:text-sm">
                  <Icon className="h-4 w-4" />
                  <span className="hidden sm:inline">{label}</span>
                </TabsTrigger>
              ))}
            </TabsList>

            <TabsContent value="general" className="space-y-6">
              <Section title="Contact Details" description="Shown on the Contact page. Contact form messages are sent to the support email.">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="supportEmail">Support Email</Label>
                    <Input
                      id="supportEmail"
                      type="email"
                      value={settings.supportEmail}
                      onChange={(e) => update('supportEmail', e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="supportPhone">Support Phone</Label>
                    <Input
                      id="supportPhone"
                      type="tel"
                      value={settings.supportPhone}
                      onChange={(e) => update('supportPhone', e.target.value)}
                    />
                  </div>
                </div>
              </Section>
            </TabsContent>

            <TabsContent value="users" className="space-y-6">
              <Section title="Registration" description="Control who can create new accounts">
                <ToggleRow field="allowUserRegistration" label="Allow Patient Registration" hint="New patients can sign up" />
                <ToggleRow field="allowDoctorRegistration" label="Allow Doctor Registration" hint="New doctors can apply for accounts" />
              </Section>

              <Section title="Doctor Approval" description="How new doctor accounts are verified">
                <ToggleRow
                  field="autoApproveDoctors"
                  label="Auto-Approve Doctors"
                  hint="Approve doctors as soon as they complete their profile, without manual review"
                />
                <NumberField
                  field="doctorVerificationDays"
                  label="Profile Completion Period (days)"
                  min={1}
                  max={30}
                  hint="Doctors who do not complete their profile in this time are warned and then removed"
                />
              </Section>
            </TabsContent>

            <TabsContent value="appointments" className="space-y-6">
              <Section title="Booking Rules" description="Limits applied when patients book or cancel">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <NumberField field="maxAppointmentsPerPatientPerDay" label="Max Appointments Per Patient / Day" min={1} max={10} />
                  <NumberField
                    field="appointmentCancellationHours"
                    label="Cancellation Deadline (hours before)"
                    min={0}
                    max={72}
                    hint="Patients cannot cancel a confirmed appointment inside this window"
                  />
                </div>
              </Section>

              <Section title="Reviews" description="Feedback features on the platform">
                <ToggleRow field="enableAppointmentRating" label="Appointment Ratings" hint="Patients can rate doctors after a completed appointment" />
                <ToggleRow field="enablePlatformReviews" label="Platform Reviews" hint="Users can post reviews of CareAI on the home page" />
              </Section>
            </TabsContent>

            <TabsContent value="security" className="space-y-6">
              <Section title="Password Requirements" description="Applied on sign up, password change and admin creation">
                <NumberField field="passwordMinLength" label="Minimum Password Length" min={6} max={32} />
                <Separator />
                <ToggleRow field="passwordRequireUppercase" label="Require Uppercase Letters" />
                <ToggleRow field="passwordRequireNumbers" label="Require Numbers" />
                <ToggleRow field="passwordRequireSymbols" label="Require Symbols" />
              </Section>
            </TabsContent>

            <TabsContent value="email" className="space-y-6">
              <Section title="Email Delivery" description="All emails (OTP, notifications, video consultation) are sent through Brevo">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Status</Label>
                    <p className="text-sm text-muted-foreground">{emailStatus?.provider || 'Brevo'}</p>
                  </div>
                  {emailStatus?.configured ? (
                    <Badge className="bg-green-600 hover:bg-green-600">
                      <CheckCircle2 className="h-3 w-3 mr-1" /> Configured
                    </Badge>
                  ) : (
                    <Badge variant="destructive">
                      <AlertCircle className="h-3 w-3 mr-1" /> Not configured
                    </Badge>
                  )}
                </div>

                <Separator />

                <div className="space-y-0.5">
                  <Label>Sender</Label>
                  <p className="text-sm text-muted-foreground">
                    {emailStatus?.senderEmail ? `${emailStatus.senderName} <${emailStatus.senderEmail}>` : 'Not set'}
                  </p>
                </div>

                <p className="text-xs text-muted-foreground">
                  The Brevo API key and sender are set on the server in careai_backend/.env
                  (BREVO_API_KEY, BREVO_SENDER_EMAIL, BREVO_SENDER_NAME).
                </p>

                <Button variant="outline" onClick={handleSendTestEmail} disabled={!emailStatus?.configured || isSendingTest}>
                  {isSendingTest ? <RefreshCw className="h-4 w-4 mr-2 animate-spin" /> : <Mail className="h-4 w-4 mr-2" />}
                  Send test email to me
                </Button>
              </Section>
            </TabsContent>
          </Tabs>
          </SettingsForm.Provider>

          {/* Save bar */}
          <div className="sticky bottom-0 bg-background border-t pt-4 pb-2 mt-6">
            <div className="flex items-center justify-between">
              <div className="text-sm text-muted-foreground">
                {hasChanges ? 'You have unsaved changes' : 'All changes saved'}
              </div>
              <Button
                size="lg"
                onClick={handleSave}
                disabled={isSaving || !hasChanges}
                style={{ backgroundColor: hasChanges ? '#30C4D8' : undefined }}
              >
                {isSaving ? <RefreshCw className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                {isSaving ? 'Saving...' : 'Save All Changes'}
              </Button>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default AdminSettings;
