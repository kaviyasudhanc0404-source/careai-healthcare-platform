import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { format, isSameDay, parseISO } from 'date-fns';
import { toast } from 'sonner';
import { useBusy } from '@/hooks/useBusy';
import { apiFetch } from '@/lib/api';
import AppointmentChat from '@/components/AppointmentChat';
import { BrandLoader } from '@/components/brand/Logo';
import { Calendar, CheckCircle, Mail, Video } from '@/components/icons';
import { EmptyState, PageHeader } from '@/components/kit';
import { confirmAction } from '@/components/kit/confirm';
import { CodeInput, Field, ResendCode } from '@/components/kit/form';
import { to12h } from '@/components/patient/useBooking';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import VisitCard, { ChatButton } from '@/components/visits/VisitCard';
import VisitFilters, { DayPick } from '@/components/visits/VisitFilters';
import { byLatest, bySoonest, dayName, patientOf, startsAt, useUnreadCounts, useVisits, visitAction, type Visit } from '@/components/visits/visit';

type Tab = 'confirmed' | 'completed' | 'cancelled';
const GRACE_MS = 24 * 60 * 60 * 1000;

/** A confirmed visit nobody completed counts as missed 24 hours after its start */
const missed = (visit: Visit) => visit.status === 'confirmed' && Date.now() > startsAt(visit).getTime() + GRACE_MS;
const tabOf = (visit: Visit) => (missed(visit) ? 'cancelled' : visit.status);

const DoctorAppointments: React.FC = () => {
  const navigate = useNavigate();
  const { visits, reload } = useVisits('doctor');
  const { counts, refresh } = useUnreadCounts();
  const [tab, setTab] = useState<Tab>('confirmed');
  const [search, setSearch] = useState('');
  const [day, setDay] = useState<Date>();
  const [open, setOpen] = useState<{ kind: 'chat' | 'finish' | 'move'; visit: Visit } | null>(null);
  const close = () => setOpen(null);

  const all = visits ?? [];
  const count = (name: Tab) => all.filter((visit) => tabOf(visit) === name).length;
  const shown = all
    .filter((visit) => tabOf(visit) === tab && (!day || isSameDay(startsAt(visit), day)) && patientOf(visit).name.toLowerCase().includes(search.trim().toLowerCase()))
    .sort(tab === 'confirmed' ? bySoonest : byLatest);

  const cancel = async (visit: Visit) => {
    const ok = await confirmAction({ title: 'Cancel this appointment?', text: `${patientOf(visit).name} will be told.`, action: 'Cancel appointment' });
    if (ok && (await visitAction(visit._id, 'cancel', 'Appointment cancelled'))) reload();
  };

  return (
    <>
      <PageHeader title="Appointments" />
      <VisitFilters<Tab>
        tabs={[
          { value: 'confirmed', label: 'Upcoming', count: count('confirmed') },
          { value: 'completed', label: 'Finished', count: count('completed') },
          { value: 'cancelled', label: 'Cancelled', count: count('cancelled') },
        ]}
        tab={tab} onTab={setTab} search={search} onSearch={setSearch} placeholder="Search patients" day={day} onDay={setDay}
      />
      {!visits ? <BrandLoader label="Loading appointments" /> : !shown.length ? (
        <EmptyState
          icon={Calendar}
          title={search || day ? 'Nothing matches' : tab === 'confirmed' ? 'Nothing on the calendar' : 'Nothing here yet'}
          text={tab === 'confirmed' && !search && !day ? 'Requests you accept appear here.' : undefined}
          action={tab === 'confirmed' && !search && !day && <Button onClick={() => navigate('/doctor/patients')}>See requests</Button>}
        />
      ) : (
        <div className="space-y-3">
          {shown.map((visit) => {
            const patient = patientOf(visit);
            return (
              <VisitCard
                key={visit._id}
                visit={visit}
                status={tabOf(visit)}
                person={{ name: patient.name, avatar: patient.avatar, line: [patient.age && `${patient.age} years`, patient.phone].filter(Boolean).join(', ') }}
                facts={[
                  ['Symptoms', visit.symptoms],
                  ['Notes', visit.notes],
                  ['Email', patient.email],
                  ['Reason', missed(visit) ? 'The visit was not completed in time' : tab === 'cancelled' && visit.declineReason],
                ]}
                actions={tab === 'confirmed' ? (
                  <>
                    {visit.consultationType === 'video'
                      ? <Button size="sm" onClick={() => navigate(`/video-consultation/${visit._id}`)}><Video />Join call</Button>
                      : <Button size="sm" onClick={() => setOpen({ kind: 'finish', visit })}><CheckCircle />Finish visit</Button>}
                    <ChatButton unread={counts[visit._id]} onClick={() => setOpen({ kind: 'chat', visit })} />
                  </>
                ) : tab === 'completed' && visit.consultationType === 'video' && <Button size="sm" variant="outline" onClick={() => navigate(`/video-consultation/summary/${visit._id}`)}>Call summary</Button>}
                moreActions={tab === 'confirmed' && (
                  <>
                    <Button size="sm" variant="outline" onClick={() => setOpen({ kind: 'move', visit })}>Move</Button>
                    <Button size="sm" variant="outline" className="text-destructive" onClick={() => cancel(visit)}>Cancel</Button>
                  </>
                )}
              />
            );
          })}
        </div>
      )}
      {open?.kind === 'chat' && <AppointmentChat appointmentId={open.visit._id} name={patientOf(open.visit).name} onClose={() => { close(); refresh(); }} />}
      {open?.kind === 'finish' && <FinishDialog visit={open.visit} onClose={close} onDone={reload} />}
      {open?.kind === 'move' && <MoveDialog visit={open.visit} onClose={close} onDone={reload} />}
    </>
  );
};

interface VisitDialogProps {
  visit: Visit;
  onClose: () => void;
  onDone: () => void;
}

/** The patient reads out a code sent to their email, which proves the visit took place */
const FinishDialog: React.FC<VisitDialogProps> = ({ visit, onClose, onDone }) => {
  const [sentTo, setSentTo] = useState('');
  const [code, setCode] = useState('');
  const { busy, run } = useBusy();

  const send = () => run(async () => {
    const res = await apiFetch<{ message: string; email: string; otp?: string; emailSent?: boolean }>(`/api/appointments/${visit._id}/generate-otp`, { method: 'POST' });
    setSentTo(res.email);
    if (res.emailSent) toast.success(res.message);
    else toast.warning(res.otp ? `The email could not be sent. The code is ${res.otp}` : 'The email could not be sent', { duration: 15_000 });
  });
  const verify = () => run(async () => {
    await apiFetch(`/api/appointments/${visit._id}/verify-otp`, { method: 'POST', body: JSON.stringify({ otp: code }) });
    toast.success('Visit finished');
    onDone();
    onClose();
  });

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-md">
        <DialogTitle>Finish the visit with {patientOf(visit).name}</DialogTitle>
        <DialogDescription>{sentTo ? `We sent a 6-digit code to ${sentTo}. Ask the patient to read it to you.` : 'We email the patient a code. They read it to you to confirm the visit took place.'}</DialogDescription>
        {sentTo ? (
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); verify(); }}>
            <Field label="Code from the patient">
              <CodeInput value={code} onChange={setCode} />
            </Field>
            <div className="flex items-center gap-2">
              <ResendCode onResend={send} disabled={busy} />
              <Button type="submit" className="flex-1" disabled={busy || code.length !== 6}>Finish visit</Button>
            </div>
          </form>
        ) : <Button size="lg" onClick={send} disabled={busy}><Mail />{busy ? 'Sending' : 'Email the code'}</Button>}
      </DialogContent>
    </Dialog>
  );
};

const MoveDialog: React.FC<VisitDialogProps> = ({ visit, onClose, onDone }) => {
  const [date, setDate] = useState<Date | undefined>(parseISO(visit.preferredDate));
  const [time, setTime] = useState(visit.preferredTime);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!date) return;
    try {
      await apiFetch(`/api/appointments/${visit._id}`, { method: 'PATCH', body: JSON.stringify({ preferredDate: format(date, 'yyyy-MM-dd'), preferredTime: time }) });
      toast.success('Appointment moved');
      onDone();
      onClose();
    } catch (error) {
      toast.error('Could not move the appointment', { description: (error as Error).message });
    }
  };

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-md">
        <DialogTitle>Move this appointment</DialogTitle>
        <DialogDescription>{patientOf(visit).name}. Now: {dayName(startsAt(visit))}, {to12h(visit.preferredTime)}</DialogDescription>
        <form onSubmit={save} className="space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2"><span className="text-sm font-semibold">New day</span><DayPick value={date} onChange={setDate} placeholder="Pick a day" disabled={{ before: new Date() }} className="h-12 w-full" /></div>
            <Field label="New time"><Input type="time" value={time} onChange={(e) => setTime(e.target.value)} required /></Field>
          </div>
          <Button type="submit" className="w-full" disabled={!date || !time}>Move appointment</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default DoctorAppointments;
