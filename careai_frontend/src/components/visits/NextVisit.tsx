import React, { ReactNode, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { ArrowRight, Video } from '@/components/icons';
import { Notched, PersonAvatar, cornerClass } from '@/components/kit';
import { Button } from '@/components/ui/button';
import { dayName, startsAt, VISIT_KIND, type Visit } from './visit';

/** "in 2 h 10 min", counted down while the page is open; empty when the start is over a day away */
function useCountdown(start?: Date) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 20_000);
    return () => clearInterval(timer);
  }, []);
  if (!start) return '';
  const minutes = Math.ceil((start.getTime() - now) / 60_000);
  if (minutes <= 0) return 'Now';
  if (minutes >= 1440) return '';
  const hours = Math.floor(minutes / 60);
  return `In ${[hours && `${hours} h`, (minutes % 60 || !hours) && `${minutes % 60} min`].filter(Boolean).join(' ')}`;
}

/** Large card at the top of a dashboard: who the reader meets next and when */
const NextVisit: React.FC<{
  visit?: Visit; loading?: boolean; person?: { name: string; avatar?: string | null; line?: string };
  /** Shown when nothing is planned */
  empty: ReactNode;
  /** The reader's appointments page */
  href: string; className?: string;
}> = ({ visit, loading, person, empty, href, className }) => {
  const navigate = useNavigate();
  const start = visit && startsAt(visit);
  const countdown = useCountdown(start);
  const { label, icon: Icon } = VISIT_KIND[visit?.consultationType ?? ''] ?? VISIT_KIND.video;

  return (
    <Notched
      wrapClassName={className}
      className="aurora flex min-h-[19rem] flex-col justify-between gap-8 p-7 text-ink-foreground sm:p-10"
      corner={<Link to={href} aria-label="All appointments" title="All appointments" className={cn(cornerClass, 'bg-card text-foreground hover:bg-primary hover:text-primary-foreground [&_svg]:-rotate-45')}><ArrowRight /></Link>}
    >
      {loading ? (
        <div className="space-y-4" aria-label="Loading"><span className="block h-6 w-32 animate-pulse rounded-full bg-ink-foreground/10" /><span className="block h-14 w-56 animate-pulse rounded-2xl bg-ink-foreground/10" /></div>
      ) : visit && start && person ? (
        <>
          <div>
            <p className="flex flex-wrap items-center gap-2.5 text-ink-foreground/75">Next visit{countdown && <span className="rounded-full bg-spark px-2.5 py-0.5 text-sm font-bold text-spark-foreground">{countdown}</span>}</p>
            <p className="mt-3 font-display text-4xl font-bold leading-none tracking-tight sm:text-6xl">{dayName(start)}<br />{format(start, 'h:mm a')}</p>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
            <div className="flex min-w-0 items-center gap-3">
              <PersonAvatar name={person.name} src={person.avatar} />
              <p className="min-w-0"><span className="block truncate font-semibold">{person.name}</span><span className="flex items-center gap-1.5 text-sm text-ink-foreground/75"><Icon className="h-4 w-4" />{[label, person.line].filter(Boolean).join(', ')}</span></p>
            </div>
            <div className="flex flex-wrap gap-2 sm:ml-auto">
              {visit.consultationType === 'video' && <Button variant="spark" onClick={() => navigate(`/video-consultation/${visit._id}`)}><Video />Open call</Button>}
            </div>
          </div>
        </>
      ) : empty}
    </Notched>
  );
};

export default NextVisit;
