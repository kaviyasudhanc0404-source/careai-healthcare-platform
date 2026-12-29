import { Router, type Request } from 'express';
import { isValidObjectId, type Types } from 'mongoose';
import { Appointment, DOCTOR_WITH_USER, appointmentStart } from '../models/Appointment.js';
import { Doctor } from '../models/Doctor.js';
import { User } from '../models/User.js';
import { Rating } from '../models/Rating.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { route } from '../middleware/errors.js';
import { checkIds } from '../middleware/safeInput.js';
import { env } from '../config/env.js';
import { HttpError } from '../lib/httpError.js';
import { cleanEmail, cleanText, wholeNumber } from '../lib/input.js';
import { allowOnly } from '../lib/rateLimit.js';
import { countCode } from '../services/accountCodeService.js';
import { CODE_MAX_ATTEMPTS, codeExpiry, codeMatches, hashCode, maskEmail, newCode } from '../lib/codes.js';
import { notifyNewAppointment, notifyUsers } from '../services/notificationService.js';
import {
  APPOINTMENT_PARTIES,
  createVideoSession,
  findVideoSession,
  rescheduleVideoSession,
  visitParties,
} from '../services/videoSessionService.js';
import { sendVideoVisitBooked, sendVisitCode } from '../services/emails.js';
import { getSettings } from '../services/settingsService.js';
import {
  ACTIVE_STATUSES,
  BOOKABLE_TYPES,
  MAX_DAYS_AHEAD,
  MIN_LEAD_MINUTES,
  assertNoConflict,
  cancelVideoSession,
  expireStaleAppointments,
  validateBookingDate,
} from '../services/bookingService.js';
import { clinicNow, isValidDate, isValidTime } from '../lib/clinicTime.js';

const router = Router();
checkIds(router, 'id', 'doctorId');

/** The appointment in the address, when the caller is its doctor and/or patient */
async function loadOwnAppointment(req: Request, allowed: Array<'doctor' | 'patient'>) {
  const appt = await Appointment.findById(req.params.id);
  if (!appt) throw new HttpError(404, 'Appointment not found');
  const { userId } = req.auth!;
  const allowedHere = (allowed.includes('patient') && String(appt.patient) === userId)
    || (allowed.includes('doctor') && (await Doctor.exists({ _id: appt.doctor, user: userId })));
  if (!allowedHere) throw new HttpError(403, 'You are not allowed to change this appointment');
  return appt;
}

/** 400 unless the appointment is in one of these statuses */
function requireStatus(appt: { status: string }, allowed: readonly string[], action: string) {
  if (!allowed.includes(appt.status)) throw new HttpError(400, `A ${appt.status} appointment cannot be ${action}`);
}

/** Doctor's display name on a populated appointment */
const doctorNameOf = (appt: any) => appt.doctor?.user?.name || appt.doctor?.name || 'Doctor';

const hasStarted = (appt: { preferredDate: string; preferredTime: string }) =>
  appointmentStart(appt.preferredDate, appt.preferredTime) <= new Date();

/** Close requests and visits whose time is over, before reading or booking */
const expireQuietly = () => expireStaleAppointments().catch((e) => console.error('Error expiring appointments:', e));

// Doctor's working days + the booking window (for the calendar)
router.get('/doctor-availability/:doctorId/:year/:month', route(async (req, res) => {
  const { doctorId } = req.params;
  
  const doctor = await Doctor.findOne({ _id: doctorId, isApproved: true, isBlocked: { $ne: true } }).select('availability consultationTypes');
  if (!doctor) {
    throw new HttpError(404, 'Doctor not found');
  }

  // Map of working days; a day missing here is a day off
  const availableDays: { [key: string]: boolean } = {};
  for (const dayAvail of doctor.availability || []) {
    availableDays[dayAvail.day.toLowerCase()] = !!dayAvail.enabled;
  }

  res.json({
    availableDays,
    availability: doctor.availability || [],
    // The calendar uses the clinic's today, not the browser's
    today: clinicNow().date,
    timezone: env.appTimezone,
    maxDaysAhead: MAX_DAYS_AHEAD,
    minLeadMinutes: MIN_LEAD_MINUTES,
  });
}));

router.use(requireAuth);

router.post('/', requireRole('patient'), route(async (req, res) => {
  allowOnly(`booking:${req.auth!.userId}`, 20, 60, 'Too many booking requests. Please try again later.');
  const { doctorId, preferredDate, preferredTime, consultationType } = req.body;
  if (!doctorId || !preferredDate || !preferredTime || !consultationType) {
    throw new HttpError(400, 'Missing required fields');
  }
  if (!BOOKABLE_TYPES.includes(consultationType)) {
    throw new HttpError(400, 'Please choose video or in-person consultation');
  }
  if (!isValidTime(preferredTime)) throw new HttpError(400, 'Please choose a valid time slot');
  validateBookingDate(preferredDate);

  // Patient details: form values, falling back to the account
  const user = req.account!;
  const patientName = cleanText(req.body.patientName, 100) || user.name;
  const patientEmail = cleanEmail(req.body.patientEmail || user.email);
  const patientPhone = cleanText(req.body.patientPhone, 20) || user.phone || '';
  const patientAge = wholeNumber(req.body.patientAge, 0, 120, 'Please enter a valid age');
  if (patientName.length < 2) throw new HttpError(400, 'Please enter your full name');
  if (!patientEmail) throw new HttpError(400, 'Please enter a valid email address');
  const phoneDigits = patientPhone.replace(/\D/g, '');
  if (!/^\+?[\d\s()-]+$/.test(patientPhone) || phoneDigits.length < 7 || phoneDigits.length > 15) {
    throw new HttpError(400, 'Please enter a valid phone number');
  }

  const doctor = isValidObjectId(doctorId) ? await Doctor.findById(doctorId) : null;
  if (!doctor || !doctor.isApproved || doctor.isBlocked) {
    throw new HttpError(404, 'This doctor is not available for booking');
  }

  await expireQuietly();
  const check = { doctor, patientId: req.auth!.userId, date: preferredDate, time: preferredTime, type: consultationType, isNewBooking: true };
  await assertNoConflict(check);

  const appt = await Appointment.create({
    patient: req.auth!.userId,
    doctor: doctor._id,
    patientName,
    patientEmail,
    patientPhone,
    patientAge,
    preferredDate,
    preferredTime,
    consultationType,
    symptoms: cleanText(req.body.symptoms, 2000),
    notes: cleanText(req.body.notes, 2000),
    status: 'pending',
    chatMessages: []
  });

  // Two patients (or a double click) can pass the checks at the same moment.
  // Re-check against bookings created before this one; the later booking gives way.
  try {
    await assertNoConflict({ ...check, olderThan: appt._id as Types.ObjectId });
  } catch (raceError) {
    await Appointment.deleteOne({ _id: appt._id });
    throw raceError;
  }

  // Notify doctor, patient and admins (never blocks the booking)
  try {
    const doctorUser = await User.findById(doctor.user).select('name');
    if (doctorUser) {
      await notifyUsers([doctorUser._id], {
        title: 'New Appointment Request',
        message: `${patientName} has requested an appointment on ${preferredDate} at ${preferredTime} for ${consultationType} consultation.`,
        type: 'info',
      }, req.auth!.userId);
      await notifyUsers([req.auth!.userId], {
        title: 'Appointment Request Submitted',
        message: `Your appointment request with Dr. ${doctorUser.name} for ${preferredDate} at ${preferredTime} has been submitted. Waiting for doctor's approval.`,
        type: 'success',
      });
      notifyNewAppointment(patientName, doctorUser.name, String(appt._id), `${preferredDate} at ${preferredTime}`);
    }
  } catch (notifyError) {
    console.error('Error sending booking notifications:', notifyError);
  }

  res.status(201).json({ appointment: appt });
}));

// Get patient's booked time slots for a specific date (to prevent double booking)
router.get('/patient-slots/:date', route(async (req, res) => {
  const { date } = req.params;
  if (!isValidDate(date)) throw new HttpError(400, 'Invalid date');

  const patientAppointments = await Appointment.find({
    patient: req.auth!.userId,
    preferredDate: date,
    status: { $in: ACTIVE_STATUSES }
  }).populate(DOCTOR_WITH_USER).select('preferredTime doctor');

  const bookedSlots = patientAppointments.map(apt => ({
    time: apt.preferredTime,
    doctorName: (apt as any).doctor?.user?.name || (apt as any).doctor?.name || 'Doctor'
  }));

  const appointmentCount = patientAppointments.length;

  const { maxAppointmentsPerPatientPerDay } = await getSettings();
  res.json({ bookedSlots, appointmentCount, dailyLimit: maxAppointmentsPerPatientPerDay, maxReached: appointmentCount >= maxAppointmentsPerPatientPerDay });
}));

// Get patient's appointments (with their rating, if any)
router.get('/me', route(async (req, res) => {
  await expireQuietly();
  const appts = await Appointment.find({ patient: req.auth!.userId })
    .populate(DOCTOR_WITH_USER)
    .sort({ createdAt: -1 });

  const ratings = await Rating.find({ appointment: { $in: appts.map((a) => a._id) } });
  const ratingByAppointment = new Map(ratings.map((r) => [String(r.appointment), r]));

  res.json({
    appointments: appts.map((appt) => {
      const rating = ratingByAppointment.get(String(appt._id)) || null;
      return { ...appt.toObject(), hasRating: !!rating, rating };
    }),
  });
}));

// Get doctor's patient requests
router.get('/doctor/requests', route(async (req, res) => {
  const doctor = await Doctor.findOne({ user: req.auth!.userId });
  if (!doctor) throw new HttpError(404, 'Doctor not found');

  await expireQuietly();
  const requests = await Appointment.find({ doctor: doctor._id })
    .populate('patient', 'name email avatar')
    .sort({ createdAt: -1 });
  res.json({ requests });
}));

// Accept appointment request (doctor)
router.put('/:id/accept', route(async (req, res) => {
  const appt = await loadOwnAppointment(req, ['doctor']);
  requireStatus(appt, ['pending'], 'accepted');
  if (hasStarted(appt)) {
    throw new HttpError(400, 'This appointment time has already passed. Please reschedule it first.');
  }
  appt.status = 'confirmed';
  await appt.save();
  await appt.populate(APPOINTMENT_PARTIES);

  const doctorName = doctorNameOf(appt);
  await notifyUsers([appt.patient._id], {
    title: 'Appointment Confirmed! ✅',
    message: `Great news! Dr. ${doctorName} has confirmed your appointment on ${appt.preferredDate} at ${appt.preferredTime}. Please arrive on time for your ${appt.consultationType} consultation.`,
    type: 'success',
  }, req.auth!.userId);

  // Video appointment: create the session once and email both sides
  if (appt.consultationType === 'video' && !(await findVideoSession(String(appt._id)))) {
    try {
      await createVideoSession(appt);
      const { doctor, patient, visit } = visitParties(appt);
      for (const person of [patient, doctor]) await sendVideoVisitBooked(person, visit);
    } catch (videoError) {
      console.error('Error creating video consultation session:', videoError);
    }
  }

  res.json({ appointment: appt, message: 'Appointment confirmed successfully' });
}));

// Decline appointment request (doctor)
router.put('/:id/decline', route(async (req, res) => {
  const appt = await loadOwnAppointment(req, ['doctor']);
  requireStatus(appt, ['pending'], 'declined');
  const reason = cleanText(req.body.reason, 500);
  appt.status = 'declined';
  appt.declineReason = reason;
  await appt.save();
  await appt.populate(APPOINTMENT_PARTIES);

  await notifyUsers([appt.patient._id], {
    title: 'Appointment Declined',
    message: `Unfortunately, Dr. ${doctorNameOf(appt)} has declined your appointment request for ${appt.preferredDate} at ${appt.preferredTime}. Reason: ${reason || 'Not specified'}. Please consider booking with another available doctor.`,
    type: 'warning',
  }, req.auth!.userId);

  res.json({ appointment: appt, message: 'Appointment declined' });
}));

// Reschedule appointment (doctor): new date and time, patient is notified
router.patch('/:id', route(async (req, res) => {
  const { preferredDate, preferredTime } = req.body;
  if (!isValidDate(preferredDate) || !isValidTime(preferredTime)) {
    throw new HttpError(400, 'Please choose a valid date and time');
  }
  if (appointmentStart(preferredDate, preferredTime) <= new Date()) {
    throw new HttpError(400, 'The new time must be in the future');
  }

  const appt = await loadOwnAppointment(req, ['doctor']);
  requireStatus(appt, [...ACTIVE_STATUSES], 'rescheduled');
  if (appt.preferredDate === preferredDate && appt.preferredTime === preferredTime) {
    throw new HttpError(400, 'Please choose a different date or time');
  }

  const doctor = await Doctor.findById(appt.doctor);
  if (!doctor) throw new HttpError(404, 'Doctor not found');
  // The doctor may pick a time outside the usual hours, but never one that overlaps
  // their own or the patient's other appointments
  await assertNoConflict({
    doctor,
    patientId: String(appt.patient),
    date: preferredDate,
    time: preferredTime,
    type: appt.consultationType,
    isNewBooking: false,
    excludeId: appt._id,
  });

  const oldSlot = `${appt.preferredDate} at ${appt.preferredTime}`;
  appt.preferredDate = preferredDate;
  appt.preferredTime = preferredTime;
  await appt.save();
  if (appt.consultationType === 'video') await rescheduleVideoSession(appt);
  await appt.populate(APPOINTMENT_PARTIES);

  await notifyUsers([appt.patient._id], {
    title: 'Appointment Rescheduled 📅',
    message: `Dr. ${doctorNameOf(appt)} moved your appointment from ${oldSlot} to ${preferredDate} at ${preferredTime}.`,
    type: 'info',
  }, req.auth!.userId);

  res.json({ appointment: appt, message: 'Appointment rescheduled successfully' });
}));

// Cancel appointment (patient or doctor); the other side is notified
router.put('/:id/cancel', route(async (req, res) => {
  const appt = await loadOwnAppointment(req, ['patient', 'doctor']);
  requireStatus(appt, [...ACTIVE_STATUSES], 'cancelled');
  // Patients must cancel a confirmed appointment early enough (Admin -> Settings); doctors always can
  const isPatient = String(appt.patient) === req.auth!.userId;
  const { appointmentCancellationHours } = await getSettings();
  const hoursLeft = (appointmentStart(appt.preferredDate, appt.preferredTime).getTime() - Date.now()) / 3_600_000;
  if (isPatient && appt.status === 'confirmed' && hoursLeft < appointmentCancellationHours) {
    return res.status(400).json({
      message: `Confirmed appointments can only be cancelled at least ${appointmentCancellationHours} hours before they start. Please contact your doctor.`
    });
  }
  const reason = cleanText(req.body?.reason, 500) || (isPatient ? 'Cancelled by the patient' : 'Cancelled by the doctor');
  appt.status = 'cancelled';
  appt.declineReason = reason;
  await appt.save();
  if (appt.consultationType === 'video') await cancelVideoSession(appt._id, reason);
  await appt.populate(APPOINTMENT_PARTIES);

  const slot = `${appt.preferredDate} at ${appt.preferredTime}`;
  if (isPatient) {
    await notifyUsers([(appt.doctor as any)?.user?._id], {
      title: 'Appointment Cancelled',
      message: `${appt.patientName} cancelled the appointment on ${slot}. The slot is free again.`,
      type: 'warning',
    }, req.auth!.userId);
  } else {
    await notifyUsers([appt.patient._id], {
      title: 'Appointment Cancelled',
      message: `Dr. ${doctorNameOf(appt)} cancelled your appointment on ${slot}. Please book another slot.`,
      type: 'warning',
    }, req.auth!.userId);
  }
  res.json({ appointment: appt, message: 'Appointment cancelled successfully' });
}));

// Complete appointment (doctor)
router.put('/:id/complete', route(async (req, res) => {
  const appt = await loadOwnAppointment(req, ['doctor']);
  requireStatus(appt, ['confirmed'], 'completed');
  appt.status = 'completed';
  await appt.save();
  await appt.populate(APPOINTMENT_PARTIES);
  res.json({ appointment: appt, message: 'Appointment verified and completed successfully' });
}));

// Generate OTP for appointment verification
router.post('/:id/generate-otp', route(async (req, res) => {
  const appt = await loadOwnAppointment(req, ['doctor']);
  if (appt.status !== 'confirmed') {
    throw new HttpError(400, 'Only confirmed appointments can be verified');
  }

  const takeBack = countCode(`visit:${appt.id}`);
  const otp = newCode();
  appt.verificationOTP = hashCode(otp);
  appt.otpExpiresAt = codeExpiry();
  appt.otpAttempts = 0;
  await appt.save();

  const { sent: emailSent } = await sendVisitCode({ email: appt.patientEmail, name: appt.patientName }, otp);
  if (!emailSent) takeBack();
  const devOtp = !emailSent && env.isDevelopment ? otp : undefined;
  res.json({
    message: emailSent ? 'Code sent to the patient by email' : devOtp ? 'Code created, but the email was not sent' : 'The email could not be sent. Please try again.',
    email: appt.patientEmail ? maskEmail(appt.patientEmail) : 'Not available',
    emailSent,
    otp: devOtp, // only while developing
  });
}));

// Verify OTP and complete appointment
router.post('/:id/verify-otp', route(async (req, res) => {
  const { id } = await loadOwnAppointment(req, ['doctor']);
  // Every try is counted before the code is compared, so parallel guesses cannot slip past the limit
  const appt = await Appointment.findOneAndUpdate(
    { _id: id, status: 'confirmed', verificationOTP: { $exists: true }, otpExpiresAt: { $gt: new Date() }, otpAttempts: { $lt: CODE_MAX_ATTEMPTS } },
    { $inc: { otpAttempts: 1 } },
    { returnDocument: 'after' },
  ).select('+verificationOTP');
  if (!appt) throw new HttpError(400, 'There is no valid code for this visit. Please send a new one.');
  if (!codeMatches(String(req.body.otp ?? '').trim(), appt.verificationOTP!)) {
    const left = CODE_MAX_ATTEMPTS - (appt.otpAttempts ?? 0);
    throw new HttpError(400, left > 0 ? `That code is wrong. ${left} ${left === 1 ? 'try' : 'tries'} left.` : 'Too many wrong tries. Please send a new code.');
  }

  // The code is right, so the visit took place
  appt.set({ status: 'completed', verificationOTP: undefined, otpExpiresAt: undefined, otpAttempts: 0 });
  await appt.save();
  await appt.populate(APPOINTMENT_PARTIES);
  res.json({ appointment: appt, message: 'Appointment verified and completed successfully' });
}));

export default router;
