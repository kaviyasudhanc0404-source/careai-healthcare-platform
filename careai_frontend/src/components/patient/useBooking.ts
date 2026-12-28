import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { addDays, format, parseISO } from 'date-fns';
import { apiFetch } from '@/lib/api';
import { ageFrom } from '@/lib/person';
import { startsAt, type Visit } from '@/components/visits/visit';

/** Clinic clock sent by the server with each slot list (dates/times are in the clinic's time zone) */
interface SlotClock {
  today: string;
  nowMinutes: number;
  minLeadMinutes: number;
  receivedAt: number;
}

const DAY_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const toMinutes = (time: string) => {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
};
export const to12h = (time: string) => {
  const [hours, minutes] = time.split(':');
  const hour = parseInt(hours, 10);
  return `${hour % 12 || 12}:${minutes} ${hour >= 12 ? 'PM' : 'AM'}`;
};

export interface BookingDoctor {
  id: string;
  name: string;
  specialization: string;
  fee: number;
  consultationTypes?: string[];
}

/** Form values, live slots and all the checks behind the booking dialog */
export function useBooking(doctor: BookingDoctor, isOpen: boolean, onClose: () => void) {
  const [formData, setFormData] = useState({
    patientName: '',
    email: '',
    phone: '',
    age: '',
    preferredDate: '',
    preferredTime: '',
    consultationType: '',
    symptoms: '',
    notes: ''
  });
  const [patientBookedSlots, setPatientBookedSlots] = useState<Array<{ time: string; doctorName: string }>>([]);
  const [dailyAppointmentCount, setDailyAppointmentCount] = useState(0);
  // Daily booking limit set by the admin (returned with the patient's slots)
  const [dailyLimit, setDailyLimit] = useState(3);
  const limitReached = dailyAppointmentCount >= dailyLimit;
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [hasExistingAppointment, setHasExistingAppointment] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [availableSlots, setAvailableSlots] = useState<string[]>([]);
  const [doctorAvailability, setDoctorAvailability] = useState<Record<string, boolean> | null>(null);
  const [isDayAvailable, setIsDayAvailable] = useState(true);
  const [unavailableMessage, setUnavailableMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  // Booking window from the server: the clinic's today and how far ahead patients may book
  const [bookingWindow, setBookingWindow] = useState({ today: format(new Date(), 'yyyy-MM-dd'), maxDaysAhead: 90 });
  const [slotClock, setSlotClock] = useState<SlotClock | null>(null);
  // Re-render every 30 s so slots that pass while the dialog is open disappear
  const [tick, setTick] = useState(0);
  // Only the newest slot request may update the list (fast date/type changes)
  const slotRequestId = useRef(0);

  useEffect(() => {
    if (isOpen) {
      fetchProfileAndAutofill();
      checkExistingAppointment();
      fetchDoctorAvailability();
    } else {
      // Reset calendar state when dialog closes
      setSelectedDate(undefined);
      setAvailableSlots([]);
      setIsDayAvailable(true);
      setUnavailableMessage('');
      setSlotClock(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const timer = setInterval(() => setTick((t) => t + 1), 30_000);
    return () => clearInterval(timer);
  }, [isOpen]);

  /** Slots still far enough in the future right now (the server list ages while the dialog is open) */
  const bookableSlots = useMemo(() => {
    if (!slotClock || formData.preferredDate !== slotClock.today) return availableSlots;
    const elapsed = Math.floor((Date.now() - slotClock.receivedAt) / 60_000);
    const earliest = slotClock.nowMinutes + elapsed + slotClock.minLeadMinutes;
    return availableSlots.filter((time) => toMinutes(time) >= earliest);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [availableSlots, slotClock, formData.preferredDate, tick]);

  // The chosen time just passed: clear it so it cannot be submitted
  useEffect(() => {
    if (formData.preferredTime && availableSlots.length > 0 && !bookableSlots.includes(formData.preferredTime)) {
      setFormData((prev) => ({ ...prev, preferredTime: '' }));
      toast.error('That time was just taken', { description: 'Choose another time.' });
    }
  }, [bookableSlots]);

  const checkExistingAppointment = async () => {
    try {
      const doctorId = doctor.id;
      const response = await apiFetch<{ appointments: Visit[] }>('/api/appointments/me');
      
      setHasExistingAppointment(response.appointments.some((visit) =>
        ['pending', 'confirmed'].includes(visit.status) && (visit.doctor?._id || visit.doctor?.id) === doctorId && startsAt(visit).getTime() > Date.now()));
    } catch (error) {
      console.error('Failed to check existing appointments:', error);
    }
  };

  useEffect(() => {
    if (formData.preferredDate && doctor.id && formData.consultationType) {
      fetchAvailableSlots(formData.preferredDate, formData.consultationType);
      fetchPatientBookedSlots(formData.preferredDate);
    }
  }, [formData.preferredDate, formData.consultationType, doctor.id]);

  const fetchDoctorAvailability = async () => {
    try {
      const doctorId = doctor.id;
      const now = new Date();
      
      const response = await apiFetch<{ availableDays: Record<string, boolean>; today?: string; maxDaysAhead?: number }>(
        `/api/appointments/doctor-availability/${doctorId}/${now.getFullYear()}/${now.getMonth() + 1}`
      );
      
      setDoctorAvailability(response.availableDays);
      if (response.today) {
        setBookingWindow({ today: response.today, maxDaysAhead: response.maxDaysAhead ?? 90 });
      }
    } catch (error) {
      console.error('Failed to fetch doctor availability:', error);
    }
  };

  const fetchAvailableSlots = async (date: string, consultationType?: string) => {
    const requestId = ++slotRequestId.current;
    try {
      setLoadingSlots(true);
      const doctorId = doctor.id;
      const type = consultationType || formData.consultationType || 'in-person';
      
      const response = await apiFetch<{ 
        availableSlots: string[];
        bookedSlots: string[];
        isAvailable: boolean;
        reason?: string;
        message?: string;
        remainingSlots?: number;
        today: string;
        nowMinutes: number;
        minLeadMinutes: number;
      }>(`/api/video-consultation/available-slots/${doctorId}/${date}?consultationType=${encodeURIComponent(type)}`);
      if (requestId !== slotRequestId.current) return; // a newer request is on its way
      
      setAvailableSlots(response.availableSlots || []);
      setIsDayAvailable(response.isAvailable);
      setUnavailableMessage(response.isAvailable ? '' : response.message || 'The doctor is not available on this date.');
      setSlotClock({ today: response.today, nowMinutes: response.nowMinutes, minLeadMinutes: response.minLeadMinutes, receivedAt: Date.now() });
      
    } catch (error) {
      if (requestId !== slotRequestId.current) return;
      console.error('Failed to fetch available slots:', error);
      setAvailableSlots([]);
      setIsDayAvailable(false);
      setUnavailableMessage((error as Error).message || 'Could not load time slots. Please try again.');
    } finally {
      if (requestId === slotRequestId.current) setLoadingSlots(false);
    }
  };

  const fetchPatientBookedSlots = async (date: string) => {
    try {
      const response = await apiFetch<{ 
        bookedSlots: Array<{ time: string; doctorName: string }>;
        appointmentCount: number;
        dailyLimit: number;
        maxReached: boolean;
      }>(`/api/appointments/patient-slots/${date}`);
      
      setPatientBookedSlots(response.bookedSlots || []);
      setDailyAppointmentCount(response.appointmentCount || 0);
      setDailyLimit(response.dailyLimit);
      
    } catch (error) {
      console.error('Failed to fetch patient booked slots:', error);
      setPatientBookedSlots([]);
      setDailyAppointmentCount(0);
    }
  };

  const fetchProfileAndAutofill = async () => {
    try {
      const response = await apiFetch<{ user: { name?: string; email?: string; phone?: string; dateOfBirth?: string } }>('/api/auth/me');
      const profile = response.user;
      
      setFormData(prev => ({
        ...prev,
        patientName: profile.name || '',
        email: profile.email || '',
        phone: profile.phone || '',
        age: String(ageFrom(profile.dateOfBirth) ?? '')
      }));
    } catch (error) {
      console.error('Failed to fetch profile:', error);
    }
  };

  const submit = async () => {
    if (submitting) return;
    if (!formData.patientName || !formData.email || !formData.phone || !formData.age || !formData.preferredDate || !formData.preferredTime || !formData.consultationType) {
      toast.error('Fill in every field marked with a star');
      return;
    }
    const phoneDigits = formData.phone.replace(/\D/g, '');
    if (phoneDigits.length < 7 || phoneDigits.length > 15) {
      toast.error('Check the phone number', { description: 'It needs 7 to 15 digits.' });
      return;
    }
    const age = Number(formData.age);
    if (!Number.isInteger(age) || age < 0 || age > 120) {
      toast.error('Check the age');
      return;
    }

    // Check if daily limit reached
    if (limitReached) {
      toast.error('No more bookings on this day', { description: `You already have ${dailyLimit} appointments. Choose another day or cancel one of them.` });
      return;
    }

    // The slot may have passed while the form was open
    if (!bookableSlots.includes(formData.preferredTime)) {
      toast.error('That time was just taken', { description: 'Choose another time.' });
      return;
    }

    // Check if patient already has an appointment at this time with another doctor
    const patientTimeConflict = patientBookedSlots.find(slot => slot.time === formData.preferredTime);
    if (patientTimeConflict) {
      toast.error('You are busy at that time', { description: `You already have an appointment at ${to12h(formData.preferredTime)} with ${patientTimeConflict.doctorName}.` });
      return;
    }

    setSubmitting(true);
    try {
      await apiFetch(
        '/api/appointments',
        {
          method: 'POST',
          body: JSON.stringify({
            doctorId: doctor.id,
            patientName: formData.patientName.trim(),
            patientEmail: formData.email.trim(),
            patientPhone: formData.phone.trim(),
            patientAge: age,
            preferredDate: formData.preferredDate,
            preferredTime: formData.preferredTime,
            consultationType: formData.consultationType,
            symptoms: formData.symptoms,
            notes: formData.notes,
          })
        }
      );
      toast.success('Request sent', { description: `${doctor.name}, ${format(parseISO(formData.preferredDate), 'd MMMM')} at ${to12h(formData.preferredTime)}. You will be notified when the doctor confirms.` });
      setFormData({ patientName: '', email: '', phone: '', age: '', preferredDate: '', preferredTime: '', consultationType: '', symptoms: '', notes: '' });
      setSelectedDate(undefined);
      setPatientBookedSlots([]);
      setDailyAppointmentCount(0);
      onClose();
    } catch (err) {
      toast.error('Booking failed', { description: (err as Error).message || 'Please try again.' });
      // Someone may have taken the slot: show the current free slots
      setFormData(prev => ({ ...prev, preferredTime: '' }));
      fetchAvailableSlots(formData.preferredDate, formData.consultationType);
      fetchPatientBookedSlots(formData.preferredDate);
    } finally {
      setSubmitting(false);
    }
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleDateSelect = (date: Date) => {
    if (isDateDisabled(date)) return;
    setSelectedDate(date);
    // A time picked for another date may not exist on this one
    setFormData(prev => ({ ...prev, preferredDate: format(date, 'yyyy-MM-dd'), preferredTime: '' }));
  };

  const lastBookableDate = format(addDays(parseISO(bookingWindow.today), bookingWindow.maxDaysAhead), 'yyyy-MM-dd');

  const isDateDisabled = (date: Date) => {
    const day = format(date, 'yyyy-MM-dd');
    // Before the clinic's today, or beyond the booking window
    if (day < bookingWindow.today || day > lastBookableDate) return true;
    // A day missing from the doctor's schedule is a day off
    if (doctorAvailability && doctorAvailability[DAY_NAMES[date.getDay()]] !== true) return true;
    return false;
  };

  /** Every day in the booking window, for the day strip */
  const days = Array.from({ length: bookingWindow.maxDaysAhead + 1 }, (_, i) => addDays(parseISO(bookingWindow.today), i));

  const chooseType = (consultationType: string) =>
    // New type = new slot grid; the effect above refetches the slots
    setFormData((prev) => ({ ...prev, consultationType, preferredTime: '' }));

  return {
    form: formData, set: handleInputChange, chooseType, chooseDate: handleDateSelect, submit, submitting,
    days, selectedDate, isDateDisabled,
    slots: bookableSlots, loadingSlots, isDayAvailable, unavailableMessage, patientBookedSlots,
    dailyLimit, limitReached, hasExistingAppointment,
  };
}
