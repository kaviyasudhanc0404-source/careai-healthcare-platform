import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { apiFetch } from '@/lib/api';
import { ageFrom, greeting } from '@/lib/person';
import { getMissingProfileFields, getProfileCompletionPercentage } from '@/lib/profileHelper';
import { ASSISTANT, NalanMark } from '@/components/brand/Logo';
import { doctorName } from '@/components/doctors/doctor';
import { ArrowRight, Calendar, Camera, FileText, Heart, Stethoscope } from '@/components/icons';
import { EmptyState, LaunchTile, MoreLink, PageHeader, Panel, StatusPill } from '@/components/kit';
import AskBox from '@/components/site/AskBox';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import NextVisit from '@/components/visits/NextVisit';
import VisitRow from '@/components/visits/VisitRow';
import { byLatest, bySoonest, doctorOf, startsAt, useVisits } from '@/components/visits/visit';

/** A visit stays "next" for this long after its start, so a call in progress is one tap away */
const VISIT_MS = 30 * 60_000;

const PatientDashboard: React.FC = () => {
  const { user } = useAuth();
  const { visits } = useVisits('patient');
  const [profile, setProfile] = useState(user);
  useEffect(() => {
    apiFetch<{ user: typeof user }>('/api/auth/me').then((data) => data.user && setProfile(data.user)).catch(() => undefined);
  }, []);

  const all = visits ?? [];
  const planned = all.filter((visit) => startsAt(visit).getTime() + VISIT_MS > Date.now()).sort(bySoonest);
  const next = planned.find(({ status }) => status === 'confirmed');
  const others = [
    ...planned.filter((visit) => visit !== next && ['pending', 'confirmed'].includes(visit.status)),
    ...all.filter(({ status }) => status === 'completed').sort(byLatest),
  ].slice(0, 4);
  const doctor = next && doctorOf(next);

  return (
    <>
      <PageHeader title={greeting(user?.name?.split(' ')[0])} />
      <div className="grid gap-4 sm:gap-5 lg:grid-cols-12">
        <NextVisit
          className="lg:col-span-7"
          loading={!visits}
          visit={next}
          person={doctor && { name: doctorName(doctor.name), avatar: doctor.avatar, line: doctor.specialization }}
          href="/patient/appointments"
          empty={
            <>
              <div>
                <p className="font-display text-4xl font-bold leading-none tracking-tight sm:text-5xl">No visit planned</p>
                <p className="mt-3 max-w-sm text-ink-foreground/75">Pick a doctor and a free time. Visits by video or at the clinic both work.</p>
              </div>
              <Button asChild variant="spark" size="lg" className="self-start"><Link to="/patient/doctors">Find a doctor<ArrowRight /></Link></Button>
            </>
          }
        />
        <section className="flex animate-fade-up flex-col justify-between gap-8 rounded-panel bg-aqua-100 p-6 sm:p-9 lg:col-span-5">
          <div className="flex items-start gap-4">
            <NalanMark className="h-20 w-20 shrink-0" />
            <div className="pt-1"><h2 className="text-2xl font-bold">Ask {ASSISTANT}</h2><p className="mt-1 text-muted-foreground">Describe a symptom or a report in your own words.</p></div>
          </div>
          <AskBox compact />
        </section>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4 sm:mt-5 sm:gap-5 lg:grid-cols-4">
        <LaunchTile to="/patient/doctors" icon={Stethoscope} title="Doctors" text="Find one and book" />
        <LaunchTile to="/patient/skin-prediction" icon={Camera} title="Skin scan" text="Check a spot by photo" tone="bad" />
        <LaunchTile to="/patient/medical-documents" icon={FileText} title="Documents" text="Reports and results" tone="wait" />
        <LaunchTile to="/patient/health-log" icon={Heart} title="Health log" text="Everything so far" tone="good" />
      </div>

      <div className="mt-4 grid items-start gap-4 sm:mt-5 sm:gap-5 lg:grid-cols-12">
        <Panel title="Your visits" action={<MoreLink to="/patient/appointments">All visits</MoreLink>} className="lg:col-span-7">
          {others.length ? (
            <ul className="divide-y">
              {others.map((visit) => {
                const { name, avatar, specialization } = doctorOf(visit);
                return <VisitRow key={visit._id} visit={visit} person={{ name: doctorName(name), avatar }} line={specialization} end={<StatusPill status={visit.status} />} />;
              })}
            </ul>
          ) : <EmptyState icon={Calendar} title={next ? 'Nothing else planned' : 'No visits yet'} className="py-6" />}
        </Panel>
        <HealthCard profile={profile} className="lg:col-span-5" />
      </div>
    </>
  );
};

/** What a doctor or a helper needs to know first, from the patient's own profile */
const HealthCard: React.FC<{ profile: ReturnType<typeof useAuth>['user']; className?: string }> = ({ profile, className }) => {
  const missing = getMissingProfileFields(profile);
  const facts = [
    ['Blood group', profile?.bloodType],
    ['Age', ageFrom(profile?.dateOfBirth)],
    ['Allergies', profile?.allergies],
    ['Emergency contact', profile?.emergencyContact],
  ] as const;
  return (
    <Panel title="Health card" action={<MoreLink to="/patient/profile">Edit</MoreLink>} className={className}>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
        {facts.map(([label, value]) => (
          <div key={label} className="min-w-0"><dt className="text-sm text-muted-foreground">{label}</dt><dd className="mt-0.5 break-words text-lg font-semibold">{value || <span className="text-base font-normal text-muted-foreground">Not added</span>}</dd></div>
        ))}
      </dl>
      {missing.length > 0 && (
        <div className="mt-5 border-t pt-4 text-sm">
          <Progress value={getProfileCompletionPercentage(profile)} aria-label="Profile completed" className="mb-2.5 h-2" />
          Still to add: {missing.join(', ').toLowerCase()}
        </div>
      )}
    </Panel>
  );
};

export default PatientDashboard;
