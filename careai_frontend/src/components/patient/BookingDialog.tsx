import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar, Clock, User, Phone, Mail, FileText, ChevronLeft, ChevronRight, Video, Building } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api';
import { format, addMonths, subMonths, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isSameDay, addDays, parseISO } from 'date-fns';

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
const to12h = (time: string) => {
  const [hours, minutes] = time.split(':');
  const hour = parseInt(hours, 10);
  return `${hour % 12 || 12}:${minutes} ${hour >= 12 ? 'PM' : 'AM'}`;
};

interface BookingDialogProps {
  isOpen: boolean;
  onClose: () => void;
  doctor: {
    id: string;
    name: string;
    specialization: string;
    fee: string;
    consultationTypes?: string[];
  };
}

const BookingDialog: React.FC<BookingDialogProps> = ({ isOpen, onClose, doctor }) => {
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
  const [bookedSlots, setBookedSlots] = useState<string[]>([]);
  const [patientBookedSlots, setPatientBookedSlots] = useState<Array<{ time: string; doctorName: string }>>([]);
  const [dailyAppointmentCount, setDailyAppointmentCount] = useState(0);
  // Daily booking limit set by the admin (returned with the patient's slots)
  const [dailyLimit, setDailyLimit] = useState(3);
  const limitReached = dailyAppointmentCount >= dailyLimit;
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [hasExistingAppointment, setHasExistingAppointment] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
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
      setCurrentMonth(new Date());
      setIsCalendarOpen(false);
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
      toast.error('Time slot no longer available', { description: 'Please choose another time.' });
    }
  }, [bookableSlots]);

  useEffect(() => {
    if (isOpen && doctor.id) {
      fetchDoctorAvailability();
    }
  }, [currentMonth]);

  const checkExistingAppointment = async () => {
    try {
      const doctorId = doctor.id;
      const response = await apiFetch<{ appointments: any[] }>('/api/appointments/me');
      
      // Filter for only active, future appointments with this doctor
      const activeAppointments = response.appointments.filter((apt: any) => {
        // Must be pending or confirmed status (not cancelled, completed, declined, expired)
        const isActiveStatus = apt.status === 'pending' || apt.status === 'confirmed';
        
        // Must be for this doctor
        const aptDoctorId = apt.doctor?._id || apt.doctor?.id || apt.doctor?.user?._id;
        const isSameDoctor = aptDoctorId === doctorId;
        
        // Check if appointment is in the future
        const appointmentDate = new Date(apt.preferredDate);
        const [hours, minutes] = apt.preferredTime.split(':').map(Number);
        appointmentDate.setHours(hours, minutes, 0, 0);
        const isFuture = appointmentDate > new Date();
        
        return isActiveStatus && isSameDoctor && isFuture;
      });
      
      const hasActiveAppointment = activeAppointments.length > 0;
      setHasExistingAppointment(hasActiveAppointment);
      
      if (hasActiveAppointment) {
        toast.error('Existing Appointment', { description: `You already have an active appointment with ${doctor.name}. Please complete or cancel it before booking another.`, duration: 5000 });
      }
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
      const year = currentMonth.getFullYear();
      const month = currentMonth.getMonth() + 1;
      
      const response = await apiFetch<{ availableDays: Record<string, boolean>; availability: any[]; today?: string; maxDaysAhead?: number }>(
        `/api/appointments/doctor-availability/${doctorId}/${year}/${month}`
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
      setBookedSlots(response.bookedSlots || []);
      setIsDayAvailable(response.isAvailable);
      setUnavailableMessage(response.isAvailable ? '' : response.message || 'The doctor is not available on this date.');
      setSlotClock({ today: response.today, nowMinutes: response.nowMinutes, minLeadMinutes: response.minLeadMinutes, receivedAt: Date.now() });
      
      if (!response.isAvailable) {
        const title = response.reason === 'fully_booked' ? 'Fully Booked'
          : response.reason === 'no_slots_left' ? 'No Slots Left'
          : 'Doctor Not Available';
        toast.error(title, { description: response.message || 'Please choose another date.', duration: 4000 });
      } else if (response.remainingSlots && response.remainingSlots <= 3) {
        toast.success('Limited Availability', { description: `Only ${response.remainingSlots} booking${response.remainingSlots !== 1 ? 's' : ''} left for this date.`, duration: 3000 });
      }
    } catch (error: any) {
      if (requestId !== slotRequestId.current) return;
      console.error('Failed to fetch available slots:', error);
      setAvailableSlots([]);
      setBookedSlots([]);
      setIsDayAvailable(false);
      setUnavailableMessage(error?.message || 'Could not load time slots. Please try again.');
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
      
      if (response.maxReached) {
        toast.error('Daily Limit Reached', { description: `You have already booked ${response.dailyLimit} appointments for this date. Please choose a different date.`, duration: 5000 });
      }
    } catch (error) {
      console.error('Failed to fetch patient booked slots:', error);
      setPatientBookedSlots([]);
      setDailyAppointmentCount(0);
    }
  };

  const fetchProfileAndAutofill = async () => {
    try {
      const response = await apiFetch<{ user: any }>('/api/auth/me');
      const profile = response.user;
      
      // Calculate age from DOB if available
      let calculatedAge = '';
      if (profile.dateOfBirth) {
        const birthDate = new Date(profile.dateOfBirth);
        const today = new Date();
        let age = today.getFullYear() - birthDate.getFullYear();
        const monthDiff = today.getMonth() - birthDate.getMonth();
        if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
          age--;
        }
        calculatedAge = age.toString();
      }

      setFormData(prev => ({
        ...prev,
        patientName: profile.name || '',
        email: profile.email || '',
        phone: profile.phone || '',
        age: calculatedAge
      }));
    } catch (error) {
      console.error('Failed to fetch profile:', error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!formData.patientName || !formData.email || !formData.phone || !formData.age || !formData.preferredDate || !formData.preferredTime || !formData.consultationType) {
      toast.error('Missing Information', { description: 'Please fill in all required fields.' });
      return;
    }
    const phoneDigits = formData.phone.replace(/\D/g, '');
    if (phoneDigits.length < 7 || phoneDigits.length > 15) {
      toast.error('Invalid Phone Number', { description: 'Please enter a valid phone number.' });
      return;
    }
    const age = Number(formData.age);
    if (!Number.isInteger(age) || age < 0 || age > 120) {
      toast.error('Invalid Age', { description: 'Please enter a valid age.' });
      return;
    }

    // Check if daily limit reached
    if (limitReached) {
      toast.error('Daily Limit Reached', { description: `You have already booked ${dailyLimit} appointments for this date. Please choose a different date or cancel an existing appointment.` });
      return;
    }

    // The slot may have passed while the form was open
    if (!bookableSlots.includes(formData.preferredTime)) {
      toast.error('Time Slot Unavailable', { description: 'This time is no longer available. Please select a different time.' });
      return;
    }

    // Check if patient already has an appointment at this time with another doctor
    const patientTimeConflict = patientBookedSlots.find(slot => slot.time === formData.preferredTime);
    if (patientTimeConflict) {
      toast.error('Time Conflict', { description: `You already have an appointment at ${to12h(formData.preferredTime)} with ${patientTimeConflict.doctorName}. Please select a different time.` });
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
      toast.success('Appointment Requested!', { description: `Your request with ${doctor.name} for ${format(parseISO(formData.preferredDate), 'PPP')} at ${to12h(formData.preferredTime)} was sent. You will be notified when the doctor confirms.` });
      setFormData({ patientName: '', email: '', phone: '', age: '', preferredDate: '', preferredTime: '', consultationType: '', symptoms: '', notes: '' });
      setSelectedDate(undefined);
      setCurrentMonth(new Date());
      setBookedSlots([]);
      setPatientBookedSlots([]);
      setDailyAppointmentCount(0);
      onClose();
    } catch (err: any) {
      toast.error('Booking failed', { description: err?.message || 'Please try again.' });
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
    setIsCalendarOpen(false);
  };

  const getDaysInMonth = () => {
    const start = startOfMonth(currentMonth);
    const end = endOfMonth(currentMonth);
    const days = eachDayOfInterval({ start, end });
    
    // Get day of week for first day (0 = Sunday, 1 = Monday, etc.)
    const firstDayOfWeek = start.getDay();
    
    // Add empty slots for days before month starts
    const emptyDays = Array(firstDayOfWeek).fill(null);
    
    return [...emptyDays, ...days];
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

  const canGoToPrevMonth = format(currentMonth, 'yyyy-MM') > bookingWindow.today.slice(0, 7);
  const canGoToNextMonth = format(currentMonth, 'yyyy-MM') < lastBookableDate.slice(0, 7);
  const todayDate = parseISO(bookingWindow.today);

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[650px] max-w-[95vw] max-h-[90vh] overflow-y-auto rounded-2xl p-0">
        {/* Enhanced Header with Visual Hierarchy - Responsive */}
        <DialogHeader className="space-y-3 p-4 sm:p-6 pb-4 sm:pb-6 border-b border-slate-100 dark:border-slate-800 sticky top-0 bg-background z-10">
          <div className="flex items-start gap-3 sm:gap-4">
            <div className="flex-shrink-0 w-10 h-10 sm:w-12 sm:h-12 bg-gradient-to-br from-primary to-primary/80 rounded-xl flex items-center justify-center shadow-lg">
              <Calendar className="h-5 w-5 sm:h-6 sm:w-6 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <DialogTitle className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 mb-2 leading-tight">
                Book Appointment with {doctor.name}
              </DialogTitle>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 bg-primary/10 text-primary rounded-full text-xs sm:text-sm font-semibold">
                  {doctor.specialization}
                </span>
                <span className="text-sm text-slate-600 dark:text-slate-400">•</span>
                <span className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300">
                  {doctor.fee}
                </span>
              </div>
            </div>
          </div>
        </DialogHeader>

        {hasExistingAppointment && (
          <div className="mx-4 sm:mx-6 mt-4 p-3 sm:p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl">
            <div className="flex items-start gap-2">
              <div className="flex-shrink-0 w-5 h-5 bg-amber-500 rounded-full flex items-center justify-center mt-0.5">
                <span className="text-white text-xs font-bold">!</span>
              </div>
              <div className="flex-1">
                <p className="text-sm font-semibold text-amber-900 dark:text-amber-100">
                  Existing Appointment Found
                </p>
                <p className="text-xs text-amber-700 dark:text-amber-300 mt-1">
                  You already have an active appointment with {doctor.name}. Please complete or cancel your existing appointment before booking a new one.
                </p>
              </div>
            </div>
          </div>
        )}

        {limitReached && formData.preferredDate && (
          <div className="mx-4 sm:mx-6 mt-4 p-3 sm:p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl">
            <div className="flex items-start gap-2">
              <div className="flex-shrink-0 w-5 h-5 bg-red-500 rounded-full flex items-center justify-center mt-0.5">
                <span className="text-white text-xs font-bold">✕</span>
              </div>
              <div className="flex-1">
                <p className="text-sm font-semibold text-red-900 dark:text-red-100">
                  Daily Appointment Limit Reached
                </p>
                <p className="text-xs text-red-700 dark:text-red-300 mt-1">
                  You have already booked {dailyLimit} appointments for this date. Please choose a different date or cancel an existing appointment.
                </p>
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-6 p-4 sm:p-6 pt-4 sm:pt-6">
          {/* Section 1: Personal Information - Responsive */}
          <div className="space-y-3 sm:space-y-4">
            <div className="flex items-center gap-2 mb-3 sm:mb-4">
              <div className="w-7 h-7 sm:w-8 sm:h-8 bg-primary/10 rounded-lg flex items-center justify-center flex-shrink-0">
                <User className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-primary" />
              </div>
              <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100">
                Personal Information
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <div className="space-y-2">
                <Label 
                  htmlFor="patientName" 
                  className="text-sm font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5"
                >
                  <User className="h-3.5 w-3.5 text-primary" />
                  Full Name *
                </Label>
                <Input
                  id="patientName"
                  value={formData.patientName}
                  onChange={(e) => handleInputChange('patientName', e.target.value)}
                  placeholder="Enter your full name"
                  className="h-10 sm:h-11 rounded-xl border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-primary/20 transition-all text-sm sm:text-base"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label 
                  htmlFor="phone" 
                  className="text-sm font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5"
                >
                  <Phone className="h-3.5 w-3.5 text-primary" />
                  Phone Number *
                </Label>
                <Input
                  id="phone"
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => handleInputChange('phone', e.target.value)}
                  placeholder="Enter your phone number"
                  className="h-10 sm:h-11 rounded-xl border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-primary/20 transition-all text-sm sm:text-base"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <div className="space-y-2">
                <Label 
                  htmlFor="email" 
                  className="text-sm font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5"
                >
                  <Mail className="h-3.5 w-3.5 text-primary" />
                  Email Address *
                </Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => handleInputChange('email', e.target.value)}
                  placeholder="Enter your email address"
                  className="h-10 sm:h-11 rounded-xl border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-primary/20 transition-all text-sm sm:text-base"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label 
                  htmlFor="age" 
                  className="text-sm font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5"
                >
                  <User className="h-3.5 w-3.5 text-primary" />
                  Age *
                </Label>
                <Input
                  id="age"
                  type="number"
                  min="1"
                  max="150"
                  value={formData.age}
                  onChange={(e) => handleInputChange('age', e.target.value)}
                  placeholder="Enter your age"
                  className="h-10 sm:h-11 rounded-xl border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-primary/20 transition-all text-sm sm:text-base"
                  required
                />
              </div>
            </div>
          </div>

          {/* Section 2: Appointment Details - Responsive */}
          <div className="space-y-3 sm:space-y-4 pt-4 sm:pt-6 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2 mb-3 sm:mb-4">
              <div className="w-7 h-7 sm:w-8 sm:h-8 bg-primary/10 rounded-lg flex items-center justify-center flex-shrink-0">
                <Calendar className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-primary" />
              </div>
              <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100">
                Appointment Details
              </h3>
            </div>

            <div className="space-y-2">
              <Label 
                htmlFor="consultationType"
                className="text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Consultation Type *
              </Label>
              <Select value={formData.consultationType} onValueChange={(value) => {
                // New type = new slot grid; the effect above refetches the slots
                setFormData(prev => ({ ...prev, consultationType: value, preferredTime: '' }));
              }}>
                <SelectTrigger className="h-10 sm:h-11 rounded-xl border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-primary/20 transition-all">
                  <SelectValue placeholder="Select consultation type" />
                </SelectTrigger>
                <SelectContent>
                  {/* Show only consultation types enabled by doctor */}
                  {(!doctor.consultationTypes || doctor.consultationTypes.length === 0 || 
                    doctor.consultationTypes.some(type => type.toLowerCase().includes('video'))) && (
                    <SelectItem value="video">
                      <div className="flex items-center gap-2">
                        <Video className="h-4 w-4 text-blue-500" />
                        <div className="flex flex-col items-start">
                          <span className="text-sm sm:text-base">Video Consultation</span>
                          <span className="text-xs text-muted-foreground">15 min session • Online</span>
                        </div>
                      </div>
                    </SelectItem>
                  )}
                  {(!doctor.consultationTypes || doctor.consultationTypes.length === 0 || 
                    doctor.consultationTypes.some(type => type.toLowerCase().includes('person'))) && (
                    <SelectItem value="in-person">
                      <div className="flex items-center gap-2">
                        <Building className="h-4 w-4 text-purple-500" />
                        <div className="flex flex-col items-start">
                          <span className="text-sm sm:text-base">In-Person Visit</span>
                          <span className="text-xs text-muted-foreground">30 min session • At clinic</span>
                        </div>
                      </div>
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>
              {formData.consultationType === 'video' && (
                <p className="text-xs text-blue-600 dark:text-blue-400 flex items-center gap-1 mt-1">
                  <Video className="h-3 w-3" />
                  Video consultations are limited to 15 minutes with a 10-minute gap between sessions.
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <div className="space-y-2">
                <Label 
                  htmlFor="preferredDate" 
                  className="text-sm font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5"
                >
                  <Calendar className="h-3.5 w-3.5 text-primary" />
                  Preferred Date *
                </Label>
                <Popover open={isCalendarOpen} onOpenChange={setIsCalendarOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className="w-full h-10 sm:h-11 rounded-xl border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 justify-start text-left font-normal transition-all"
                    >
                      <Calendar className="mr-2 h-4 w-4 text-primary" />
                      {selectedDate ? format(selectedDate, 'PPP') : <span className="text-slate-500">Select date</span>}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0 rounded-2xl shadow-2xl border-slate-200 dark:border-slate-700" align="start">
                    <div className="p-4 space-y-4">
                      {/* Calendar Header */}
                      <div className="flex items-center justify-between">
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-8 w-8 rounded-lg hover:bg-primary/10 transition-all"
                          onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
                          disabled={!canGoToPrevMonth}
                          aria-label="Previous month"
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </Button>
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {format(currentMonth, 'MMMM, yyyy')}
                        </div>
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-8 w-8 rounded-lg hover:bg-primary/10 transition-all"
                          onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
                          disabled={!canGoToNextMonth}
                          aria-label="Next month"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </Button>
                      </div>

                      {/* Day Headers */}
                      <div className="grid grid-cols-7 gap-1 text-center">
                        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((day) => (
                          <div key={day} className="text-xs font-semibold text-slate-600 dark:text-slate-400 py-2">
                            {day}
                          </div>
                        ))}
                      </div>

                      {/* Calendar Grid */}
                      <div className="grid grid-cols-7 gap-1">
                        {getDaysInMonth().map((day, idx) => {
                          if (!day) {
                            return <div key={`empty-${idx}`} className="h-10" />;
                          }

                          const isSelected = selectedDate && isSameDay(day, selectedDate);
                          const isTodayDate = isSameDay(day, todayDate);
                          const isCurrentMonth = isSameMonth(day, currentMonth);
                          const isDisabled = isDateDisabled(day);

                          return (
                            <Button
                              key={day.toISOString()}
                              variant="ghost"
                              className={`h-10 w-10 p-0 rounded-lg font-medium transition-all ${
                                isSelected
                                  ? 'bg-primary text-white hover:bg-primary/90 shadow-lg scale-105'
                                  : isTodayDate
                                  ? 'bg-primary/10 text-primary hover:bg-primary/20 border-2 border-primary/30'
                                  : isCurrentMonth
                                  ? 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-900 dark:text-slate-100'
                                  : 'text-slate-400 dark:text-slate-600 hover:bg-slate-50 dark:hover:bg-slate-900'
                              } ${
                                isDisabled ? 'opacity-30 cursor-not-allowed hover:bg-transparent' : ''
                              }`}
                              onClick={() => !isDisabled && handleDateSelect(day)}
                              disabled={isDisabled}
                            >
                              {format(day, 'd')}
                            </Button>
                          );
                        })}
                      </div>

                      {/* Footer Actions */}
                      <div className="space-y-3">
                        <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-700">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-xs hover:bg-primary/10 text-primary font-medium rounded-lg"
                            onClick={() => {
                              setSelectedDate(undefined);
                              setFormData(prev => ({ ...prev, preferredDate: '' }));
                            }}
                          >
                            Clear
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-xs hover:bg-primary/10 text-primary font-medium rounded-lg"
                            onClick={() => handleDateSelect(todayDate)}
                            disabled={isDateDisabled(todayDate)}
                          >
                            Today
                          </Button>
                        </div>
                        
                        {/* Legend */}
                        <div className="px-2 py-2 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
                          <p className="text-xs text-slate-600 dark:text-slate-400 mb-1.5 font-medium">Legend:</p>
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 text-xs">
                              <div className="w-3 h-3 rounded bg-primary"></div>
                              <span className="text-slate-600 dark:text-slate-400">Selected date</span>
                            </div>
                            <div className="flex items-center gap-2 text-xs">
                              <div className="w-3 h-3 rounded border-2 border-primary/30 bg-primary/10"></div>
                              <span className="text-slate-600 dark:text-slate-400">Today</span>
                            </div>
                            <div className="flex items-center gap-2 text-xs">
                              <div className="w-3 h-3 rounded bg-slate-300 opacity-30"></div>
                              <span className="text-slate-600 dark:text-slate-400">Unavailable (day off or outside booking window)</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </PopoverContent>
                </Popover>
              </div>

              <div className="space-y-2">
                <Label 
                  htmlFor="preferredTime" 
                  className="text-sm font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5"
                >
                  <Clock className="h-3.5 w-3.5 text-primary" />
                  Preferred Time *
                </Label>
                <Select 
                  value={formData.preferredTime} 
                  onValueChange={(value) => handleInputChange('preferredTime', value)}
                  disabled={!formData.consultationType || !formData.preferredDate || loadingSlots || limitReached || !isDayAvailable || bookableSlots.length === 0}
                >
                  <SelectTrigger className="h-10 sm:h-11 rounded-xl border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-primary/20 transition-all">
                    <SelectValue placeholder={
                      !formData.consultationType ? "Choose consultation type first" :
                      !formData.preferredDate ? "Choose a date first" :
                      loadingSlots ? "Loading slots..." : 
                      !isDayAvailable ? "No slots on this date" :
                      limitReached ? "Daily limit reached" : 
                      bookableSlots.length === 0 ? "No slots left" :
                      "Select time"
                    } />
                  </SelectTrigger>
                  <SelectContent>
                    {bookableSlots.map((time) => {
                      const patientBooking = patientBookedSlots.find(slot => slot.time === time);
                      const label = to12h(time);
                      return (
                        <SelectItem key={time} value={time} disabled={!!patientBooking}>
                          {patientBooking ? `${label} (Booked with ${patientBooking.doctorName})` : label}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
                {formData.preferredDate && formData.consultationType && !loadingSlots && (
                  <div className="space-y-1">
                    {isDayAvailable && bookableSlots.length > 0 && (
                      <p className="text-xs text-green-600">
                        {bookableSlots.length} slot(s) available
                      </p>
                    )}
                    {bookedSlots.length > 0 && isDayAvailable && (
                      <p className="text-xs text-amber-600">
                        {bookedSlots.length} slot(s) already booked
                      </p>
                    )}
                    {patientBookedSlots.length > 0 && (
                      <p className="text-xs text-blue-600">
                        You have {patientBookedSlots.length} appointment(s) on this date ({Math.max(0, dailyLimit - dailyAppointmentCount)} remaining)
                      </p>
                    )}
                    {(!isDayAvailable || bookableSlots.length === 0) && (
                      <p className="text-xs text-red-600">
                        ⚠️ {unavailableMessage || 'No more slots are left on this date. Please choose another date.'}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Section 3: Medical Information - Responsive */}
          <div className="space-y-3 sm:space-y-4 pt-4 sm:pt-6 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2 mb-3 sm:mb-4">
              <div className="w-7 h-7 sm:w-8 sm:h-8 bg-primary/10 rounded-lg flex items-center justify-center flex-shrink-0">
                <FileText className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-primary" />
              </div>
              <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100">
                Medical Information
              </h3>
            </div>

            <div className="space-y-2">
              <Label 
                htmlFor="symptoms" 
                className="text-sm font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5"
              >
                <FileText className="h-3.5 w-3.5 text-primary" />
                Current Symptoms
              </Label>
              <Textarea
                id="symptoms"
                value={formData.symptoms}
                onChange={(e) => handleInputChange('symptoms', e.target.value)}
                placeholder="Describe your current symptoms or health concerns in detail..."
                className="min-h-[80px] sm:min-h-[100px] rounded-xl border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-primary/20 transition-all resize-none text-sm sm:text-base"
              />
              <p className="text-xs text-slate-500">
                Please provide as much detail as possible to help the doctor prepare for your consultation.
              </p>
            </div>

            <div className="space-y-2">
              <Label 
                htmlFor="notes"
                className="text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Additional Notes
              </Label>
              <Textarea
                id="notes"
                value={formData.notes}
                onChange={(e) => handleInputChange('notes', e.target.value)}
                placeholder="Any additional information you'd like the doctor to know (allergies, medications, etc.)..."
                className="min-h-[60px] sm:min-h-[80px] rounded-xl border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-primary/20 transition-all resize-none text-sm sm:text-base"
              />
            </div>
          </div>

          {/* Action Buttons - Enhanced & Responsive */}
          <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3 pt-4 sm:pt-6 border-t border-slate-100 dark:border-slate-800 sticky bottom-0 bg-background pb-1 -mb-1">
            <Button 
              type="button" 
              variant="outline" 
              onClick={onClose} 
              className="flex-1 h-11 sm:h-12 rounded-xl font-medium border-2 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all text-sm sm:text-base"
            >
              Cancel
            </Button>
            <Button 
              type="submit" 
              disabled={hasExistingAppointment || limitReached || submitting}
              className="flex-1 h-11 sm:h-12 rounded-xl font-semibold bg-gradient-to-r from-primary to-primary/90 hover:from-primary/90 hover:to-primary shadow-lg hover:shadow-xl hover:scale-[1.02] transition-all duration-200 text-sm sm:text-base disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
            >
              <Calendar className="h-4 w-4 mr-2" />
              {hasExistingAppointment ? 'Already Booked' : limitReached ? 'Daily Limit Reached' : submitting ? 'Booking...' : 'Confirm Appointment'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default BookingDialog;