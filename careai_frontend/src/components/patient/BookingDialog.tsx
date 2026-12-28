import React, { useEffect, useState } from 'react';
import { format, isSameDay } from 'date-fns';
import { cn } from '@/lib/utils';
import { AlertCircle, ArrowLeft, ArrowRight, Building, Check, Loader2, Video } from '@/components/icons';
import { BrandLoader } from '@/components/brand/Logo';
import { PersonAvatar, toneClass } from '@/components/kit';
import { Field } from '@/components/kit/form';
import { doctorName, rupees } from '@/components/doctors/doctor';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { to12h, useBooking, type BookingDoctor } from './useBooking';

const VISIT_TYPES = [
  { value: 'video', match: 'video', icon: Video, title: 'Video call', text: '15 minutes, from anywhere' },
  { value: 'in-person', match: 'person', icon: Building, title: 'Clinic visit', text: '30 minutes, face to face' },
];

const PARTS = [
  { name: 'Morning', from: 0, to: 12 },
  { name: 'Afternoon', from: 12, to: 17 },
  { name: 'Evening', from: 17, to: 24 },
];

interface BookingDialogProps {
  isOpen: boolean;
  onClose: () => void;
  doctor: BookingDoctor & { avatar?: string | null };
}

/** Two steps: choose the slot, then say who it is for and why */
const BookingDialog: React.FC<BookingDialogProps> = ({ isOpen, onClose, doctor }) => {
  const booking = useBooking(doctor, isOpen, onClose);
  const { form, set, submitting, hasExistingAppointment, limitReached, dailyLimit } = booking;
  const [details, setDetails] = useState(false);
  const types = VISIT_TYPES.filter(({ match }) => !doctor.consultationTypes?.length || doctor.consultationTypes.some((type) => type.toLowerCase().includes(match)));

  useEffect(() => {
    if (types.length === 1 && !form.consultationType) booking.chooseType(types[0].value);
    // Only when the doctor changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doctor.id]);

  // A slot that was taken or has passed sends the patient back to choose again
  const showDetails = details && !!form.preferredTime;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[calc(100dvh-1.5rem)] max-w-2xl flex-col gap-0 overflow-hidden p-0 sm:p-0">
        <div className="flex items-center gap-4 border-b p-5 pr-16 sm:p-6 sm:pr-16">
          <PersonAvatar name={doctor.name} src={doctor.avatar} className="h-12 w-12" />
          <div className="min-w-0">
            <DialogTitle className="truncate pr-0">{doctorName(doctor.name)}</DialogTitle>
            <DialogDescription>{doctor.specialization}, {rupees(doctor.fee)} a visit</DialogDescription>
          </div>
        </div>

        <form
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            if (showDetails) booking.submit();
            else setDetails(true);
          }}
        >
          <div key={String(showDetails)} className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
            {hasExistingAppointment && <Notice>You already have an open appointment with this doctor. Finish or cancel it before booking another.</Notice>}
            {limitReached && form.preferredDate && <Notice>You already have {dailyLimit} appointments on this day. Choose a different day.</Notice>}
            <div className="animate-fade-up">
              {showDetails ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <p className="rounded-tile bg-cobalt-100 px-4 py-3 text-sm font-semibold text-cobalt-800 sm:col-span-2">
                    {types.find((type) => type.value === form.consultationType)?.title} on {booking.selectedDate && format(booking.selectedDate, 'EEEE d MMMM')} at {to12h(form.preferredTime)}
                  </p>
                  <Field label="Patient's name" required><Input value={form.patientName} onChange={(e) => set('patientName', e.target.value)} required /></Field>
                  <Field label="Age" required><Input type="number" min={0} max={120} value={form.age} onChange={(e) => set('age', e.target.value)} required /></Field>
                  <Field label="Phone" required><Input type="tel" value={form.phone} onChange={(e) => set('phone', e.target.value)} required /></Field>
                  <Field label="Email" required><Input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} required /></Field>
                  <Field label="What is bothering you?" hint="The doctor reads this before you meet" className="sm:col-span-2">
                    <Textarea rows={3} value={form.symptoms} onChange={(e) => set('symptoms', e.target.value)} />
                  </Field>
                  <Field label="Allergies, medicines or anything else" className="sm:col-span-2">
                    <Textarea rows={2} value={form.notes} onChange={(e) => set('notes', e.target.value)} />
                  </Field>
                </div>
              ) : <SlotStep booking={booking} types={types} />}
            </div>
          </div>

          <div className="flex justify-between gap-3 border-t bg-popover p-4 sm:px-6">
            {showDetails ? <Button type="button" variant="ghost" onClick={() => setDetails(false)}><ArrowLeft />Back</Button> : <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>}
            <Button type="submit" disabled={!form.preferredTime || hasExistingAppointment || limitReached || submitting}>
              {submitting ? <Loader2 className="animate-spin" /> : showDetails && <Check />}
              {showDetails ? (submitting ? 'Sending' : 'Request appointment') : 'Continue'}
              {!showDetails && <ArrowRight />}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

const Notice: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p role="alert" className={cn('mb-5 flex items-start gap-2.5 rounded-tile p-4 text-sm font-medium', toneClass.wait)}><AlertCircle className="h-5 w-5 shrink-0" />{children}</p>
);

const SlotStep: React.FC<{ booking: ReturnType<typeof useBooking>; types: typeof VISIT_TYPES }> = ({ booking, types }) => {
  const { form, days, selectedDate, isDateDisabled, slots, loadingSlots, isDayAvailable, unavailableMessage, patientBookedSlots } = booking;
  const ready = form.consultationType && selectedDate;

  return (
    <div className="space-y-7">
      <fieldset>
        <legend className="mb-3 font-display text-lg font-semibold">How do you want to meet?</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {types.map(({ value, icon: Icon, title, text }) => {
            const active = form.consultationType === value;
            return (
              <button key={value} type="button" aria-pressed={active} onClick={() => booking.chooseType(value)} className={cn('flex items-center gap-3 rounded-tile border p-4 text-left transition-colors', active ? 'border-cobalt-500 bg-cobalt-100 ring-1 ring-cobalt-500' : 'hover:border-cobalt-300')}>
                <Icon className="h-6 w-6 shrink-0 text-primary" />
                <span><span className="block font-semibold">{title}</span><span className="text-sm text-muted-foreground">{text}</span></span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="min-w-0">
        <legend className="mb-3 flex w-full items-baseline justify-between font-display text-lg font-semibold">
          Which day?<span className="font-sans text-sm font-medium text-muted-foreground">{format(selectedDate ?? days[0], 'MMMM yyyy')}</span>
        </legend>
        <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-3 pt-1 sm:-mx-6 sm:px-6">
          {days.map((day) => {
            const active = selectedDate && isSameDay(day, selectedDate);
            return (
              <button
                key={day.toISOString()}
                type="button"
                disabled={isDateDisabled(day)}
                aria-pressed={!!active}
                aria-label={format(day, 'EEEE d MMMM')}
                onClick={() => booking.chooseDate(day)}
                className={cn('flex h-[4.75rem] w-14 shrink-0 flex-col items-center justify-center rounded-tile border transition disabled:border-transparent disabled:opacity-35', active ? 'picked' : 'enabled:hover:-translate-y-0.5 enabled:hover:border-cobalt-300')}
              >
                <span className="text-xs">{format(day, 'EEE')}</span>
                <span className="font-display text-xl font-bold leading-tight">{format(day, 'd')}</span>
                <span className="text-[11px] opacity-75">{format(day, 'MMM')}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      {ready && (
        <fieldset className="animate-fade-up">
          <legend className="mb-3 font-display text-lg font-semibold">What time?</legend>
          {loadingSlots ? <BrandLoader label="Checking free times" className="py-6" /> : !isDayAvailable || !slots.length ? (
            <p className="rounded-tile bg-muted p-4 text-sm">{unavailableMessage || 'No times are left on this day. Choose a different day.'}</p>
          ) : (
            <div className="space-y-4">
              {PARTS.map(({ name, from, to }) => {
                const times = slots.filter((time) => Number(time.slice(0, 2)) >= from && Number(time.slice(0, 2)) < to);
                return times.length > 0 && (
                  <div key={name}>
                    <p className="mb-2 text-sm text-muted-foreground">{name}</p>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                      {times.map((time) => {
                        const clash = patientBookedSlots.find((slot) => slot.time === time);
                        const active = form.preferredTime === time;
                        return (
                          <button
                            key={time}
                            type="button"
                            disabled={!!clash}
                            title={clash && `You are booked with ${clash.doctorName}`}
                            aria-pressed={active}
                            onClick={() => booking.set('preferredTime', time)}
                            className={cn('h-11 rounded-full border text-sm font-semibold tabular-nums transition-colors disabled:line-through disabled:opacity-40', active ? 'border-spark bg-spark text-spark-foreground' : 'enabled:hover:border-cobalt-300 enabled:hover:bg-cobalt-50')}
                          >
                            {to12h(time)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </fieldset>
      )}
    </div>
  );
};

export default BookingDialog;
