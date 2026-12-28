import React, { useEffect, useState } from 'react';
import { useLoad } from '@/hooks/useLoad';
import { LAST_CHAT } from '@/lib/session';
import { AssistantWorkspace } from '@/components/assistant/AssistantWorkspace';
import { useAssistant, type ChatSession } from '@/components/assistant/useAssistant';
import { Chips, LivelyMark } from '@/components/assistant/Welcome';
import BookedPatients, { type BookedPatient } from '@/components/doctor/BookedPatients';
import PatientCase from '@/components/doctor/PatientCase';
import { ArrowLeft, ClipboardList, FileCheck } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';

const GENERAL_QUESTIONS = ['Causes of chest pain in a 45-year-old smoker', 'First treatment for new type 2 diabetes', 'Tests for suspected hypothyroidism', 'Red flags in lasting back pain'];

/** Nalan for doctors: about one of the patients who are booked now, or a general clinical question */
const DoctorRAGClinicalAssistant: React.FC = () => {
  const { data, failed, reload } = useLoad<{ patients: BookedPatient[]; waiting: number }>('/api/doctor-rag/patients');
  /** Whom the conversation is about. It is chosen before the first question and stays, so two records never mix. */
  const [patient, setPatient] = useState<ChatSession['patient'] | null>(null);
  const [caseOpen, setCaseOpen] = useState(false);

  const assistant = useAssistant<string[]>({
    api: '/api/doctor-rag',
    storage: sessionStorage, // tomorrow starts with tomorrow's patients
    storageKey: LAST_CHAT.doctor,
    readExtras: ({ recordsUsed }) => recordsUsed ?? [],
    requestBody: () => ({ patientId: patient?.id }),
    onOpen: (session) => setPatient(session.patient ?? null),
    onReset: () => { setPatient(null); reload(); },
  });

  // A visit may have been accepted or finished in another tab
  useEffect(() => {
    window.addEventListener('focus', reload);
    return () => window.removeEventListener('focus', reload);
  }, [reload]);

  const booked = data?.patients.find(({ id }) => id === patient?.id);
  const started = assistant.messages.length > 0;

  const pick = (chosen: BookedPatient) => {
    setPatient(chosen);
    window.scrollTo({ top: 0, behavior: 'instant' });
    // Ready to type; on a phone the keyboard would hide the case
    if (window.matchMedia('(hover: hover)').matches) document.querySelector('textarea')?.focus({ preventScroll: true });
  };

  const caseOf = (ask?: (text: string) => void) => patient && data && (
    <PatientCase
      key={patient.id}
      patient={patient}
      booked={booked}
      chats={assistant.sessions.filter((session) => session.patient?.id === patient.id && session._id !== assistant.sessionId)}
      onOpenChat={(id) => { setCaseOpen(false); assistant.openSession(id); }}
      onAsk={ask}
    />
  );

  return (
    <>
      <AssistantWorkspace
        assistant={assistant}
        welcome={(ask) => caseOf(ask) || (
          <div className="m-auto w-full animate-fade-up space-y-5 [@media(max-height:820px)]:space-y-4">
            <div className="flex items-center gap-4 sm:gap-5">
              <LivelyMark className="h-16 w-16 sm:h-24 sm:w-24 [@media(max-height:820px)]:h-14 [@media(max-height:820px)]:w-14" />
              <div>
                <h1 className="text-[1.7rem] font-bold leading-tight sm:text-[2.5rem] [@media(max-height:820px)]:text-3xl">What are we looking at, Doctor?</h1>
                <p className="mt-1 text-pretty text-muted-foreground">Pick a patient for answers from their record, or ask any clinical question.</p>
              </div>
            </div>
            <BookedPatients patients={data?.patients} waiting={data?.waiting} failed={failed} onRetry={reload} onPick={pick} />
            <Chips items={GENERAL_QUESTIONS} onPick={ask} />
          </div>
        )}
        thinkingSteps={patient
          ? ['Reading the case', 'Going through the documents', 'Checking medicines and allergies', 'Writing it up']
          : ['Reading your question', 'Going through the possibilities', 'Checking what could be missed', 'Writing it up']}
        placeholder={patient ? 'Ask about this patient...' : 'Ask a clinical question...'}
        disclaimer="Decision support only. Your clinical judgement comes first."
        person={patient && { ...patient, note: data && !booked ? 'No visit now, record closed' : undefined }}
        tools={(begin) => patient && (started
          ? <Button variant="outline" size="sm" onClick={() => setCaseOpen(true)} aria-label="Patient case" className="shrink-0 max-sm:w-9 max-sm:px-0"><ClipboardList /><span className="max-sm:hidden">Case</span></Button>
          : <Button variant="ghost" size="sm" onClick={begin} className="mr-auto"><ArrowLeft />All patients</Button>)}
        renderExtras={(records) => records.length > 0 && (
          <button type="button" onClick={() => setCaseOpen(true)} className="flex w-fit max-w-full items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <FileCheck className="h-4 w-4 shrink-0" /><span className="min-w-0 truncate">From the record: {records.join(', ')}</span>
          </button>
        )}
      />
      <Sheet open={caseOpen} onOpenChange={setCaseOpen} title="Patient case" className="max-w-lg"><div className="p-5">{caseOf() || <BookedPatients failed={failed} onRetry={reload} onPick={pick} />}</div></Sheet>
    </>
  );
};

export default DoctorRAGClinicalAssistant;
