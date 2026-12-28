import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { isToday } from 'date-fns';
import { useAuth } from '@/contexts/AuthContext';
import { apiFetch } from '@/lib/api';
import { greeting } from '@/lib/person';
import { ASSISTANT, NalanMark } from '@/components/brand/Logo';
import { DoctorApprovalStatus, type ApprovalState } from '@/components/DoctorApprovalStatus';
import { doctorName, rupees } from '@/components/doctors/doctor';
import { ArrowRight, Calendar, CheckCircle, Rupee, UserCheck, Users } from '@/components/icons';
import { EmptyState, MoreLink, Notched, PageHeader, Panel, StatStrip } from '@/components/kit';
import { Button } from '@/components/ui/button';
import NextVisit from '@/components/visits/NextVisit';
import VisitRow from '@/components/visits/VisitRow';
import { bySoonest, patientOf, startsAt, useVisits, VISIT_KIND, visitAction, type Visit } from '@/components/visits/visit';

const DoctorDashboard: React.FC = () => {
  const { user } = useAuth();
  const { visits, reload } = useVisits('doctor');
  const [profile, setProfile] = useState<(ApprovalState & { fee?: number }) | null>(null);
  const [busy, setBusy] = useState('');
  useEffect(() => {
    apiFetch<{ doctor: typeof profile }>('/api/doctors/profile').then(({ doctor }) => setProfile(doctor)).catch(() => undefined);
  }, []);

  const all = visits ?? [];
  const having = (...statuses: Visit['status'][]) => all.filter(({ status }) => statuses.includes(status));
  const finished = having('completed');
  const requests = having('pending').filter((visit) => startsAt(visit).getTime() > Date.now()).sort(bySoonest);
  const confirmed = having('confirmed').sort(bySoonest);
  // The current half hour still counts as next, so a running call can be reopened
  const next = confirmed.find((visit) => startsAt(visit).getTime() + 30 * 60_000 > Date.now());
  const today = confirmed.filter((visit) => isToday(startsAt(visit)));
  const patients = new Set(having('confirmed', 'completed').map((visit) => visit.patient?._id || visit.patientEmail || patientOf(visit).name));

  const accept = async (visit: Visit) => {
    setBusy(visit._id);
    if (await visitAction(visit._id, 'accept', `Confirmed. ${patientOf(visit).name} has been told.`)) await reload();
    setBusy('');
  };

  return (
    <>
      <PageHeader title={greeting(doctorName(user?.name))} />
      {profile && <DoctorApprovalStatus {...profile} />}

      <div className="mb-4 grid gap-4 sm:mb-5 sm:gap-5 lg:grid-cols-12">
        <NextVisit
          className="lg:col-span-7"
          loading={!visits}
          visit={next}
          person={next && patientOf(next)}
          href="/doctor/appointments"
          empty={
            <>
              <div><p className="font-display text-4xl font-bold leading-none tracking-tight sm:text-5xl">No visit planned</p><p className="mt-3 max-w-sm text-ink-foreground/75">Patients book from the hours you share.</p></div>
              <Button asChild variant="spark" size="lg" className="self-start"><Link to="/doctor/availability">Check your hours<ArrowRight /></Link></Button>
            </>
          }
        />
        <Panel title="Today" action={<MoreLink to="/doctor/appointments">Calendar</MoreLink>} className="lg:col-span-5">
          {today.length ? (
            <ol className="relative space-y-5 before:absolute before:inset-y-2 before:left-[5px] before:w-0.5 before:bg-border">
              {today.map((visit) => {
                const start = startsAt(visit);
                return (
                  <li key={visit._id} className="relative pl-7">
                    <span className={`absolute left-0 top-1.5 h-3 w-3 rounded-full ring-4 ring-card ${visit === next ? 'bg-spark' : 'bg-cobalt-400'}`} />
                    <p className="flex justify-between gap-3"><span className="truncate font-semibold">{patientOf(visit).name}</span><time className="shrink-0 tabular-nums">{start.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</time></p>
                    <p className="truncate text-sm text-muted-foreground">{visit.symptoms || VISIT_KIND[visit.consultationType]?.label}</p>
                  </li>
                );
              })}
            </ol>
          ) : <EmptyState icon={Calendar} title="Nothing today" className="py-8" />}
        </Panel>
      </div>

      <StatStrip
        loading={!visits}
        className="!mb-4 sm:!mb-5"
        stats={[
          { label: 'Waiting for you', value: requests.length, icon: UserCheck, tone: 'wait' },
          { label: 'Your patients', value: patients.size, icon: Users },
          { label: 'Finished visits', value: finished.length, icon: CheckCircle, tone: 'good' },
          { label: 'Fees earned', value: rupees(finished.length * (profile?.fee ?? 0)), icon: Rupee, hint: 'Finished visits at your current fee' },
        ]}
      />

      <div className="grid items-start gap-4 sm:gap-5 lg:grid-cols-12">
        <Panel title="New requests" action={<MoreLink to="/doctor/patients">All requests</MoreLink>} className="lg:col-span-7">
          {requests.length ? (
            <ul className="divide-y">
              {requests.slice(0, 4).map((visit) => (
                <VisitRow key={visit._id} visit={visit} person={patientOf(visit)} line={visit.symptoms} end={<Button size="sm" disabled={busy === visit._id} onClick={() => accept(visit)}>Accept</Button>} />
              ))}
            </ul>
          ) : <EmptyState icon={UserCheck} title="You have answered everyone" className="py-6" />}
        </Panel>
        <Link to="/doctor/symptom-checker" className="block rounded-panel transition-transform duration-300 hover:-translate-y-1 lg:col-span-5">
          <Notched wrapClassName="h-full" className="flex min-h-52 flex-col justify-between gap-6 bg-aqua-100 p-7">
            <NalanMark className="h-20 w-20" />
            <span><span className="block font-display text-2xl font-bold">Think it through with {ASSISTANT}</span><span className="mt-1 block text-muted-foreground">Your booked patients, their reports and any clinical question.</span></span>
          </Notched>
        </Link>
      </div>
    </>
  );
};

export default DoctorDashboard;
