import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { useLoad } from '@/hooks/useLoad';
import { downloadCsv } from '@/lib/download';
import { ASSISTANT, BrandLoader } from '@/components/brand/Logo';
import { doctorName } from '@/components/doctors/doctor';
import { findingsOf, kindOf, type MedicalDocument } from '@/components/documents/document';
import { Download, Heart, MessageSquare, type IconType } from '@/components/icons';
import { EmptyState, IconTile, PageHeader, SearchField, Segmented, StatusPill, type Tone } from '@/components/kit';
import { Button } from '@/components/ui/button';
import { doctorOf, startsAt, useVisits, VISIT_KIND } from '@/components/visits/visit';

type Kind = 'visit' | 'question' | 'document';
interface Entry { id: string; kind: Kind; at: Date; title: string; text?: string; status?: string; icon: IconType; tone: Tone; to: string }

const NAMES: Record<Kind, string> = { visit: 'Visits', question: 'Questions', document: 'Documents' };

/** Visits, questions to Nalan and documents on one timeline, newest first */
const HealthLog: React.FC = () => {
  const { visits } = useVisits('patient');
  const { data: chats, failed: noChats } = useLoad<{ sessions: { _id: string; title: string; createdAt?: string; updatedAt: string }[] }>('/api/rag/sessions');
  const { data: files, failed: noFiles } = useLoad<{ documents: MedicalDocument[] }>('/api/medical-documents/list');
  const [kind, setKind] = useState<Kind | 'all'>('all');
  const [search, setSearch] = useState('');
  const ready = visits && (chats || noChats) && (files || noFiles);

  const entries = useMemo<Entry[]>(() => [
    ...(visits ?? []).map((visit): Entry => {
      const { name, specialization } = doctorOf(visit);
      const { icon, label } = VISIT_KIND[visit.consultationType] ?? VISIT_KIND.video;
      return { id: visit._id, kind: 'visit', at: startsAt(visit), title: doctorName(name), text: [`${label}, ${specialization}`, visit.symptoms].filter(Boolean).join('. '), status: visit.status, icon, tone: 'brand', to: `/patient/appointments?visit=${visit._id}` };
    }),
    ...(chats?.sessions ?? []).map((chat): Entry => ({ id: chat._id, kind: 'question', at: new Date(chat.createdAt ?? chat.updatedAt), title: chat.title, text: `Asked ${ASSISTANT}`, icon: MessageSquare, tone: 'ai', to: `/patient/symptom-checker?chat=${chat._id}` })),
    ...(files?.documents ?? []).map((file): Entry => {
      const { label, icon } = kindOf(file.documentType);
      return { id: file._id, kind: 'document', at: new Date(file.uploadDate), title: file.fileName, text: [label, ...findingsOf(file.extractedData).flatMap(({ items }) => items).slice(0, 4)].join(', '), icon, tone: 'wait', to: '/patient/medical-documents' };
    }),
  ].sort((a, b) => +b.at - +a.at), [visits, chats, files]);

  const shown = entries.filter((entry) => (kind === 'all' || entry.kind === kind) && `${entry.title} ${entry.text}`.toLowerCase().includes(search.trim().toLowerCase()));
  const months = [...new Set(shown.map(({ at }) => format(at, 'MMMM yyyy')))];
  const download = () => downloadCsv('health-log', shown.map(({ at, kind, title, text, status }) => ({ Date: format(at, 'yyyy-MM-dd HH:mm'), Kind: NAMES[kind], Title: title, Details: text, Status: status })));

  return (
    <>
      <PageHeader title="Health log" description="Everything you did here, on one timeline." actions={<Button variant="outline" onClick={download} disabled={!shown.length}><Download />Download</Button>} />
      <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:justify-between">
        <Segmented<Kind | 'all'>
          label="Show" value={kind} onChange={setKind}
          options={[{ value: 'all', label: 'All', count: entries.length }, ...(Object.keys(NAMES) as Kind[]).map((value) => ({ value, label: NAMES[value], count: entries.filter((entry) => entry.kind === value).length }))]}
        />
        <SearchField value={search} onChange={setSearch} placeholder="Search your log" className="lg:w-72" />
      </div>
      {!ready ? <BrandLoader label="Gathering your log" /> : !shown.length ? (
        <EmptyState icon={Heart} title={entries.length ? 'Nothing matches' : 'Your log starts with a question or a visit'} action={!entries.length && <Button asChild><Link to="/patient/symptom-checker">Ask {ASSISTANT}</Link></Button>} />
      ) : months.map((month) => (
        <section key={month} className="mb-8 grid gap-x-8 gap-y-3 md:grid-cols-[9rem_1fr]">
          <h2 className="text-xl font-bold md:sticky md:top-24 md:self-start">{month}</h2>
          <ol className="relative space-y-2 before:absolute before:bottom-6 before:left-[1.35rem] before:top-6 before:w-0.5 before:bg-border">
            {shown.filter(({ at }) => format(at, 'MMMM yyyy') === month).map((entry) => (
              <li key={entry.id} className="relative">
                <Link to={entry.to} className="flex items-center gap-4 rounded-tile p-1 pr-4 transition-colors hover:bg-card">
                  <IconTile icon={entry.icon} tone={entry.tone} />
                  <span className="min-w-0 flex-1 py-2"><span className="block truncate font-semibold">{entry.title}</span><span className="block truncate text-sm text-muted-foreground">{entry.text}</span></span>
                  <span className="flex shrink-0 flex-col items-end gap-1.5"><time dateTime={entry.at.toISOString()} className="text-sm text-muted-foreground">{format(entry.at, 'EEE d')}</time>{entry.status && <StatusPill status={entry.status} />}</span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </>
  );
};

export default HealthLog;
