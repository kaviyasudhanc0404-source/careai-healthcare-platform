import React from 'react';
import { Calendar } from '@/components/icons';
import { SearchField, Segmented, type Segment } from '@/components/kit';
import { Button } from '@/components/ui/button';
import { Calendar as CalendarView } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { dayName } from './visit';

/** Date button that opens a small calendar; pick the same day again to clear it */
export const DayPick: React.FC<{ value?: Date; onChange: (value?: Date) => void; placeholder?: string; disabled?: React.ComponentProps<typeof CalendarView>['disabled']; className?: string }> = ({
  value, onChange, placeholder = 'Any day', disabled, className,
}) => (
  <Popover>
    <PopoverTrigger asChild>
      <Button type="button" variant="outline" className={className ?? 'h-12'}><Calendar />{value ? dayName(value) : placeholder}</Button>
    </PopoverTrigger>
    <PopoverContent className="w-auto p-0" align="end">
      <CalendarView mode="single" selected={value} onSelect={onChange} disabled={disabled} defaultMonth={value} />
    </PopoverContent>
  </Popover>
);

/** Tabs, search and day filter above a list of appointments */
function VisitFilters<T extends string>({ tabs, tab, onTab, search, onSearch, placeholder, day, onDay }: {
  tabs: Segment<T>[]; tab: T; onTab: (tab: T) => void;
  search: string; onSearch: (text: string) => void; placeholder: string;
  day?: Date; onDay?: (day?: Date) => void;
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center">
      <Segmented label="Show" options={tabs} value={tab} onChange={onTab} />
      <div className="flex flex-1 gap-3 lg:justify-end">
        <SearchField value={search} onChange={onSearch} placeholder={placeholder} className="min-w-0 flex-1 lg:max-w-xs" />
        {onDay && <DayPick value={day} onChange={onDay} />}
      </div>
    </div>
  );
}

export default VisitFilters;
