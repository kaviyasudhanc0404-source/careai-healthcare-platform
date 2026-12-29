import React, { ReactNode } from 'react';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { useLoad } from '@/hooks/useLoad';
import type { ExtractedMedicalData } from '@/services/ocrService';
import { Chips } from '@/components/assistant/Welcome';
import { lastUsed, type ChatSession } from '@/components/assistant/useAssistant';
import { ASSISTANT } from '@/components/brand/Logo';
import { kindOf } from '@/components/documents/document';
import Findings from '@/components/documents/Findings';
import { ArrowRight, ChevronDown, Lock } from '@/components/icons';
import { IconTile, PersonAvatar } from '@/components/kit';
import { to12h } from '@/components/patient/useBooking';
import { Button } from '@/components/ui/button';
import { dayName, startsAt, VISIT_KIND } from '@/components/visits/visit';
import type { BookedPatient } from './BookedPatients';

interface PatientRecord {
  gender?: string;
  bloodGroup?: string;
  allergies: string[];
  conditions: string[];
  medicines: string[];
  documents: { id: string; fileName: string; documentType: string; uploadDate: string; extractedData: Partial<ExtractedMedicalData> }[];
}

/** "None" and the like, which patients type into the allergy field */
const NOTHING = /^(no|none|nil|nkd?a|n\/?a|nothing|no\b.*\ballerg\w*|not known|unknown|-+)( known| so far)?\.?$/i;

interface PatientCaseProps {
  patient: NonNullable<ChatSession['patient']>;
  /** Missing when there is no current visit: then the record is closed */
  booked?: BookedPatient;
  /** Other conversations about this patient */
  chats: ChatSession[];
  onOpenChat: (id: string) => void;
  /** Before the first question: sends an example */
  onAsk?: (text: string) => void;
}

/** One booked patient at a glance: who comes when and why, what to watch out for, and what their documents say */
const PatientCase: React.FC<PatientCaseProps> = ({ patient, booked, chats, onOpenChat, onAsk }) => {
  const { data, failed, reload } = useLoad<{ patient: BookedPatient; record: PatientRecord }>(booked ? `/api/doctor-rag/patients/${patient.id}` : null);
  const record = data?.record;
  const age = data?.patient.age ?? booked?.age;
  const about = [age !== undefined && `${age} years`, record?.gender, record?.bloodGroup && `blood group ${record.bloodGroup}`].filter(Boolean).join(', ');
  const { icon: Kind } = VISIT_KIND[booked?.visit.consultationType ?? ''] ?? VISIT_KIND.video;

  const earlier = chats.length > 0 && (
    <Part title={`Earlier with ${ASSISTANT}`}>
      {chats.slice(0, 3).map((chat) => (
        <button key={chat._id} type="button" onClick={() => onOpenChat(chat._id)} className="group flex w-full items-center gap-3 rounded-panel border bg-card px-5 py-3 text-left transition-colors hover:border-cobalt-300">
          <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{chat.title}</span><span className="block text-sm text-muted-foreground">{lastUsed(chat)}</span></span>
          <ArrowRight className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
        </button>
      ))}
    </Part>
  );

  return (
    <div className="w-full animate-fade-up space-y-4 [container-type:inline-size]">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <PersonAvatar name={patient.name} src={patient.avatar} className="h-14 w-14 text-lg" />
        <div className="min-w-0 flex-1 basis-44">
          <h2 className="break-words text-2xl font-bold leading-tight sm:text-3xl">{patient.name}</h2>
          <p className="text-pretty text-muted-foreground">{about}</p>
        </div>
        {booked && <p className="flex items-center gap-2 rounded-full bg-cobalt-100 px-4 py-2 text-sm font-semibold text-cobalt-700"><Kind className="h-4 w-4" />{dayName(startsAt(booked.visit))}, {to12h(booked.visit.preferredTime)}</p>}
      </header>

      {!booked ? (
        <>
          <p className="flex items-start gap-3 rounded-tile bg-muted p-4"><Lock className="mt-0.5 h-5 w-5 shrink-0" />This patient has no visit with you now, so the record is closed. {ASSISTANT} still remembers what you discussed. The record opens again when you accept a new visit.</p>
          {earlier}
        </>
      ) : (
        <>
          {booked.account && <p role="note" className="rounded-tile bg-honey-100 px-4 py-3 text-sm font-medium text-honey-700">Booked for {booked.name}, but this record belongs to the account of {booked.account}. Check whose results these are.</p>}
          <div className="space-y-1 break-words">
            <p className="whitespace-pre-line"><span className="font-semibold">Comes for: </span>{booked.visit.symptoms || 'no reason given'}</p>
            {booked.visit.notes && <p className="whitespace-pre-line text-muted-foreground"><span className="font-semibold">Notes: </span>{booked.visit.notes}</p>}
          </div>
          {failed && !record ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-panel border bg-card p-4 pl-5"><p className="font-semibold">The record did not load</p><Button size="sm" onClick={reload}>Try again</Button></div>
          ) : (
            <dl className="grid gap-px overflow-hidden rounded-panel border bg-border [@container(min-width:36rem)]:grid-cols-3">
              <Fact label="Allergies" values={record?.allergies} warn={record?.allergies.some((name) => !NOTHING.test(name))} />
              <Fact label="Conditions" values={record?.conditions} />
              <Fact label="Latest medicines" values={record?.medicines} />
            </dl>
          )}
          {onAsk && <Chips items={['Sum up the case', 'What to ask the patient?', 'Medicines to avoid?', ...(record ? [record.documents.length ? 'What stands out in the reports?' : 'What could be the cause?'] : [])]} onPick={onAsk} />}
          {earlier}
          {!!record?.documents.length && (
            <Part title="Documents" text="What was read from them. Only the patient can open the files.">
              {record.documents.map((document, i) => {
                const { label, icon, tone } = kindOf(document.documentType);
                return (
                  <details key={document.id} open={i === 0} className="group rounded-panel border bg-card">
                    <summary className="flex cursor-pointer list-none items-center gap-3 rounded-panel p-3.5 pr-5 [&::-webkit-details-marker]:hidden">
                      <IconTile icon={icon} tone={tone} />
                      <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{document.fileName}</span><span className="block text-sm text-muted-foreground">{label}, {format(new Date(document.uploadDate), 'd MMM yyyy')}</span></span>
                      <ChevronDown className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
                    </summary>
                    <div className="px-4 pb-4 text-sm"><Findings data={document.extractedData} /></div>
                  </details>
                );
              })}
            </Part>
          )}
        </>
      )}
    </div>
  );
};

const Fact: React.FC<{ label: string; values?: string[]; warn?: boolean }> = ({ label, values, warn }) => (
  <div className={cn('flex items-baseline gap-3 px-4 py-2.5 [@container(min-width:36rem)]:block [@container(min-width:36rem)]:py-3', warn ? 'bg-ruby-100 text-ruby-700' : 'bg-card')}>
    <dt className={cn('w-[4.75rem] shrink-0 text-sm [@container(min-width:36rem)]:w-auto', !warn && 'text-muted-foreground')}>{label}</dt>
    <dd className="min-w-0 break-words font-semibold">{!values ? <span className="inline-block h-4 w-24 animate-pulse rounded bg-muted" /> : values.length ? values.map((value) => <span key={value} className="block">{value}</span>) : <span className="font-normal text-muted-foreground">Not on record</span>}</dd>
  </div>
);

const Part: React.FC<{ title: string; text?: string; children: ReactNode }> = ({ title, text, children }) => (
  <section className="space-y-2.5 pt-2">
    <div><h3 className="font-semibold">{title}</h3>{text && <p className="text-sm text-muted-foreground">{text}</p>}</div>
    {children}
  </section>
);

export default PatientCase;
