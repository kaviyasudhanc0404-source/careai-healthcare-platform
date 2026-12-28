import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { format, isSameDay } from 'date-fns';
import { useLoad } from '@/hooks/useLoad';
import { downloadCsv } from '@/lib/download';
import { BrandLoader } from '@/components/brand/Logo';
import { Calendar, CheckCircle, Clock, Download, FileText, Video } from '@/components/icons';
import { EmptyState, PageHeader, StatStrip } from '@/components/kit';
import { Button } from '@/components/ui/button';
import VisitCard from '@/components/visits/VisitCard';
import VisitFilters from '@/components/visits/VisitFilters';
import { byLatest, patientOf, startsAt, useVisits, VISIT_KIND, type Visit } from '@/components/visits/visit';

interface Session {
  _id: string;
  status: string;
  duration?: number;
  actualStartTime?: string;
  actualEndTime?: string;
  chatMessages?: unknown[];
  appointment: Visit | null;
}
interface Entry { visit: Visit; status: string; minutes?: number; messages: number; session?: Session }

type Tab = 'all' | 'completed' | 'missed';
const PAST = ['completed', 'cancelled', 'no-show'];

/** Every finished visit once; a video session adds its length and chat */
const buildEntries = (visits: Visit[], sessions: Session[]): Entry[] => {
  const byVisit = new Map(sessions.filter(({ appointment }) => appointment).map((session) => [session.appointment!._id, session]));
  const ids = new Set(visits.map(({ _id }) => _id));
  const all = [...visits, ...[...byVisit.values()].filter(({ appointment }) => !ids.has(appointment!._id)).map(({ appointment }) => appointment!)];
  return all.map((visit) => {
    const session = byVisit.get(visit._id);
    const minutes = session?.duration || (session?.actualStartTime && session.actualEndTime ? Math.round((+new Date(session.actualEndTime) - +new Date(session.actualStartTime)) / 60_000) : undefined);
    const status = visit.status === 'completed' ? 'completed' : session && PAST.includes(session.status) ? session.status : visit.status;
    return { visit, session, minutes, status, messages: session?.chatMessages?.length ?? 0 };
  }).filter(({ status }) => PAST.includes(status)).sort((a, b) => byLatest(a.visit, b.visit));
};

const ConsultationLogs: React.FC = () => {
  const navigate = useNavigate();
  const { visits } = useVisits('doctor');
  const { data, failed } = useLoad<{ sessions: Session[] }>('/api/video-consultation/logs/doctor');
  const [tab, setTab] = useState<Tab>('all');
  const [search, setSearch] = useState('');
  const [day, setDay] = useState<Date>();

  const ready = visits && (data || failed);
  const entries = useMemo(() => (visits ? buildEntries(visits, data?.sessions ?? []) : []), [visits, data]);
  const inTab = (entry: Entry, name: Tab) => name === 'all' || (name === 'completed') === (entry.status === 'completed');
  const count = (name: Tab) => entries.filter((entry) => inTab(entry, name)).length;
  const shown = entries.filter((entry) =>
    inTab(entry, tab) && (!day || isSameDay(startsAt(entry.visit), day)) &&
    `${patientOf(entry.visit).name} ${entry.visit.symptoms}`.toLowerCase().includes(search.trim().toLowerCase()));

  const download = () =>
    downloadCsv('consultations', shown.map(({ visit, status, minutes }) => ({
      Date: format(startsAt(visit), 'yyyy-MM-dd'), Time: visit.preferredTime, Patient: patientOf(visit).name,
      Type: VISIT_KIND[visit.consultationType]?.label, Status: status, Minutes: minutes, Symptoms: visit.symptoms, Notes: visit.notes,
    })));

  return (
    <>
      <PageHeader title="Consultation logs" description="Visits that are over, newest first." actions={<Button variant="outline" onClick={download} disabled={!shown.length}><Download />Download list</Button>} />
      <StatStrip
        loading={!ready}
        stats={[
          { label: 'Finished', value: count('completed'), icon: CheckCircle, tone: 'good' },
          { label: 'By video', value: entries.filter(({ visit, status }) => status === 'completed' && visit.consultationType === 'video').length, icon: Video },
          { label: 'Minutes on calls', value: entries.reduce((sum, { minutes = 0 }) => sum + minutes, 0), icon: Clock, tone: 'ai' },
        ]}
      />
      <VisitFilters<Tab>
        tabs={[{ value: 'all', label: 'All', count: entries.length }, { value: 'completed', label: 'Finished', count: count('completed') }, { value: 'missed', label: 'Did not happen', count: count('missed') }]}
        tab={tab} onTab={setTab} search={search} onSearch={setSearch} placeholder="Search name or symptom" day={day} onDay={setDay}
      />
      {!ready ? <BrandLoader label="Loading logs" /> : !shown.length ? (
        <EmptyState icon={entries.length ? Calendar : FileText} title={entries.length ? 'Nothing matches' : 'No finished visits yet'} />
      ) : (
        <div className="space-y-3">
          {shown.map(({ visit, status, minutes, messages, session }) => {
            const patient = patientOf(visit);
            return (
              <VisitCard
                key={visit._id}
                visit={visit}
                status={status}
                person={{ ...patient, line: [patient.age && `${patient.age} years`, patient.email].filter(Boolean).join(', ') }}
                facts={[
                  { label: 'Symptoms', value: visit.symptoms },
                  { label: 'Patient notes', value: visit.notes },
                  { label: 'Call length', value: minutes && `${minutes} min` },
                  { label: 'Call chat', value: messages > 0 && `${messages} message${messages > 1 ? 's' : ''}` },
                ]}
                actions={session && <Button size="sm" variant="outline" onClick={() => navigate(`/video-consultation/summary/${visit._id}`)}>Call summary</Button>}
              />
            );
          })}
        </div>
      )}
    </>
  );
};

export default ConsultationLogs;
