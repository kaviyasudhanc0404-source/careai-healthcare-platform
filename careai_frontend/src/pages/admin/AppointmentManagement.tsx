import React, { useState } from 'react';
import { format, isSameDay, isToday } from 'date-fns';
import { useSeen } from '@/hooks/useAdminPage';
import { useLoad } from '@/hooks/useLoad';
import { downloadCsv } from '@/lib/download';
import { send } from '@/lib/send';
import { BrandLoader } from '@/components/brand/Logo';
import { doctorName } from '@/components/doctors/doctor';
import { Calendar, Download, Trash2 } from '@/components/icons';
import { EmptyState, Facts, PageHeader, Paged, StatusPill } from '@/components/kit';
import { confirmAction } from '@/components/kit/confirm';
import { Choice, Field } from '@/components/kit/form';
import { to12h } from '@/components/patient/useBooking';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import VisitFilters from '@/components/visits/VisitFilters';
import { byLatest, dayName, doctorOf, patientOf, startsAt, VISIT_KIND, type Visit } from '@/components/visits/visit';

type Tab = 'all' | 'today' | 'upcoming' | 'completed' | 'cancelled';
const STATUSES = [
  { value: 'pending', label: 'Waiting for the doctor' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'completed', label: 'Finished' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'declined', label: 'Declined' },
];
const IN_TAB: Record<Tab, (visit: Visit) => boolean> = {
  all: () => true,
  today: (visit) => isToday(startsAt(visit)),
  upcoming: (visit) => ['pending', 'confirmed'].includes(visit.status) && startsAt(visit) >= new Date(),
  completed: ({ status }) => status === 'completed',
  cancelled: ({ status }) => ['cancelled', 'declined'].includes(status),
};
const LABELS: Record<Tab, string> = { all: 'All', today: 'Today', upcoming: 'Upcoming', completed: 'Finished', cancelled: 'Cancelled' };

const AppointmentManagement: React.FC = () => {
  useSeen('appointments');
  const { data, reload, failed } = useLoad<{ appointments: Visit[] }>('/api/admin/appointments');
  const [tab, setTab] = useState<Tab>('all');
  const [search, setSearch] = useState('');
  const [day, setDay] = useState<Date>();
  const [open, setOpen] = useState<Visit | null>(null);

  const visits = data?.appointments ?? [];
  const shown = visits
    .filter((visit) => {
      const doctor = doctorOf(visit);
      return IN_TAB[tab](visit) && (!day || isSameDay(startsAt(visit), day)) && `${patientOf(visit).name} ${doctor.name} ${doctor.specialization}`.toLowerCase().includes(search.trim().toLowerCase());
    })
    .sort(byLatest);
  const done = () => {
    setOpen(null);
    reload();
  };
  const download = () =>
    downloadCsv('appointments', shown.map((visit) => ({
      Date: format(startsAt(visit), 'yyyy-MM-dd'), Time: visit.preferredTime, Patient: patientOf(visit).name, Doctor: doctorOf(visit).name,
      Specialty: doctorOf(visit).specialization, Type: VISIT_KIND[visit.consultationType]?.label, Status: visit.status,
    })));

  return (
    <>
      <PageHeader title="Appointments" actions={<Button variant="outline" onClick={download} disabled={!shown.length}><Download />Download list</Button>} />
      <VisitFilters<Tab>
        tabs={(Object.keys(LABELS) as Tab[]).map((value) => ({ value, label: LABELS[value], count: visits.filter(IN_TAB[value]).length }))}
        tab={tab} onTab={setTab} search={search} onSearch={setSearch} placeholder="Search patient or doctor" day={day} onDay={setDay}
      />
      {!data && !failed ? <BrandLoader label="Loading appointments" /> : !shown.length ? (
        <EmptyState icon={Calendar} title={visits.length ? 'Nothing matches' : 'No bookings yet'} />
      ) : (
        <div className="overflow-hidden rounded-panel border bg-card">
          <Paged items={shown}>
            {(visit) => {
              const kind = VISIT_KIND[visit.consultationType] ?? VISIT_KIND.video;
              return (
                <button key={visit._id} type="button" onClick={() => setOpen(visit)} className="grid w-full grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 border-b p-4 text-left transition-colors last:border-0 hover:bg-mist-50 sm:grid-cols-[9.5rem_1fr_1fr_auto] sm:px-5">
                  <span className="max-sm:order-3 max-sm:text-sm"><span className="font-semibold max-sm:font-medium">{dayName(startsAt(visit))}</span><span className="text-muted-foreground max-sm:before:content-[',_'] sm:block sm:text-sm">{to12h(visit.preferredTime)}</span></span>
                  <span className="truncate font-semibold max-sm:order-1">{patientOf(visit).name}</span>
                  <span className="min-w-0 max-sm:order-4 max-sm:text-right"><span className="block truncate max-sm:text-sm">{doctorName(doctorOf(visit).name)}</span><span className="flex items-center gap-1.5 text-sm text-muted-foreground max-sm:hidden"><kind.icon className="h-4 w-4" />{kind.label}</span></span>
                  <StatusPill status={visit.status} className="max-sm:order-2 max-sm:justify-self-end sm:w-28 sm:justify-center" />
                </button>
              );
            }}
          </Paged>
        </div>
      )}
      {open && <VisitSheet visit={open} onClose={() => setOpen(null)} onDone={done} />}
    </>
  );
};

const VisitSheet: React.FC<{ visit: Visit; onClose: () => void; onDone: () => void }> = ({ visit, onClose, onDone }) => {
  const [status, setStatus] = useState<string>(visit.status);
  const patient = patientOf(visit);
  const doctor = doctorOf(visit);

  const save = async () => {
    if (await send('PUT', `/api/admin/appointments/${visit._id}/status`, 'Status changed', { status })) onDone();
  };
  const remove = async () => {
    const ok = await confirmAction({ title: 'Delete this appointment?', text: 'It disappears for the patient and the doctor, and neither is told. To call it off, set the status to Cancelled instead.', action: 'Delete appointment' });
    if (ok && (await send('DELETE', `/api/admin/appointments/${visit._id}`, 'Appointment deleted'))) onDone();
  };

  return (
    <Sheet open onOpenChange={(next) => !next && onClose()} title="Appointment" className="max-w-lg">
      <div className="space-y-6 p-5">
        <div><h2 className="text-3xl font-bold">{dayName(startsAt(visit))}, {to12h(visit.preferredTime)}</h2><StatusPill status={visit.status} className="mt-2.5" /></div>
        <Facts
          items={[
            ['Patient', patient.name], ['Doctor', doctorName(doctor.name)], ['Patient email', patient.email], ['Specialty', doctor.specialization],
            ['Kind of visit', VISIT_KIND[visit.consultationType]?.label], ['Booked on', visit.createdAt && format(new Date(visit.createdAt), 'd MMM yyyy')],
            ['Reason given', visit.declineReason],
          ]}
        />
        <div className="flex items-end gap-2 border-t pt-5">
          <Field label="Status" className="flex-1"><Choice value={status} onChange={setStatus} options={STATUSES} /></Field>
          <Button className="h-12" onClick={save} disabled={status === visit.status}>Change</Button>
        </div>
        <Button variant="ghost" className="-ml-3 text-destructive" onClick={remove}><Trash2 />Delete appointment</Button>
      </div>
    </Sheet>
  );
};

export default AppointmentManagement;
