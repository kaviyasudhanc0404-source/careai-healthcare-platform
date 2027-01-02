import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { format, isSameDay } from 'date-fns';
import { cn } from '@/lib/utils';
import { Calendar, RefreshCw, Stethoscope, X } from '@/components/icons';
import { BrandLoader } from '@/components/brand/Logo';
import { EmptyState, SearchField } from '@/components/kit';
import Scroller from '@/components/kit/Scroller';
import { Button } from '@/components/ui/button';
import { Calendar as CalendarView } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import DoctorCard from './DoctorCard';
import { useDoctors, worksOn, type Doctor } from './doctor';

const SORTS = {
  rating: { label: 'Highest rated', compare: (a: Doctor, b: Doctor) => b.rating - a.rating },
  experience: { label: 'Most experienced', compare: (a: Doctor, b: Doctor) => b.experience - a.experience },
  fee: { label: 'Lowest fee', compare: (a: Doctor, b: Doctor) => a.fee - b.fee },
  name: { label: 'Name', compare: (a: Doctor, b: Doctor) => a.name.localeCompare(b.name) },
};
type Sort = keyof typeof SORTS;

/** Search, specialty chips, day filter and cards. Used by the public page and the patient portal. */
const DoctorDirectory: React.FC<{ onView: (doctor: Doctor) => void; onBook: (doctor: Doctor) => void }> = ({ onView, onBook }) => {
  const { doctors, failed, reload } = useDoctors();
  const [params] = useSearchParams();
  const [search, setSearch] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [sort, setSort] = useState<Sort>('rating');
  const [date, setDate] = useState<Date>();

  const specialties = useMemo(() => [...new Set((doctors ?? []).map((d) => d.specialization))].sort(), [doctors]);

  // Links such as ?specialization=dermatology open the page already filtered
  const wanted = params.get('specialization')?.toLowerCase();
  useEffect(() => {
    if (wanted) setSpecialty(specialties.find((name) => name.toLowerCase() === wanted) ?? '');
  }, [wanted, specialties]);

  const shown = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (doctors ?? [])
      .filter((d) => (!specialty || d.specialization === specialty)
        && (!date || worksOn(d.availability, date.getDay()))
        && (!term || [d.name, d.specialization, d.address].some((text) => text?.toLowerCase().includes(term))))
      .sort(SORTS[sort].compare);
  }, [doctors, search, specialty, date, sort]);

  if (failed) return <EmptyState icon={RefreshCw} title="The doctor list did not load" text="Check your connection and try again." action={<Button onClick={reload}>Try again</Button>} />;
  if (!doctors) return <BrandLoader label="Finding doctors" />;

  const clear = () => {
    setSearch('');
    setSpecialty('');
    setDate(undefined);
  };

  return (
    <div>
      <div className="flex flex-col gap-3 md:flex-row">
        <SearchField value={search} onChange={setSearch} placeholder="Search a name, specialty or place" className="flex-1" />
        <div className="flex gap-3">
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className="h-12 flex-1 md:flex-none"><Calendar />{date ? (isSameDay(date, new Date()) ? 'Today' : format(date, 'EEE d MMM')) : 'Any day'}</Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="end">
              <CalendarView mode="single" selected={date} onSelect={setDate} disabled={{ before: new Date() }} />
            </PopoverContent>
          </Popover>
          <Select value={sort} onValueChange={(value) => setSort(value as Sort)}>
            <SelectTrigger className="flex-1 md:w-48" aria-label="Sort by"><SelectValue /></SelectTrigger>
            <SelectContent>{Object.entries(SORTS).map(([key, { label }]) => <SelectItem key={key} value={key}>{label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>

      <Scroller wrapClassName="mt-4" className="flex gap-2 sm:flex-wrap" role="group" aria-label="Specialty">
        {['', ...specialties].map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={specialty === name}
            onClick={() => setSpecialty(name)}
            className={cn('h-10 shrink-0 rounded-tile border px-4 text-sm font-semibold transition-colors', specialty === name ? 'picked' : 'bg-card text-muted-foreground hover:border-cobalt-300 hover:text-foreground')}
          >
            {name || 'Everyone'}
          </button>
        ))}
      </Scroller>

      <div className="mb-4 mt-6 flex min-h-9 items-center gap-3 text-sm text-muted-foreground" aria-live="polite">
        {shown.length} {shown.length === 1 ? 'doctor' : 'doctors'}{date && ` working on ${format(date, 'EEEE d MMMM')}`}
        {(search || specialty || date) && <Button variant="ghost" size="sm" onClick={clear}><X />Clear filters</Button>}
      </div>

      {shown.length ? (
        <div className="grid gap-4 sm:gap-5 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((doctor, i) => (
            <div key={doctor.id} className="animate-fade-up" style={{ animationDelay: `${Math.min(i, 8) * 45}ms` }}>
              <DoctorCard doctor={doctor} onView={() => onView(doctor)} onBook={() => onBook(doctor)} />
            </div>
          ))}
        </div>
      ) : (
        <EmptyState icon={Stethoscope} title="No doctor matches" text={doctors.length ? 'Try another day or a wider search.' : 'Doctors appear here once they are approved.'} />
      )}
    </div>
  );
};

export default DoctorDirectory;
