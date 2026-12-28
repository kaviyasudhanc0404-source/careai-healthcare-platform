import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useDraft } from '@/hooks/useDraft';
import { useLoad } from '@/hooks/useLoad';
import { apiFetch } from '@/lib/api';
import { BrandLoader } from '@/components/brand/Logo';
import { DAYS, type DaySchedule } from '@/components/doctors/doctor';
import { Building, Copy, Video } from '@/components/icons';
import { IconTile, PageHeader, Panel } from '@/components/kit';
import SaveBar from '@/components/kit/SaveBar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';

const WEEK = [...DAYS.slice(1), DAYS[0]].map((day) => day.toLowerCase());
const KINDS = [
  { value: 'video', label: 'Video calls', text: 'Patients join from their browser.', icon: Video },
  { value: 'in-person', label: 'Clinic visits', text: 'Patients come to your address.', icon: Building },
];
/** The bar behind a working day spans 6 am to 10 pm */
const FROM = 6 * 60;
const SPAN = 16 * 60;
const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const place = (time: string) => Math.min(100, Math.max(0, ((minutes(time) - FROM) / SPAN) * 100));

const newWeek = (): DaySchedule[] => WEEK.map((day, index) => ({ day, enabled: index < 5, start: '09:00', end: index < 5 ? '17:00' : '13:00' }));

const DoctorAvailability: React.FC = () => {
  const { data, failed } = useLoad<{ doctor: { availability?: DaySchedule[]; consultationTypes?: string[] } }>('/api/doctors/profile');
  const { values, set, commit, reset, dirty } = useDraft({ week: newWeek(), kinds: ['video', 'in-person'] });
  const [saving, setSaving] = useState(false);
  const unset = !!data && !data.doctor.availability?.length;

  useEffect(() => {
    if (!data) return;
    const saved = new Map(data.doctor.availability?.map((slot) => [slot.day.toLowerCase(), slot]));
    commit({
      week: newWeek().map((slot) => ({ ...slot, ...(saved.has(slot.day) && { enabled: saved.get(slot.day)!.enabled, start: saved.get(slot.day)!.start, end: saved.get(slot.day)!.end }) })),
      kinds: data.doctor.consultationTypes?.length ? data.doctor.consultationTypes : ['video', 'in-person'],
    });
  }, [data, commit]);

  const { week, kinds } = values;
  const change = (day: string, next: Partial<DaySchedule>) => set('week', week.map((slot) => (slot.day === day ? { ...slot, ...next } : slot)));
  const wrong = (slot: DaySchedule) => slot.enabled && (!slot.start || !slot.end || slot.start >= slot.end);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (week.some(wrong)) return void toast.error('Check your hours', { description: 'Each working day must end after it starts.' });
    if (!kinds.length) return void toast.error('Choose video calls, clinic visits or both');
    setSaving(true);
    try {
      await apiFetch('/api/doctors/profile', { method: 'PUT', body: JSON.stringify({ availability: week, consultationTypes: kinds }) });
      commit(values);
      toast.success('Hours saved');
    } catch (error) {
      toast.error('Hours not saved', { description: error instanceof Error ? error.message : undefined });
    } finally {
      setSaving(false);
    }
  };

  if (!data) return failed ? <p className="py-24 text-center text-muted-foreground">Your hours did not load. Reload the page to try again.</p> : <BrandLoader label="Loading your hours" />;
  const first = week.find(({ enabled }) => enabled);

  return (
    <>
      <PageHeader title="Your hours" description="Patients can only book inside these times." />
      <form onSubmit={save}>
        <div className="grid items-start gap-4 sm:gap-5 lg:grid-cols-12">
          <Panel
            title="Working week"
            className="lg:col-span-8"
            action={first && <Button type="button" size="sm" variant="outline" onClick={() => set('week', week.map((slot) => (slot.enabled ? { ...slot, start: first.start, end: first.end } : slot)))}><Copy /><span className="max-sm:hidden">Use <span className="capitalize">{first.day}</span>'s hours for all</span><span className="sm:hidden">Same hours</span></Button>}
          >
            <ul className="divide-y">
              {week.map((slot) => (
                <li key={slot.day} className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3 py-4 first:pt-0 last:pb-0 sm:grid-cols-[auto_6.5rem_1fr_auto]">
                  <Switch id={slot.day} checked={slot.enabled} onCheckedChange={(enabled) => change(slot.day, { enabled })} />
                  <label htmlFor={slot.day} className={cn('font-semibold capitalize', !slot.enabled && 'text-muted-foreground')}>{slot.day}</label>
                  <span aria-hidden="true" className="relative h-3 overflow-hidden rounded-[4px] bg-muted max-sm:col-span-2">
                    {slot.enabled && !wrong(slot) && <span className="absolute inset-y-0 rounded-[4px] bg-cobalt-500 transition-all duration-500" style={{ left: `${place(slot.start)}%`, right: `${100 - place(slot.end)}%` }} />}
                  </span>
                  {slot.enabled ? (
                    <span className="flex items-center gap-2 max-sm:col-span-2">
                      <Input type="time" step={300} value={slot.start} onChange={(e) => change(slot.day, { start: e.target.value })} aria-label={`${slot.day} from`} aria-invalid={wrong(slot)} className={cn('w-32 max-sm:flex-1', wrong(slot) && 'border-destructive')} />
                      <span className="text-sm text-muted-foreground">to</span>
                      <Input type="time" step={300} value={slot.end} onChange={(e) => change(slot.day, { end: e.target.value })} aria-label={`${slot.day} until`} aria-invalid={wrong(slot)} className={cn('w-32 max-sm:flex-1', wrong(slot) && 'border-destructive')} />
                    </span>
                  ) : <span className="text-sm text-muted-foreground max-sm:col-span-2 sm:w-[18.25rem]">Day off</span>}
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title="Kinds of visit" className="lg:col-span-4">
            <div className="space-y-3">
              {KINDS.map(({ value, label, text, icon }) => {
                const on = kinds.includes(value);
                return (
                  <label key={value} htmlFor={value} className={cn('flex cursor-pointer items-center gap-3 rounded-tile border p-4 transition-colors', on && 'border-cobalt-400 bg-cobalt-50')}>
                    <IconTile icon={icon} tone={on ? 'brand' : 'plain'} />
                    <span className="flex-1"><span className="block font-semibold">{label}</span><span className="block text-sm text-muted-foreground">{text}</span></span>
                    <Switch id={value} checked={on} onCheckedChange={(checked) => set('kinds', checked ? [...kinds, value] : kinds.filter((kind) => kind !== value))} />
                  </label>
                );
              })}
            </div>
          </Panel>
        </div>
        <SaveBar show={dirty || unset} saving={saving} onUndo={reset} />
      </form>
    </>
  );
};

export default DoctorAvailability;
