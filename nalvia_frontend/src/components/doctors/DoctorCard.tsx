import React from 'react';
import { cn } from '@/lib/utils';
import { MapPin, Star, Video, Building } from '@/components/icons';
import { BRAND } from '@/components/brand/Logo';
import { PersonAvatar } from '@/components/kit';
import { Button } from '@/components/ui/button';
import { DAYS, doctorName, rupees, worksOn, type DaySchedule, type Doctor } from './doctor';

/** Seven day marks, Monday first; working days are filled, today is outlined */
export const WeekDots: React.FC<{ schedule: DaySchedule[]; className?: string }> = ({ schedule, className }) => {
  const working = [1, 2, 3, 4, 5, 6, 0].map((day) => ({ day, on: worksOn(schedule, day) }));
  const names = working.filter(({ on }) => on).map(({ day }) => DAYS[day]);
  return (
    <div role="img" aria-label={names.length ? `Works on ${names.join(', ')}` : 'No working days set'} className={cn('flex gap-1', className)}>
      {working.map(({ day, on }) => (
        <span
          key={day}
          className={cn(
            'flex h-7 w-7 items-center justify-center rounded-lg text-[11px] font-semibold',
            on ? 'bg-cobalt-100 text-cobalt-700' : 'text-mist-400',
            day === new Date().getDay() && 'ring-1 ring-cobalt-400',
          )}
        >
          {DAYS[day][0]}
        </span>
      ))}
    </div>
  );
};

export const RatingLabel: React.FC<{ rating: number; count: number; className?: string }> = ({ rating, count, className }) => (
  <span className={cn('inline-flex items-center gap-1 text-sm', className)}>
    <Star className={cn('h-4 w-4', count ? 'fill-honey-400 text-honey-500' : 'text-mist-400')} />
    {count ? <><b className="font-semibold tabular-nums">{rating.toFixed(1)}</b><span className="text-muted-foreground">({count})</span></> : <span className="text-muted-foreground">Not rated yet</span>}
  </span>
);

const DoctorCard: React.FC<{ doctor: Doctor; onView: () => void; onBook: () => void }> = ({ doctor, onView, onBook }) => (
  <article className="group flex h-full flex-col rounded-panel border bg-card p-5 transition duration-300 hover:-translate-y-1 hover:border-cobalt-300 hover:shadow-xl sm:p-6">
    <div className="flex items-start gap-4">
      <PersonAvatar name={doctor.name} src={doctor.avatar} className="h-[4.5rem] w-[4.5rem] text-2xl" />
      <div className="min-w-0 flex-1 pt-0.5">
        <h3 className="truncate text-xl font-semibold">
          <button type="button" onClick={onView} className="max-w-full truncate hover:text-primary">{doctorName(doctor.name)}</button>
        </h3>
        <p className="truncate font-medium text-primary">{doctor.specialization}</p>
        <RatingLabel rating={doctor.rating} count={doctor.ratingCount} className="mt-1" />
      </div>
    </div>

    <ul className="mt-5 space-y-2 text-sm text-muted-foreground">
      <li className="truncate">{[doctor.experience > 0 && `${doctor.experience} years of practice`, doctor.patientCount > 0 && `${doctor.patientCount} patient${doctor.patientCount > 1 ? 's' : ''} seen here`].filter(Boolean).join(', ') || `New on ${BRAND}`}</li>
      <li className="flex items-center gap-1.5"><MapPin className="h-4 w-4 shrink-0" /><span className="truncate">{doctor.address || 'No clinic address'}</span></li>
      <li className="flex h-5 gap-x-4">
        {doctor.consultationTypes.includes('video') && <span className="inline-flex items-center gap-1.5"><Video className="h-4 w-4" />Video</span>}
        {doctor.consultationTypes.includes('in-person') && <span className="inline-flex items-center gap-1.5"><Building className="h-4 w-4" />Clinic</span>}
      </li>
    </ul>
    <WeekDots schedule={doctor.availability} className="mb-5 mt-4" />

    <div className="mt-auto flex items-center justify-between gap-3 border-t pt-4">
      <p><span className="font-display text-2xl font-bold">{rupees(doctor.fee)}</span><span className="ml-1 text-sm text-muted-foreground">a visit</span></p>
      <Button onClick={onBook}>Book</Button>
    </div>
  </article>
);

export default DoctorCard;
