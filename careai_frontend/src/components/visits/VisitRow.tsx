import React, { ReactNode } from 'react';
import { PersonAvatar } from '@/components/kit';
import { to12h } from '@/components/patient/useBooking';
import { dayName, startsAt, type Visit } from './visit';

/** One-line appointment for dashboard lists */
const VisitRow: React.FC<{ visit: Visit; person: { name: string; avatar?: string | null }; line?: ReactNode; end?: ReactNode }> = ({ visit, person, line, end }) => (
  <li className="flex flex-wrap items-center gap-3 py-3.5 first:pt-0 last:pb-0">
    <PersonAvatar name={person.name} src={person.avatar} />
    <div className="min-w-0 flex-1">
      <p className="truncate font-semibold">{person.name}</p>
      <p className="truncate text-sm text-muted-foreground">{dayName(startsAt(visit))}, {to12h(visit.preferredTime)}{line && <>. {line}</>}</p>
    </div>
    {end}
  </li>
);

export default VisitRow;
