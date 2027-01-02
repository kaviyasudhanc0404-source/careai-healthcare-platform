import React, { ReactNode } from 'react';
import { Facts, PersonAvatar, StatusPill } from '@/components/kit';
import { to12h } from '@/components/patient/useBooking';
import { Sheet } from '@/components/ui/sheet';
import { dayName, startsAt, VISIT_KIND, type Visit } from './visit';

/** Who the reader is meeting */
export interface VisitPerson { name: string; avatar?: string | null; line?: ReactNode }
export type VisitFacts = React.ComponentProps<typeof Facts>['items'];

interface VisitSheetProps {
  visit: Visit;
  status?: string;
  person?: VisitPerson;
  facts: VisitFacts;
  onClose: () => void;
  /** Controls under the facts */
  children?: ReactNode;
}

/** Everything about one appointment, in a panel at the side. Used in all three portals. */
const VisitSheet: React.FC<VisitSheetProps> = ({ visit, status = visit.status, person, facts, onClose, children }) => (
  <Sheet open onOpenChange={(open) => !open && onClose()} title="Appointment" className="max-w-lg">
    <div className="space-y-6 p-5">
      <div><h2 className="text-3xl font-bold">{dayName(startsAt(visit))}, {to12h(visit.preferredTime)}</h2><StatusPill status={status} className="mt-2.5" /></div>
      {person && (
        <div className="flex items-center gap-3">
          <PersonAvatar name={person.name} src={person.avatar} />
          <div className="min-w-0 break-words"><p className="text-lg font-semibold leading-tight">{person.name}</p>{person.line && <p className="text-sm text-muted-foreground">{person.line}</p>}</div>
        </div>
      )}
      <Facts items={[...facts, ['Kind of visit', VISIT_KIND[visit.consultationType]?.label], ['Booked on', visit.createdAt && dayName(new Date(visit.createdAt))]]} />
      {children}
    </div>
  </Sheet>
);

export default VisitSheet;
