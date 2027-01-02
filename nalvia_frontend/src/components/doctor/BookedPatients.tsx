import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ASSISTANT } from '@/components/brand/Logo';
import { Calendar } from '@/components/icons';
import { IconTile, PersonAvatar, SearchField } from '@/components/kit';
import { to12h } from '@/components/patient/useBooking';
import { Button } from '@/components/ui/button';
import { dayName, startsAt, type Visit } from '@/components/visits/visit';

/** A patient whose accepted visit is not over yet. Only then can the doctor open the record. */
export interface BookedPatient {
  id: string;
  name: string;
  avatar?: string;
  age?: number;
  /** Whose record it is, when the visit was booked for somebody else */
  account?: string;
  visit: Pick<Visit, '_id' | 'preferredDate' | 'preferredTime' | 'consultationType' | 'symptoms' | 'notes'>;
}

/** Two rows; the next visits come first */
const FIRST = 4;

interface BookedPatientsProps {
  /** Missing while loading */
  patients?: BookedPatient[];
  /** Requests the doctor has not answered; they are the reason when nobody is booked */
  waiting?: number;
  failed: boolean;
  onRetry: () => void;
  onPick: (patient: BookedPatient) => void;
}

/** Who is booked with the doctor now, soonest visit first; one tap starts a conversation about them */
const BookedPatients: React.FC<BookedPatientsProps> = ({ patients, waiting = 0, failed, onRetry, onPick }) => {
  const [all, setAll] = useState(false);
  const [search, setSearch] = useState('');

  if (!patients) {
    return failed
      ? <div className="flex flex-wrap items-center justify-between gap-3 rounded-panel border bg-card p-4 pl-5"><p className="font-semibold">Your patients did not load</p><Button size="sm" onClick={onRetry}>Try again</Button></div>
      : <div className="grid gap-2.5 sm:grid-cols-2" aria-label="Loading your patients">{[0, 1].map((i) => <span key={i} className="h-[4.75rem] animate-pulse rounded-panel bg-muted" />)}</div>;
  }

  if (!patients.length) {
    return (
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-panel border bg-card p-4 pr-5">
        <IconTile icon={Calendar} size="lg" />
        <div className="min-w-0 flex-1 basis-48">
          <p className="font-semibold">No patient is booked with you right now</p>
          <p className="text-pretty text-sm text-muted-foreground">When you accept a visit, the patient appears here and {ASSISTANT} answers from their record.</p>
        </div>
        {waiting > 0 && <Button asChild size="sm"><Link to="/doctor/patients">{waiting} request{waiting === 1 ? '' : 's'} waiting</Link></Button>}
      </div>
    );
  }

  const found = patients.filter(({ name, visit }) => `${name} ${visit.symptoms ?? ''}`.toLowerCase().includes(search.trim().toLowerCase()));
  return (
    <section>
      <div className="mb-2.5 flex items-center justify-between gap-3">
        <h2 className="font-semibold">Booked with you now</h2>
        {!all && patients.length > FIRST && <button type="button" onClick={() => setAll(true)} className="text-sm font-semibold text-primary hover:underline">Show all {patients.length}</button>}
      </div>
      {all && <SearchField value={search} onChange={setSearch} placeholder="Search name or symptom" className="mb-2.5" />}
      <ul className="grid gap-2.5 sm:grid-cols-2">
        {(all ? found : patients.slice(0, FIRST)).map((patient) => {
          const { visit } = patient;
          return (
            <li key={patient.id}>
              <button type="button" onClick={() => onPick(patient)} className="flex w-full items-center gap-3 rounded-panel border bg-card p-3.5 pr-5 text-left transition duration-200 hover:-translate-y-0.5 hover:border-cobalt-300 hover:shadow-lg">
                <PersonAvatar name={patient.name} src={patient.avatar} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{patient.name}</span>
                  <span className="block truncate text-sm text-muted-foreground">{visit.symptoms || 'No reason given'}</span>
                </span>
                <time className="shrink-0 text-right text-sm"><span className="block font-semibold">{dayName(startsAt(visit))}</span><span className="text-muted-foreground">{to12h(visit.preferredTime)}</span></time>
              </button>
            </li>
          );
        })}
      </ul>
      {all && !found.length && <p className="py-4 text-center text-sm text-muted-foreground">Nobody matches.</p>}
    </section>
  );
};

export default BookedPatients;
