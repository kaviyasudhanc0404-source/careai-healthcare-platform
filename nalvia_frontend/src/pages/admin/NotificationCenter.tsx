import React, { useMemo, useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useLoad } from '@/hooks/useLoad';
import { apiFetch } from '@/lib/api';
import { send } from '@/lib/send';
import { BrandLoader } from '@/components/brand/Logo';
import { AlertTriangle, Bell, Check, CheckCircle, Info, Megaphone, Send, Trash2, type IconType } from '@/components/icons';
import { EmptyState, Facts, IconTile, PageHeader, Paged, Panel, SearchField, Segmented, type Tone } from '@/components/kit';
import { confirmAction } from '@/components/kit/confirm';
import { Field } from '@/components/kit/form';
import Scroller from '@/components/kit/Scroller';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet } from '@/components/ui/sheet';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';

type Kind = 'info' | 'success' | 'warning' | 'alert';
type Audience = 'all' | 'patients' | 'doctors' | 'individual';
interface Notice {
  _id: string; title: string; message: string; type: Kind; targetAudience: Audience; sentDate: string; recipients: number;
  emailSent?: boolean; emailStatus?: { success: number; failed: number };
}
interface Person { _id: string; name: string; email: string; specialization?: string }

const KINDS: { value: Kind; label: string; icon: IconType; tone: Tone }[] = [
  { value: 'info', label: 'News', icon: Info, tone: 'brand' },
  { value: 'success', label: 'Good news', icon: CheckCircle, tone: 'good' },
  { value: 'warning', label: 'Heads-up', icon: AlertTriangle, tone: 'wait' },
  { value: 'alert', label: 'Urgent', icon: AlertTriangle, tone: 'bad' },
];
const AUDIENCES: { value: Audience; label: string }[] = [
  { value: 'all', label: 'Everyone' }, { value: 'patients', label: 'Patients' }, { value: 'doctors', label: 'Doctors' }, { value: 'individual', label: 'Chosen people' },
];
const EMPTY = { title: '', message: '', type: 'info' as Kind, targetAudience: 'all' as Audience, sendEmail: false };
const MAX = 500;

const kindOf = (notice: Notice) => KINDS.find(({ value }) => value === notice.type) ?? KINDS[0];
const audienceOf = (notice: Notice) => AUDIENCES.find(({ value }) => value === notice.targetAudience)?.label ?? 'Everyone';
const reachOf = ({ recipients }: Notice) => `${recipients} ${recipients === 1 ? 'person' : 'people'}`;
const sentOf = ({ sentDate }: Notice) => formatDistanceToNow(new Date(sentDate), { addSuffix: true });
const emailsOf = ({ emailStatus }: Pick<Notice, 'emailStatus'>) => `${emailStatus?.success ?? 0} emails sent${emailStatus?.failed ? `, ${emailStatus.failed} failed` : ''}`;

const NotificationCenter: React.FC = () => {
  const { data, reload, failed } = useLoad<{ notifications: Notice[] }>('/api/notifications/all');
  const sent = data?.notifications ?? [];
  const [open, setOpen] = useState<Notice | null>(null);

  const remove = async (notice: Notice) => {
    const ok = await confirmAction({ title: 'Delete this notice?', text: 'It also disappears for the people who received it.', action: 'Delete notice' });
    if (!ok || !(await send('DELETE', `/api/notifications/${notice._id}`, 'Notice deleted'))) return;
    setOpen(null);
    reload();
  };

  return (
    <>
      <PageHeader title="Notices" description="Shown in people's notifications, and by email if you want." />
      <div className="grid items-start gap-4 sm:gap-5 lg:grid-cols-12">
        <Compose onSent={reload} />
        <Panel title="Sent" className="lg:col-span-5">
          {!data && !failed ? <BrandLoader label="Loading notices" /> : !sent.length ? <EmptyState icon={Megaphone} title="Nothing sent yet" className="py-6" /> : (
            <ul className="divide-y">
              <Paged items={sent} size={8}>
                {(notice) => {
                  const { icon, tone } = kindOf(notice);
                  return (
                    <li key={notice._id} className="relative flex gap-3 py-4 first:pt-0 last:pb-0">
                      <IconTile icon={icon} tone={tone} size="sm" />
                      <div className="min-w-0 flex-1">
                        <button type="button" onClick={() => setOpen(notice)} className="card-opener block max-w-full truncate font-semibold hover:text-primary">{notice.title}</button>
                        <p className="truncate text-sm">{notice.message}</p>
                        <p className="mt-1.5 truncate text-xs text-muted-foreground">{[audienceOf(notice), reachOf(notice), sentOf(notice)].join(', ')}</p>
                      </div>
                      <Button size="icon" variant="ghost" className="relative -mr-2 h-9 w-9 shrink-0 text-muted-foreground" onClick={() => remove(notice)} aria-label={`Delete ${notice.title}`}><Trash2 /></Button>
                    </li>
                  );
                }}
              </Paged>
            </ul>
          )}
        </Panel>
      </div>
      {open && (
        <Sheet open onOpenChange={(next) => !next && setOpen(null)} title={kindOf(open).label} className="max-w-lg">
          <div className="space-y-6 break-words p-5">
            <h2 className="text-2xl font-bold">{open.title}</h2>
            <p className="whitespace-pre-line">{open.message}</p>
            <Facts items={[['Sent to', `${audienceOf(open)}, ${reachOf(open)}`], ['Sent', sentOf(open)], ['By email', open.emailSent && emailsOf(open)]]} />
            <div className="border-t pt-5"><Button variant="ghost" className="-ml-3 text-destructive" onClick={() => remove(open)}><Trash2 />Delete notice</Button></div>
          </div>
        </Sheet>
      )}
    </>
  );
};

const Compose: React.FC<{ onSent: () => void }> = ({ onSent }) => {
  const [form, setForm] = useState(EMPTY);
  const [chosen, setChosen] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const { title, message, type, targetAudience, sendEmail } = form;
  const set = (next: Partial<typeof EMPTY>) => setForm((prev) => ({ ...prev, ...next }));
  const direct = targetAudience === 'individual';
  const kind = KINDS.find(({ value }) => value === type)!;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!direct && sendEmail) {
      const everyone = targetAudience === 'all' ? 'everyone' : `all ${targetAudience}`;
      if (!(await confirmAction({ title: `Email ${everyone}?`, text: 'Emails cannot be taken back once they are sent.', action: 'Send emails' }))) return;
    }
    setSending(true);
    try {
      const { emailSent, emailStatus } = await apiFetch<Pick<Notice, 'emailSent' | 'emailStatus'>>('/api/notifications/send', {
        method: 'POST',
        body: JSON.stringify({ ...form, title: title.trim(), message: message.trim(), specificUserIds: direct ? chosen : undefined }),
      });
      toast.success('Notice sent', { description: emailSent ? emailsOf({ emailStatus }) : undefined });
      setForm(EMPTY);
      setChosen([]);
      onSent();
    } catch (error) {
      toast.error('Notice not sent', { description: error instanceof Error ? error.message : undefined });
    } finally {
      setSending(false);
    }
  };

  return (
    <Panel title="Write a notice" className="lg:col-span-7">
      <form onSubmit={submit} className="space-y-6">
        <Segmented<Audience> label="Send to" options={AUDIENCES} value={targetAudience} onChange={(value) => set({ targetAudience: value })} />
        {direct && <PeoplePicker chosen={chosen} onChange={setChosen} />}
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Kind of notice">
          {KINDS.map(({ value, label, icon: Icon }) => (
            <Button key={value} type="button" role="radio" aria-checked={type === value} size="sm" variant={type === value ? 'default' : 'outline'} onClick={() => set({ type: value })}><Icon />{label}</Button>
          ))}
        </div>
        <Field label="Title"><Input required maxLength={120} value={title} onChange={(e) => set({ title: e.target.value })} /></Field>
        <Field label="Message" hint={`${message.length} of ${MAX}`}><Textarea required rows={5} maxLength={MAX} value={message} onChange={(e) => set({ message: e.target.value })} /></Field>
        {(title || message) && (
          <div aria-label="Preview" className="flex animate-fade-up gap-3 rounded-tile bg-muted p-4">
            <IconTile icon={kind.icon} tone={kind.tone} size="sm" />
            <div className="min-w-0"><p className="break-words font-semibold">{title || 'Title'}</p><p className="whitespace-pre-line break-words text-sm">{message}</p></div>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t pt-5">
          <label htmlFor="sendEmail" className="flex cursor-pointer items-center gap-3 font-medium"><Switch id="sendEmail" checked={sendEmail} onCheckedChange={(checked) => set({ sendEmail: checked })} />Send by email too</label>
          <Button type="submit" size="lg" disabled={sending || !title.trim() || !message.trim() || (direct && !chosen.length)}><Send />{sending ? 'Sending' : direct ? `Send to ${chosen.length}` : 'Send notice'}</Button>
        </div>
      </form>
    </Panel>
  );
};

/** Searchable list of patients and doctors with check marks */
const PeoplePicker: React.FC<{ chosen: string[]; onChange: (ids: string[]) => void }> = ({ chosen, onChange }) => {
  const { data: patients } = useLoad<{ patients: Person[] }>('/api/notifications/users/patients');
  const { data: doctors } = useLoad<{ doctors: Person[] }>('/api/notifications/users/doctors');
  const [search, setSearch] = useState('');
  const people = useMemo(() => [
    ...(doctors?.doctors ?? []).map((person) => ({ ...person, line: person.specialization || 'Doctor' })),
    ...(patients?.patients ?? []).map((person) => ({ ...person, line: 'Patient' })),
  ], [patients, doctors]);
  const shown = people.filter(({ name, email, line }) => `${name} ${email} ${line}`.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <div className="animate-fade-up rounded-tile border p-3">
      <SearchField value={search} onChange={setSearch} placeholder="Search name, email, specialty" />
      <Scroller down wrapClassName="mt-2" className="max-h-64">
        <ul>
        {shown.map(({ _id, name, email, line }) => {
          const on = chosen.includes(_id);
          return (
            <li key={_id}>
              <button type="button" role="checkbox" aria-checked={on} onClick={() => onChange(on ? chosen.filter((id) => id !== _id) : [...chosen, _id])} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-muted">
                <span className={cn('flex h-5 w-5 shrink-0 items-center justify-center rounded-md border', on && 'border-primary bg-primary text-primary-foreground')}>{on && <Check className="h-3.5 w-3.5" />}</span>
                <span className="min-w-0 flex-1"><span className="block truncate font-medium">{name}</span><span className="block truncate text-xs text-muted-foreground">{line}, {email}</span></span>
              </button>
            </li>
          );
        })}
        {!shown.length && <li className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground"><Bell className="h-4 w-4" />{people.length ? 'Nobody matches' : 'Loading people'}</li>}
        </ul>
      </Scroller>
      <div className="mt-2 flex items-center justify-between border-t px-1 pt-2 text-sm">
        <span>{chosen.length} chosen</span>
        <span className="flex gap-1">
          <Button type="button" size="sm" variant="ghost" onClick={() => onChange([...new Set([...chosen, ...shown.map(({ _id }) => _id)])])}>Choose all shown</Button>
          <Button type="button" size="sm" variant="ghost" disabled={!chosen.length} onClick={() => onChange([])}>Clear</Button>
        </span>
      </div>
    </div>
  );
};

export default NotificationCenter;
