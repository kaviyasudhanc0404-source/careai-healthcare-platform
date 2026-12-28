import mongoose from 'mongoose';
import { Appointment, IAppointment, appointmentStart } from '../models/Appointment.js';
import { IDoctor } from '../models/Doctor.js';
import { VideoConsultation } from '../models/VideoConsultation.js';
import { getSettings } from './settingsService.js';
import { VIDEO_CONSULTATION_DURATION } from './jitsiService.js';
import { notifyUsers } from './notificationService.js';
import {
  addDays,
  clinicNow,
  clinicToday,
  dayName,
  fromMinutes,
  isValidDate,
  isValidTime,
  toMinutes,
} from '../lib/clinicTime.js';

/**
 * Every booking rule lives here, so the slot list the patient sees, a new booking,
 * a reschedule and the after-insert race check can never disagree.
 */

export const ACTIVE_STATUSES = ['pending', 'confirmed'] as const;
export const BOOKABLE_TYPES = ['video', 'in-person'] as const;
export type BookableType = (typeof BOOKABLE_TYPES)[number];

/** A slot must start at least this many minutes from now (time for the doctor to accept) */
export const MIN_LEAD_MINUTES = 30;
/** How far ahead patients can book */
export const MAX_DAYS_AHEAD = 90;

const VIDEO_GAP_MINUTES = 10;
/** Minutes of the doctor's day one appointment occupies, and the grid slots start on */
const RULES: Record<string, { block: number; length: number; step: number }> = {
  video: { block: VIDEO_CONSULTATION_DURATION + VIDEO_GAP_MINUTES, length: VIDEO_CONSULTATION_DURATION, step: 15 },
  'in-person': { block: 30, length: 30, step: 30 },
  phone: { block: 30, length: 30, step: 30 },
};
const ruleFor = (type: string) => RULES[type] ?? RULES['in-person'];

export class BookingError extends Error {
  constructor(public status: number, message: string, public code = 'booking_error') {
    super(message);
  }
}

type Booking = Pick<IAppointment, 'preferredTime' | 'consultationType'>;

/** Do two appointments on the same day overlap (each including its gap)? */
function overlaps(time: string, type: string, other: Booking): boolean {
  const start = toMinutes(time);
  const otherStart = toMinutes(other.preferredTime);
  return start < otherStart + ruleFor(other.consultationType).block && otherStart < start + ruleFor(type).block;
}

/** The doctor's working hours on this date, or null on a day off */
export function workingHours(doctor: IDoctor, date: string): { start: number; end: number } | null {
  const day = doctor.availability?.find((a) => a.day?.toLowerCase() === dayName(date) && a.enabled);
  if (!day || !isValidTime(day.start) || !isValidTime(day.end)) return null;
  const start = toMinutes(day.start);
  const end = toMinutes(day.end);
  return end > start ? { start, end } : null;
}

/** Consultation types the doctor offers (none set = both, as the profile page shows) */
export function offersType(doctor: IDoctor, type: string): boolean {
  const types = (doctor.consultationTypes || []).map((t) => t.toLowerCase());
  if (types.length === 0) return true;
  return types.some((t) => (type === 'video' ? t.includes('video') : t.includes('person')));
}

/** All start times on the doctor's grid for this day and type (ignores bookings and the clock) */
function gridSlots(hours: { start: number; end: number }, type: string): string[] {
  const { length, step } = ruleFor(type);
  const slots: string[] = [];
  for (let t = hours.start; t + length <= hours.end; t += step) slots.push(fromMinutes(t));
  return slots;
}

/** Is a slot on this date still far enough in the future to book? */
function isBookableTime(date: string, time: string): boolean {
  const now = clinicNow();
  if (date !== now.date) return date > now.date;
  return toMinutes(time) >= now.minutes + MIN_LEAD_MINUTES;
}

export function validateBookingDate(date: unknown): asserts date is string {
  if (!isValidDate(date)) throw new BookingError(400, 'Please choose a valid date', 'invalid_date');
  const today = clinicToday();
  if (date < today) throw new BookingError(400, 'This date has already passed. Please choose another date.', 'past_date');
  if (date > addDays(today, MAX_DAYS_AHEAD)) {
    throw new BookingError(400, `Appointments can be booked up to ${MAX_DAYS_AHEAD} days ahead.`, 'too_far');
  }
}

const activeOn = (filter: Record<string, unknown>, date: string, olderThan?: mongoose.Types.ObjectId, excludeId?: unknown) =>
  Appointment.find({
    ...filter,
    preferredDate: date,
    status: { $in: ACTIVE_STATUSES },
    ...(olderThan ? { _id: { $lt: olderThan } } : excludeId ? { _id: { $ne: excludeId } } : {}),
  }).select('preferredTime consultationType doctor patient');

export interface DaySlots {
  isAvailable: boolean;
  reason?: 'day_off' | 'type_not_offered' | 'fully_booked' | 'no_slots_left';
  message?: string;
  availableSlots: string[];
  bookedSlots: string[];
  maxPatientsPerDay: number;
  currentBookingsCount: number;
}

/** Free, still-bookable start times for one doctor, date and consultation type */
export async function getDaySlots(doctor: IDoctor, date: string, type: string): Promise<DaySlots> {
  const maxPatientsPerDay = doctor.maxPatientsPerDay || 8;
  const empty = { availableSlots: [], bookedSlots: [], maxPatientsPerDay, currentBookingsCount: 0 };

  if (!offersType(doctor, type)) {
    return { ...empty, isAvailable: false, reason: 'type_not_offered', message: 'This doctor does not offer this consultation type.' };
  }
  const hours = workingHours(doctor, date);
  if (!hours) {
    return { ...empty, isAvailable: false, reason: 'day_off', message: `The doctor is not available on ${dayName(date)}s.` };
  }

  const booked = await activeOn({ doctor: doctor._id }, date);
  const base = { ...empty, bookedSlots: booked.map((b) => b.preferredTime).sort(), currentBookingsCount: booked.length };
  if (booked.length >= maxPatientsPerDay) {
    return { ...base, isAvailable: false, reason: 'fully_booked', message: `The doctor is fully booked on this date (${maxPatientsPerDay} patients). Please choose another date.` };
  }

  const availableSlots = gridSlots(hours, type).filter(
    (time) => isBookableTime(date, time) && !booked.some((b) => overlaps(time, type, b)),
  );
  if (availableSlots.length === 0) {
    const message = date === clinicToday()
      ? 'No more slots are left today. Please choose another date.'
      : 'All slots are booked on this date. Please choose another date.';
    return { ...base, isAvailable: false, reason: 'no_slots_left', message };
  }
  return { ...base, isAvailable: true, availableSlots };
}

interface ConflictCheck {
  doctor: IDoctor;
  patientId: string;
  date: string;
  time: string;
  type: string;
  /** New booking: must be a free slot on the doctor's grid, and the patient's limits apply */
  isNewBooking: boolean;
  /** After-insert race check: only appointments created before this one count */
  olderThan?: mongoose.Types.ObjectId;
  /** Reschedule: the appointment being moved */
  excludeId?: unknown;
}

/** Throws a BookingError when the appointment would break a rule */
export async function assertNoConflict(c: ConflictCheck): Promise<void> {
  const { doctor, patientId, date, time, type, isNewBooking, olderThan, excludeId } = c;

  if (isNewBooking && !olderThan) {
    const hours = workingHours(doctor, date);
    if (!hours) throw new BookingError(400, `The doctor is not available on ${dayName(date)}s.`, 'day_off');
    if (!gridSlots(hours, type).includes(time)) {
      throw new BookingError(400, 'Please choose one of the listed time slots.', 'invalid_slot');
    }
    if (!isBookableTime(date, time)) {
      throw new BookingError(409, `This time has passed or starts in less than ${MIN_LEAD_MINUTES} minutes. Please choose a later slot.`, 'slot_passed');
    }
  }

  const doctorBookings = await activeOn({ doctor: doctor._id }, date, olderThan, excludeId);
  if (doctorBookings.some((b) => overlaps(time, type, b))) {
    throw new BookingError(409, 'This time slot was just booked by someone else. Please choose another time.', 'slot_taken');
  }
  if (isNewBooking && doctorBookings.length >= (doctor.maxPatientsPerDay || 8)) {
    throw new BookingError(409, 'The doctor is fully booked on this date. Please choose another date.', 'fully_booked');
  }

  const patientBookings = await activeOn({ patient: patientId }, date, olderThan, excludeId)
    .populate({ path: 'doctor', select: 'name user', populate: { path: 'user', select: 'name' } });
  const clash = patientBookings.find((b) => overlaps(time, type, b));
  if (clash) {
    const other = (clash.doctor as any)?.user?.name || (clash.doctor as any)?.name || 'another doctor';
    throw new BookingError(409, `The patient already has an appointment at ${clash.preferredTime} on this date with Dr. ${other}.`, 'patient_busy');
  }

  if (isNewBooking) {
    const { maxAppointmentsPerPatientPerDay } = await getSettings();
    if (patientBookings.length >= maxAppointmentsPerPatientPerDay) {
      throw new BookingError(409, `You can book at most ${maxAppointmentsPerPatientPerDay} appointments per day. Please choose another date or cancel one.`, 'daily_limit');
    }
    const sameDoctor = await Appointment.exists({
      patient: patientId,
      doctor: doctor._id,
      status: { $in: ACTIVE_STATUSES },
      preferredDate: { $gte: clinicToday() },
      ...(olderThan ? { _id: { $lt: olderThan } } : {}),
    });
    if (sameDoctor) {
      throw new BookingError(409, 'You already have an active appointment with this doctor. Please wait until it is completed or cancelled.', 'already_booked');
    }
  }
}

/** Close the video session of an appointment that will not take place */
export async function cancelVideoSession(appointmentId: unknown, reason: string) {
  await VideoConsultation.updateOne(
    { appointment: appointmentId, status: { $in: ['scheduled', 'waiting'] } },
    { status: 'cancelled', cancellationReason: reason },
  );
}

/** Confirmed appointments are auto-closed this long after their start if never completed */
const CONFIRMED_GRACE_MS = 24 * 60 * 60 * 1000;

const startOf = (visit: Pick<IAppointment, 'preferredDate' | 'preferredTime'>) => appointmentStart(visit.preferredDate, visit.preferredTime).getTime();
const confirmedIsOver = (visit: Pick<IAppointment, 'preferredDate' | 'preferredTime'>) => startOf(visit) + CONFIRMED_GRACE_MS < Date.now();

/**
 * Visits that are booked with a doctor right now, soonest first: accepted, and not finished, cancelled or long over.
 * Only during such a visit may the doctor open the patient's record.
 */
export async function currentVisits(doctor: { _id: unknown; isApproved?: boolean }, patientId?: unknown) {
  if (!doctor.isApproved) return [];
  const visits = await Appointment.find({ doctor: doctor._id, status: 'confirmed', ...(patientId ? { patient: patientId } : {}) })
    .select('patient patientName patientAge preferredDate preferredTime consultationType symptoms notes')
    .populate<{ patient: { _id: mongoose.Types.ObjectId; name: string; avatar?: string } | null }>('patient', 'name avatar')
    .sort({ preferredDate: 1, preferredTime: 1 }).lean();
  return visits.flatMap(({ patient, ...visit }) => (patient && !confirmedIsOver(visit) ? [{ ...visit, patient }] : []));
}
export type CurrentVisit = Awaited<ReturnType<typeof currentVisits>>[number];

/** Requests this doctor has not answered yet */
export async function countWaiting(doctorId: unknown): Promise<number> {
  const requests = await Appointment.find({ doctor: doctorId, status: 'pending', preferredDate: { $gte: clinicToday() } }).select('preferredDate preferredTime').lean();
  return requests.filter((visit) => startOf(visit) > Date.now()).length;
}

/**
 * Pending requests the doctor never answered expire at their start time;
 * confirmed ones never marked completed are closed 24 hours after their start.
 */
export async function expireStaleAppointments(): Promise<number> {
  const candidates = await Appointment.find({
    status: { $in: ACTIVE_STATUSES },
    preferredDate: { $lte: clinicToday() },
  }).select('status preferredDate preferredTime patient doctor consultationType');

  let expired = 0;
  for (const appt of candidates) {
    const isPendingExpired = appt.status === 'pending' && startOf(appt) <= Date.now();
    const isConfirmedExpired = appt.status === 'confirmed' && confirmedIsOver(appt);
    if (!isPendingExpired && !isConfirmedExpired) continue;

    const reason = isPendingExpired
      ? 'The doctor did not respond before the appointment time'
      : 'Appointment time expired';
    // Only if still in the same status (a doctor may act at the same moment)
    const res = await Appointment.updateOne(
      { _id: appt._id, status: appt.status },
      { status: 'cancelled', declineReason: reason },
    );
    if (res.modifiedCount === 0) continue;
    expired++;
    if (appt.consultationType === 'video') await cancelVideoSession(appt._id, reason);
    if (isPendingExpired) {
      await notifyUsers([appt.patient], {
        title: 'Appointment Request Expired',
        message: `Your appointment request for ${appt.preferredDate} at ${appt.preferredTime} expired because the doctor did not respond in time. Please book another slot.`,
        type: 'warning',
      });
    }
  }
  return expired;
}
