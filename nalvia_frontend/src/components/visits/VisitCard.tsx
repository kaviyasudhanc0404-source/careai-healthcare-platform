import React, { ReactNode, useState } from 'react';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { MessageCircle } from '@/components/icons';
import { PersonAvatar, StatusPill } from '@/components/kit';
import { to12h } from '@/components/patient/useBooking';
import { Button, buttonVariants } from '@/components/ui/button';
import { dayName, startsAt, VISIT_KIND, type Visit } from './visit';
import VisitSheet, { type VisitFacts, type VisitPerson } from './VisitSheet';

interface VisitCardProps {
  visit: Visit;
  person: VisitPerson;
  status?: string;
  /** Shown in the details; empty ones are skipped */
  facts: VisitFacts;
  /** The one or two things done most often: on the card and in the details */
  actions?: ReactNode;
  /** Shown in the details only */
  moreActions?: ReactNode;
  /** Starts with the details open */
  defaultOpen?: boolean;
}

/**
 * One appointment. Every card has the same size: each line is always there and is cut off when it is too long.
 * A click anywhere on it opens the details. Used in the patient and doctor portals.
 */
const VisitCard: React.FC<VisitCardProps> = ({ visit, person, status = visit.status, facts, actions, moreActions, defaultOpen = false }) => {
  const [open, setOpen] = useState(defaultOpen);
  const close = () => setOpen(false);
  const start = startsAt(visit);
  const { label, icon: Icon } = VISIT_KIND[visit.consultationType] ?? VISIT_KIND.video;
  const live = status === 'confirmed' || status === 'pending';

  return (
    <article className="group relative flex animate-fade-up flex-col gap-4 rounded-panel border bg-card p-4 transition-colors hover:border-cobalt-300 sm:p-5 lg:flex-row lg:items-center lg:gap-6">
      <div className="flex min-w-0 flex-1 gap-4 sm:gap-6">
        <time
          dateTime={start.toISOString()}
          className={cn('flex w-16 shrink-0 flex-col items-center justify-center rounded-tile text-center sm:w-20', live ? 'bg-ink text-ink-foreground dark:bg-cobalt-200' : 'bg-muted text-muted-foreground')}
        >
          <span className="text-xs font-medium">{format(start, 'EEE')}</span>
          <span className="font-display text-3xl font-bold leading-none sm:text-4xl">{format(start, 'd')}</span>
          <span className="mt-0.5 text-xs">{format(start, 'MMM')}</span>
        </time>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-3">
            <PersonAvatar name={person.name} src={person.avatar} className="max-sm:hidden" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-3">
                <h3 className="min-w-0 text-lg font-semibold leading-tight"><button type="button" onClick={() => setOpen(true)} className="card-opener block max-w-full truncate">{person.name}</button></h3>
                <StatusPill status={status} className="shrink-0" />
              </div>
              <p className="h-5 truncate text-sm text-muted-foreground">{person.line}</p>
            </div>
          </div>
          <p className="mt-2.5 flex gap-x-4 gap-y-0.5 text-[15px] font-medium max-sm:flex-col">
            <span>{dayName(start)}, {to12h(visit.preferredTime)}</span>
            <span className="flex items-center gap-1.5 text-muted-foreground"><Icon className="h-[18px] w-[18px]" />{label}</span>
          </p>
          <p className="mt-1.5 truncate text-sm">{visit.symptoms || visit.notes || <span className="text-muted-foreground">No symptoms written</span>}</p>
        </div>
      </div>

      <div className="flex shrink-0 justify-end gap-2 max-sm:[&>*]:flex-1 max-sm:[&>*]:px-3 lg:min-w-[22rem] [&>button]:relative">
        {actions}
        <span aria-hidden="true" className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'group-hover:border-cobalt-300 group-hover:bg-accent')}>Details</span>
      </div>

      {open && (
        <VisitSheet visit={visit} status={status} person={person} facts={facts} onClose={close}>
          {/* Each action goes on elsewhere, so the details make way */}
          <div onClick={close} className="flex flex-wrap gap-2 border-t pt-5 empty:hidden">{actions}{moreActions}</div>
        </VisitSheet>
      )}
    </article>
  );
};

/** Opens the visit chat; shows how many messages are unread */
export const ChatButton: React.FC<{ unread?: number; onClick: () => void }> = ({ unread = 0, onClick }) => (
  <Button size="sm" variant="outline" onClick={onClick}>
    <MessageCircle /><span className="max-sm:sr-only">Message</span>
    {unread > 0 && <span className="rounded-full bg-ruby-500 px-1.5 text-xs font-bold tabular-nums text-[#fff]">{unread}</span>}
  </Button>
);

export default VisitCard;
