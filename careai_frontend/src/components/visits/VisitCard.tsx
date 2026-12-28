import React, { ReactNode } from 'react';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { MessageCircle } from '@/components/icons';
import { PersonAvatar, StatusPill } from '@/components/kit';
import { to12h } from '@/components/patient/useBooking';
import { Button } from '@/components/ui/button';
import { dayName, startsAt, VISIT_KIND, type Visit } from './visit';

interface VisitCardProps {
  visit: Visit;
  /** Who the reader is meeting */
  person: { name: string; avatar?: string | null; line?: ReactNode };
  status?: string;
  /** Labelled facts under the heading; empty ones are skipped */
  facts?: { label: string; value?: ReactNode }[];
  actions?: ReactNode;
  children?: ReactNode;
}

/** One appointment: date tile, person, facts and actions. Used in the patient and doctor portals. */
const VisitCard: React.FC<VisitCardProps> = ({ visit, person, status = visit.status, facts = [], actions, children }) => {
  const start = startsAt(visit);
  const { label, icon: Icon } = VISIT_KIND[visit.consultationType] ?? VISIT_KIND.video;
  const live = status === 'confirmed' || status === 'pending';
  const shown = facts.filter(({ value }) => value);

  return (
    <article className="flex animate-fade-up gap-4 rounded-panel border bg-card p-4 transition-colors hover:border-cobalt-300 sm:gap-6 sm:p-5">
      <time
        dateTime={start.toISOString()}
        className={cn('flex w-16 shrink-0 flex-col items-center justify-center self-start rounded-tile py-3 text-center sm:w-20 sm:self-stretch', live ? 'bg-ink text-ink-foreground dark:bg-cobalt-200' : 'bg-muted text-muted-foreground')}
      >
        <span className="text-xs font-medium">{format(start, 'EEE')}</span>
        <span className="font-display text-3xl font-bold leading-none sm:text-4xl">{format(start, 'd')}</span>
        <span className="mt-0.5 text-xs">{format(start, 'MMM')}</span>
      </time>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
          <div className="flex min-w-0 items-center gap-3">
            <PersonAvatar name={person.name} src={person.avatar} className="max-sm:hidden" />
            <div className="min-w-0">
              <h3 className="truncate text-lg font-semibold leading-tight">{person.name}</h3>
              {person.line && <p className="truncate text-sm text-muted-foreground">{person.line}</p>}
            </div>
          </div>
          <StatusPill status={status} />
        </div>
        <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[15px] font-medium">
          <span>{dayName(start)}, {to12h(visit.preferredTime)}</span>
          <span className="inline-flex items-center gap-1.5 text-muted-foreground"><Icon className="h-[18px] w-[18px]" />{label}</span>
        </p>
        {shown.length > 0 && (
          <dl className="mt-3 grid gap-x-8 gap-y-2.5 text-sm sm:grid-cols-2">
            {shown.map(({ label: name, value }) => (
              <div key={name} className="min-w-0"><dt className="text-muted-foreground">{name}</dt><dd className="break-words">{value}</dd></div>
            ))}
          </dl>
        )}
        {children}
        {actions && <div className="mt-4 flex flex-wrap gap-2 empty:hidden max-sm:-ml-20 max-sm:[&>*]:flex-1">{actions}</div>}
      </div>
    </article>
  );
};

/** Opens the visit chat; shows how many messages are unread */
export const ChatButton: React.FC<{ unread?: number; onClick: () => void }> = ({ unread = 0, onClick }) => (
  <Button size="sm" variant="outline" onClick={onClick}>
    <MessageCircle />Message
    {unread > 0 && <span className="rounded-full bg-ruby-500 px-1.5 text-xs font-bold tabular-nums text-[#fff]">{unread}</span>}
  </Button>
);

export default VisitCard;
