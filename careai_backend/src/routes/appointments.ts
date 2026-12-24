import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import mongoose from 'mongoose';
import { Appointment, DOCTOR_WITH_USER, appointmentStart } from '../models/Appointment.js';
import { Doctor } from '../models/Doctor.js';
import { User } from '../models/User.js';
import { Rating } from '../models/Rating.js';
import { requireAuth } from '../middleware/auth.js';
import { env } from '../config/env.js';
import { sendEmail, isEmailConfigured } from '../lib/brevoMail.js';
import { notifyNewAppointment, notifyUsers } from '../services/notificationService.js';
import {
  APPOINTMENT_PARTIES,
  createVideoSession,
  findVideoSession,
  rescheduleVideoSession,
} from '../services/videoSessionService.js';
import { sendVideoBookingConfirmation } from '../services/videoEmailService.js';
import { getSettings } from '../services/settingsService.js';
import {
  ACTIVE_STATUSES,
  BOOKABLE_TYPES,
  BookingError,
  MAX_DAYS_AHEAD,
  MIN_LEAD_MINUTES,
  assertNoConflict,
  cancelVideoSession,
  expireStaleAppointments,
  validateBookingDate,
} from '../services/bookingService.js';
import { clinicNow, isValidDate, isValidTime } from '../lib/clinicTime.js';

const router = Router();

const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const hashOtp = (otp: string) => crypto.createHash('sha256').update(otp).digest('hex');

/** BookingErrors carry their own status; anything else is logged as a 500 */
function sendError(res: Response, error: unknown, context: string) {
  if (error instanceof BookingError) {
    return res.status(error.status).json({ message: error.message, code: error.code });
  }
  console.error(`${context}:`, error);
  return res.status(500).json({ message: 'Server error' });
}

/**
 * Load the appointment in req.params.id and check the caller is its doctor and/or patient.
 * Sends 404/403 itself and returns null when the caller may not act on it.
 */
async function loadOwnAppointment(req: Request, res: Response, allowed: Array<'doctor' | 'patient'>, select = '') {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(404).json({ message: 'Appointment not found' });
    return null;
  }
  const appt = await Appointment.findById(req.params.id).select(select);
  if (!appt) {
    res.status(404).json({ message: 'Appointment not found' });
    return null;
  }
  const userId = req.auth!.userId;
  let allowedHere = allowed.includes('patient') && String(appt.patient) === userId;
  if (!allowedHere && allowed.includes('doctor')) {
    const doctor = await Doctor.findOne({ user: userId }).select('_id');
    allowedHere = !!doctor && String(appt.doctor) === String(doctor._id);
  }
  if (!allowedHere) {
    res.status(403).json({ message: 'You are not allowed to change this appointment' });
    return null;
  }
  return appt;
}

/** 400 unless the appointment is in one of these statuses */
function requireStatus(res: Response, appt: { status: string }, allowed: string[], action: string): boolean {
  if (allowed.includes(appt.status)) return true;
  res.status(400).json({ message: `A ${appt.status} appointment cannot be ${action}` });
  return false;
}

/** Doctor's display name on a populated appointment */
const doctorNameOf = (appt: any) => appt.doctor?.user?.name || appt.doctor?.name || 'Doctor';

const hasStarted = (appt: { preferredDate: string; preferredTime: string }) =>
  appointmentStart(appt.preferredDate, appt.preferredTime) <= new Date();

/** Close requests and visits whose time is over, before reading or booking */
const expireQuietly = () => expireStaleAppointments().catch((e) => console.error('Error expiring appointments:', e));

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const cleanText = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

router.post('/', requireAuth, async (req, res) => {
  try {
    if (req.auth!.role !== 'patient') {
      return res.status(403).json({ message: 'Only patient accounts can book appointments' });
    }
    const { doctorId, preferredDate, preferredTime, consultationType } = req.body;
    if (!doctorId || !preferredDate || !preferredTime || !consultationType) {
      return res.status(400).json({ message: 'Missing required fields' });
    }
    if (!mongoose.isValidObjectId(doctorId)) return res.status(404).json({ message: 'Doctor not found' });
    if (!BOOKABLE_TYPES.includes(consultationType)) {
      return res.status(400).json({ message: 'Please choose video or in-person consultation' });
    }
    if (!isValidTime(preferredTime)) return res.status(400).json({ message: 'Please choose a valid time slot' });
    validateBookingDate(preferredDate);

    // Patient details: form values, falling back to the account
    const user = await User.findById(req.auth!.userId).select('name email phone');
    if (!user) return res.status(401).json({ message: 'Account not found' });
    const patientName = cleanText(req.body.patientName, 100) || user.name;
    const patientEmail = (cleanText(req.body.patientEmail, 254) || user.email || '').toLowerCase();
    const patientPhone = cleanText(req.body.patientPhone, 20) || user.phone || '';
    const patientAge = Number(req.body.patientAge);
    if (!patientName || patientName.length < 2) return res.status(400).json({ message: 'Please enter your full name' });
    if (!EMAIL_RE.test(patientEmail)) return res.status(400).json({ message: 'Please enter a valid email address' });
    const phoneDigits = patientPhone.replace(/\D/g, '');
    if (!/^\+?[\d\s()-]+$/.test(patientPhone) || phoneDigits.length < 7 || phoneDigits.length > 15) {
      return res.status(400).json({ message: 'Please enter a valid phone number' });
    }
    if (!Number.isInteger(patientAge) || patientAge < 0 || patientAge > 120) {
      return res.status(400).json({ message: 'Please enter a valid age' });
    }

    const doctor = await Doctor.findById(doctorId);
    if (!doctor || !doctor.isApproved || doctor.isBlocked) {
      return res.status(404).json({ message: 'This doctor is not available for booking' });
    }
    if (String(doctor.user) === req.auth!.userId) {
      return res.status(400).json({ message: 'You cannot book an appointment with yourself' });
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
      await assertNoConflict({ ...check, olderThan: appt._id as mongoose.Types.ObjectId });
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
  } catch (e) {
    sendError(res, e, 'Error creating appointment');
  }
});

// Get patient's booked time slots for a specific date (to prevent double booking)
router.get('/patient-slots/:date', requireAuth, async (req, res) => {
  try {
    const { date } = req.params;
    if (!isValidDate(date)) return res.status(400).json({ message: 'Invalid date' });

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
  } catch (e) {
    sendError(res, e, 'Error fetching patient slots');
  }
});

// Doctor's working days + the booking window (for the calendar)
router.get('/doctor-availability/:doctorId/:year/:month', async (req, res) => {
  try {
    const { doctorId } = req.params;
    if (!mongoose.isValidObjectId(doctorId)) return res.status(404).json({ message: 'Doctor not found' });

    const doctor = await Doctor.findById(doctorId).select('availability consultationTypes');
    if (!doctor) {
      return res.status(404).json({ message: 'Doctor not found' });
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
  } catch (e) {
    sendError(res, e, 'Error fetching doctor availability');
  }
});

// Get patient's appointments (with their rating, if any)
router.get('/me', requireAuth, async (req, res) => {
  try {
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
  } catch (e) {
    sendError(res, e, 'Error fetching patient appointments');
  }
});

// Get doctor's patient requests
router.get('/doctor/requests', requireAuth, async (req, res) => {
  try {
    const doctor = await Doctor.findOne({ user: req.auth!.userId });
    if (!doctor) return res.status(404).json({ message: 'Doctor not found' });

    await expireQuietly();
    const requests = await Appointment.find({ doctor: doctor._id })
      .populate('patient', 'name email avatar')
      .sort({ createdAt: -1 });
    res.json({ requests });
  } catch (e) {
    sendError(res, e, 'Error fetching doctor requests');
  }
});

// Accept appointment request (doctor)
router.put('/:id/accept', requireAuth, async (req, res) => {
  try {
    const appt = await loadOwnAppointment(req, res, ['doctor']);
    if (!appt) return;
    if (!requireStatus(res, appt, ['pending'], 'accepted')) return;
    if (hasStarted(appt)) {
      return res.status(400).json({ message: 'This appointment time has already passed. Please reschedule it first.' });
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
        const patient = appt.patient as any;
        const doctorUser = (appt.doctor as any)?.user;
        const recipients = [
          { to: patient?.email || appt.patientEmail, recipientName: patient?.name || appt.patientName },
          { to: doctorUser?.email, recipientName: `Dr. ${doctorName}` },
        ];
        for (const { to, recipientName } of recipients) {
          if (to) {
            await sendVideoBookingConfirmation({ to, recipientName, doctorName, date: appt.preferredDate, time: appt.preferredTime });
          }
        }
      } catch (videoError) {
        console.error('Error creating video consultation session:', videoError);
      }
    }

    res.json({ appointment: appt, message: 'Appointment confirmed successfully' });
  } catch (e) {
    sendError(res, e, 'Error accepting appointment');
  }
});

// Decline appointment request (doctor)
router.put('/:id/decline', requireAuth, async (req, res) => {
  try {
    const appt = await loadOwnAppointment(req, res, ['doctor']);
    if (!appt) return;
    if (!requireStatus(res, appt, ['pending'], 'declined')) return;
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
  } catch (e) {
    sendError(res, e, 'Error declining appointment');
  }
});

// Reschedule appointment (doctor): new date and time, patient is notified
router.patch('/:id', requireAuth, async (req, res) => {
  try {
    const { preferredDate, preferredTime } = req.body;
    if (!isValidDate(preferredDate) || !isValidTime(preferredTime)) {
      return res.status(400).json({ message: 'Please choose a valid date and time' });
    }
    if (appointmentStart(preferredDate, preferredTime) <= new Date()) {
      return res.status(400).json({ message: 'The new time must be in the future' });
    }

    const appt = await loadOwnAppointment(req, res, ['doctor']);
    if (!appt) return;
    if (!requireStatus(res, appt, [...ACTIVE_STATUSES], 'rescheduled')) return;
    if (appt.preferredDate === preferredDate && appt.preferredTime === preferredTime) {
      return res.status(400).json({ message: 'Please choose a different date or time' });
    }

    const doctor = await Doctor.findById(appt.doctor);
    if (!doctor) return res.status(404).json({ message: 'Doctor not found' });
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
  } catch (e) {
    sendError(res, e, 'Error rescheduling appointment');
  }
});

// Cancel appointment (patient or doctor); the other side is notified
router.put('/:id/cancel', requireAuth, async (req, res) => {
  try {
    const appt = await loadOwnAppointment(req, res, ['patient', 'doctor']);
    if (!appt) return;
    if (!requireStatus(res, appt, [...ACTIVE_STATUSES], 'cancelled')) return;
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
  } catch (e) {
    sendError(res, e, 'Error cancelling appointment');
  }
});

// Complete appointment (doctor)
router.put('/:id/complete', requireAuth, async (req, res) => {
  try {
    const appt = await loadOwnAppointment(req, res, ['doctor']);
    if (!appt) return;
    if (!requireStatus(res, appt, ['confirmed'], 'completed')) return;
    appt.status = 'completed';
    await appt.save();
    await appt.populate(APPOINTMENT_PARTIES);
    res.json({ appointment: appt, message: 'Appointment verified and completed successfully' });
  } catch (e) {
    sendError(res, e, 'Error completing appointment');
  }
});

// Generate OTP for appointment verification
router.post('/:id/generate-otp', requireAuth, async (req, res) => {
  try {
    const appt = await loadOwnAppointment(req, res, ['doctor']);
    if (!appt) return;
    if (appt.status !== 'confirmed') {
      return res.status(400).json({ message: 'Only confirmed appointments can be verified' });
    }

    // 6-digit OTP from a secure random source; only its hash is stored
    const otp = crypto.randomInt(100000, 1000000).toString();
    appt.verificationOTP = hashOtp(otp);
    appt.otpExpiresAt = new Date(Date.now() + OTP_TTL_MS);
    appt.otpAttempts = 0;
    await appt.save();
    
    let emailSent = false;
    let emailError: string | null = null;

    // Send email if configured and email is available
    if (isEmailConfigured() && appt.patientEmail) {
      const result = await sendEmail({
        to: appt.patientEmail,
        toName: appt.patientName,
        subject: 'CareAI - Appointment Verification OTP',
        text: `Hello ${appt.patientName},\n\nYour CareAI appointment verification OTP is: ${otp}\nThis OTP is valid for 10 minutes. Please provide it to your doctor to complete verification.\n\nDo not share this code with anyone.`,
        html: `
          <div style="font-family: -apple-system, Segoe UI, Roboto, Arial; background:#ffffff; margin:0; padding:0;">
            <div style="display:none; max-height:0; overflow:hidden; opacity:0;">Your CareAI verification code: ${otp}</div>
            <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background:#f8fafc; padding:24px 0;">
              <tr>
                <td align="center">
                  <table role="presentation" cellpadding="0" cellspacing="0" width="600" style="background:#ffffff; border:1px solid #e5e7eb; border-radius:12px; padding:0;">
                    <tr>
                      <td style="padding:20px 24px; border-bottom:1px solid #f1f5f9;">
                        <div style="font-weight:700; font-size:18px; color:#0ea5e9;">CareAI</div>
                      </td>
                    </tr>
                    <tr>
                      <td style="padding:20px 24px;">
                        <h2 style="margin:0 0 8px; color:#0ea5e9; font-size:20px;">Appointment Verification</h2>
                        <p style="margin:8px 0; color:#0f172a;">Hello ${appt.patientName},</p>
                        <p style="margin:8px 0; color:#0f172a;">Your appointment verification OTP is:</p>
                        <div style="background-color:#f0f9ff; padding:20px; text-align:center; border-radius:8px; margin:16px 0; border:1px solid #e0f2fe;">
                          <div style="color:#0ea5e9; font-size:36px; font-weight:700; letter-spacing:6px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace;">${otp}</div>
                        </div>
                        <p style="margin:8px 0; color:#0f172a;"><strong>This OTP is valid for 10 minutes.</strong></p>
                        <p style="margin:8px 0; color:#0f172a;">Please provide this OTP to your doctor to complete the appointment verification.</p>
                        <p style="margin:8px 0; color:#dc2626; font-size:12px;">⚠️ Do not share this OTP with anyone except your doctor.</p>
                      </td>
                    </tr>
                    <tr>
                      <td style="padding:16px 24px; border-top:1px solid #f1f5f9;">
                        <p style="margin:0; color:#64748b; font-size:12px;">This is an automated message from CareAI. Please do not reply to this email.</p>
                      </td>
                    </tr>
                  </table>
                  <div style="color:#94a3b8; font-size:12px; margin-top:12px;">© ${new Date().getFullYear()} CareAI</div>
                </td>
              </tr>
            </table>
          </div>
        `
      });

      emailSent = result.sent;
      emailError = result.error ?? null;
    }
    
    res.json({ 
      message: emailSent ? 'OTP sent to patient email address' : (env.nodeEnv === 'production' ? 'Email send failed. Please check email configuration.' : 'OTP generated (Email not configured)'),
      email: appt.patientEmail ? appt.patientEmail.replace(/(.{2})(.*)(@.*)/, '$1***$3') : 'Not available',
      emailSent,
      emailError,
      // Return OTP for testing when email is not sent and not in production
      otp: !emailSent && env.nodeEnv !== 'production' ? otp : undefined
    });
  } catch (e) {
    sendError(res, e, 'Error generating OTP');
  }
});

// Verify OTP and complete appointment
router.post('/:id/verify-otp', requireAuth, async (req, res) => {
  try {
    const otp = String(req.body?.otp ?? '').trim();
    const appt = await loadOwnAppointment(req, res, ['doctor'], '+verificationOTP');
    if (!appt) return;
    if (!requireStatus(res, appt, ['confirmed'], 'verified')) return;
    if (!appt.verificationOTP) {
      return res.status(400).json({ message: 'No OTP generated for this appointment' });
    }
    if (!appt.otpExpiresAt || appt.otpExpiresAt < new Date()) {
      return res.status(400).json({ message: 'OTP has expired. Please generate a new one.' });
    }
    const expected = Buffer.from(appt.verificationOTP, 'hex');
    const given = Buffer.from(hashOtp(otp), 'hex');
    if (!/^\d{6}$/.test(otp) || !crypto.timingSafeEqual(expected, given)) {
      appt.otpAttempts = (appt.otpAttempts || 0) + 1;
      const left = OTP_MAX_ATTEMPTS - appt.otpAttempts;
      if (left <= 0) {
        // Too many wrong tries: the code is burnt, a new one must be sent
        appt.verificationOTP = undefined;
        appt.otpExpiresAt = undefined;
      }
      await appt.save();
      return res.status(400).json({
        message: left > 0 ? `Invalid OTP. ${left} attempt(s) left.` : 'Too many wrong attempts. Please generate a new OTP.'
      });
    }

    // OTP verified, complete the appointment
    appt.status = 'completed';
    appt.verificationOTP = undefined;
    appt.otpExpiresAt = undefined;
    appt.otpAttempts = 0;
    await appt.save();
    await appt.populate(APPOINTMENT_PARTIES);

    res.json({ 
      appointment: appt, 
      message: 'Appointment verified and completed successfully' 
    });
  } catch (e) {
    sendError(res, e, 'Error verifying OTP');
  }
});

export default router;
