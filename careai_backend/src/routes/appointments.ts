import { Router, Request, Response } from 'express';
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

const router = Router();

const ACTIVE_STATUSES = ['pending', 'confirmed'];

/**
 * Load the appointment in req.params.id and check the caller is its doctor and/or patient.
 * Sends 404/403 itself and returns null when the caller may not act on it.
 */
async function loadOwnAppointment(req: Request, res: Response, allowed: Array<'doctor' | 'patient'>) {
  const appt = await Appointment.findById(req.params.id);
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

/** Doctor's display name on a populated appointment */
const doctorNameOf = (appt: any) => appt.doctor?.user?.name || appt.doctor?.name || 'Doctor';

const isAppointmentFuture = (preferredDate: string, preferredTime: string): boolean =>
  appointmentStart(preferredDate, preferredTime) > new Date();

// Helper function to auto-update expired appointments
// Only cancels appointments that are more than 24 hours past their scheduled time
const updateExpiredAppointments = async () => {
  try {
    const now = new Date();
    const expiredAppointments = await Appointment.find({
      status: { $in: ['pending', 'confirmed'] }
    });

    for (const appt of expiredAppointments) {
      // 24 hour grace period before auto-cancelling
      const expiryTime = new Date(appointmentStart(appt.preferredDate, appt.preferredTime).getTime() + 24 * 60 * 60 * 1000);

      if (expiryTime < now) {
        appt.status = 'cancelled';
        await appt.save();
        console.log(`Auto-updated expired appointment ${appt._id} to cancelled status (24hr grace period)`);
      }
    }
  } catch (error) {
    console.error('Error updating expired appointments:', error);
  }
};

// Run expired appointment update every hour (but NOT on server start to avoid cancelling during testing)
setInterval(updateExpiredAppointments, 60 * 60 * 1000);
// Disabled immediate run on server start - appointments should remain until 24 hours after scheduled time
// updateExpiredAppointments();

router.post('/', requireAuth, async (req, res) => {
  try {
    const { doctorId, preferredDate, preferredTime, consultationType, symptoms, notes, patientName, patientEmail, patientPhone, patientAge } = req.body;
    if (!doctorId || !preferredDate || !preferredTime || !consultationType) {
      return res.status(400).json({ message: 'Missing required fields' });
    }
    const doctor = await Doctor.findById(doctorId);
    if (!doctor) return res.status(404).json({ message: 'Doctor not found' });

    // Update any expired appointments first
    await updateExpiredAppointments();

    // Check if patient already has an active/future appointment with this doctor
    const existingAppointments = await Appointment.find({
      patient: req.auth!.userId,
      doctor: doctor._id,
      status: { $in: ['pending', 'confirmed'] }
    });
    
    // Filter to only include future appointments
    const futureAppointments = existingAppointments.filter(apt => 
      isAppointmentFuture(apt.preferredDate, apt.preferredTime)
    );
    
    if (futureAppointments.length > 0) {
      return res.status(400).json({ 
        message: 'You already have an active appointment with this doctor. Please wait for it to be completed or cancelled before booking another one.' 
      });
    }

    // Check if the time slot is already booked by another patient
    const timeSlotTaken = await Appointment.findOne({
      doctor: doctor._id,
      preferredDate,
      preferredTime,
      status: { $in: ['pending', 'confirmed'] }
    });

    // Only reject if the time slot is booked for a future appointment
    if (timeSlotTaken && isAppointmentFuture(timeSlotTaken.preferredDate, timeSlotTaken.preferredTime)) {
      return res.status(400).json({ 
        message: 'This time slot is already booked. Please select a different time.' 
      });
    }

    // Check if patient has booked the same time slot with a different doctor on the same date
    const patientTimeConflict = await Appointment.findOne({
      patient: req.auth!.userId,
      preferredDate,
      preferredTime,
      status: { $in: ['pending', 'confirmed'] }
    }).populate(DOCTOR_WITH_USER);

    // Only reject if the conflicting appointment is in the future
    if (patientTimeConflict && isAppointmentFuture(patientTimeConflict.preferredDate, patientTimeConflict.preferredTime)) {
      const conflictDoctorName = (patientTimeConflict as any).doctor?.name || (patientTimeConflict as any).doctor?.user?.name || 'another doctor';
      return res.status(400).json({ 
        message: `You already have an appointment at ${preferredTime} on this date with ${conflictDoctorName}. Please select a different time slot.` 
      });
    }

    // Daily limit per patient (Admin -> Settings)
    const settings = await getSettings();
    const futureAppointmentsOnDate = await Appointment.find({
      patient: req.auth!.userId,
      preferredDate,
      status: { $in: ['pending', 'confirmed'] }
    });

    const futureDoctorsOnDate = futureAppointmentsOnDate
      .filter(apt => isAppointmentFuture(apt.preferredDate, apt.preferredTime))
      .map(apt => apt.doctor.toString());

    if (futureDoctorsOnDate.length >= settings.maxAppointmentsPerPatientPerDay) {
      return res.status(400).json({
        message: `You have reached the maximum limit of ${settings.maxAppointmentsPerPatientPerDay} appointments per day. Please choose a different date or cancel an existing appointment.`
      });
    }

    // Check if doctor has reached maximum patients for this date
    const maxPatientsPerDay = doctor.maxPatientsPerDay || 8;
    const doctorAppointmentsOnDate = await Appointment.countDocuments({
      doctor: doctor._id,
      preferredDate,
      status: { $in: ['pending', 'confirmed'] }
    });

    if (doctorAppointmentsOnDate >= maxPatientsPerDay) {
      return res.status(400).json({ 
        message: 'Doctor has reached the maximum patient capacity for this date. Please choose a different date.' 
      });
    }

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
      symptoms,
      notes,
      status: 'pending',
      chatMessages: []
    });

    // Notify doctor, patient and admins (never blocks the booking)
    const patient = await User.findById(req.auth!.userId).select('name');
    const doctorUser = await User.findById(doctor.user).select('name');
    if (patient && doctorUser) {
      await notifyUsers([doctorUser._id], {
        title: 'New Appointment Request',
        message: `${patient.name} has requested an appointment on ${preferredDate} at ${preferredTime} for ${consultationType} consultation.`,
        type: 'info',
      }, req.auth!.userId);
      await notifyUsers([req.auth!.userId], {
        title: 'Appointment Request Submitted',
        message: `Your appointment request with Dr. ${doctorUser.name} for ${preferredDate} at ${preferredTime} has been submitted. Waiting for doctor's approval.`,
        type: 'success',
      });
      notifyNewAppointment(patient.name, doctorUser.name, String(appt._id), `${preferredDate} at ${preferredTime}`);
    }

    res.status(201).json({ appointment: appt });
  } catch (e: any) {
    console.error('Error creating appointment:', e);
    res.status(500).json({ message: e.message || 'Server error' });
  }
});

// Get patient's booked time slots for a specific date (to prevent double booking)
router.get('/patient-slots/:date', requireAuth, async (req, res) => {
  try {
    const { date } = req.params;
    
    const patientAppointments = await Appointment.find({
      patient: req.auth!.userId,
      preferredDate: date,
      status: { $in: ['pending', 'confirmed'] }
    }).populate(DOCTOR_WITH_USER).select('preferredTime doctor');

    const bookedSlots = patientAppointments.map(apt => ({
      time: apt.preferredTime,
      doctorName: (apt as any).doctor?.name || (apt as any).doctor?.user?.name || 'Doctor'
    }));

    const appointmentCount = patientAppointments.length;

    const { maxAppointmentsPerPatientPerDay } = await getSettings();
    res.json({ bookedSlots, appointmentCount, dailyLimit: maxAppointmentsPerPatientPerDay, maxReached: appointmentCount >= maxAppointmentsPerPatientPerDay });
  } catch (e) {
    console.error('Error fetching patient slots:', e);
    res.status(500).json({ message: 'Server error' });
  }
});

// Check doctor availability for a specific month (for calendar display)
router.get('/doctor-availability/:doctorId/:year/:month', async (req, res) => {
  try {
    const { doctorId } = req.params;
    
    const doctor = await Doctor.findById(doctorId);
    if (!doctor) {
      return res.status(404).json({ message: 'Doctor not found' });
    }

    // Create a map of available days
    const availableDays: { [key: string]: boolean } = {};
    
    if (doctor.availability) {
      doctor.availability.forEach(dayAvail => {
        availableDays[dayAvail.day.toLowerCase()] = dayAvail.enabled;
      });
    }

    res.json({ availableDays, availability: doctor.availability || [] });
  } catch (e) {
    console.error('Error fetching doctor availability:', e);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get patient's appointments (with their rating, if any)
router.get('/me', requireAuth, async (req, res) => {
  try {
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
    res.status(500).json({ message: 'Server error' });
  }
});

// Get doctor's patient requests
router.get('/doctor/requests', requireAuth, async (req, res) => {
  try {
    const doctor = await Doctor.findOne({ user: req.auth!.userId });
    if (!doctor) return res.status(404).json({ message: 'Doctor not found' });

    const requests = await Appointment.find({ doctor: doctor._id })
      .populate('patient', 'name email avatar')
      .sort({ createdAt: -1 });
    res.json({ requests });
  } catch (e) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Accept appointment request (doctor)
router.put('/:id/accept', requireAuth, async (req, res) => {
  try {
    const appt = await loadOwnAppointment(req, res, ['doctor']);
    if (!appt) return;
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
    res.status(500).json({ message: 'Server error' });
  }
});

// Decline appointment request (doctor)
router.put('/:id/decline', requireAuth, async (req, res) => {
  try {
    const appt = await loadOwnAppointment(req, res, ['doctor']);
    if (!appt) return;
    const { reason } = req.body;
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
    res.status(500).json({ message: 'Server error' });
  }
});

// Reschedule appointment (doctor): new date and time, patient is notified
router.patch('/:id', requireAuth, async (req, res) => {
  try {
    const { preferredDate, preferredTime } = req.body;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(preferredDate || '') || !/^\d{2}:\d{2}$/.test(preferredTime || '')) {
      return res.status(400).json({ message: 'Please choose a valid date and time' });
    }
    if (!isAppointmentFuture(preferredDate, preferredTime)) {
      return res.status(400).json({ message: 'The new time must be in the future' });
    }

    const appt = await loadOwnAppointment(req, res, ['doctor']);
    if (!appt) return;
    if (!ACTIVE_STATUSES.includes(appt.status)) {
      return res.status(400).json({ message: `A ${appt.status} appointment cannot be rescheduled` });
    }

    const clash = await Appointment.exists({
      _id: { $ne: appt._id },
      doctor: appt.doctor,
      preferredDate,
      preferredTime,
      status: { $in: ACTIVE_STATUSES },
    });
    if (clash) return res.status(409).json({ message: 'You already have an appointment at that time' });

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
    res.status(500).json({ message: 'Server error' });
  }
});

// Cancel appointment (patient or doctor)
router.put('/:id/cancel', requireAuth, async (req, res) => {
  try {
    const appt = await loadOwnAppointment(req, res, ['patient', 'doctor']);
    if (!appt) return;
    if (!ACTIVE_STATUSES.includes(appt.status)) {
      return res.status(400).json({ message: `A ${appt.status} appointment cannot be cancelled` });
    }
    // Patients must cancel a confirmed appointment early enough (Admin -> Settings); doctors always can
    const isPatient = String(appt.patient) === req.auth!.userId;
    const { appointmentCancellationHours } = await getSettings();
    const hoursLeft = (appointmentStart(appt.preferredDate, appt.preferredTime).getTime() - Date.now()) / 3_600_000;
    if (isPatient && appt.status === 'confirmed' && hoursLeft < appointmentCancellationHours) {
      return res.status(400).json({
        message: `Confirmed appointments can only be cancelled at least ${appointmentCancellationHours} hours before they start. Please contact your doctor.`
      });
    }
    appt.status = 'cancelled';
    await appt.save();
    await appt.populate(DOCTOR_WITH_USER);
    res.json({ appointment: appt, message: 'Appointment cancelled successfully' });
  } catch (e) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Complete appointment (doctor)
router.put('/:id/complete', requireAuth, async (req, res) => {
  try {
    const appt = await loadOwnAppointment(req, res, ['doctor']);
    if (!appt) return;
    appt.status = 'completed';
    await appt.save();
    await appt.populate(APPOINTMENT_PARTIES);
    res.json({ appointment: appt, message: 'Appointment verified and completed successfully' });
  } catch (e) {
    res.status(500).json({ message: 'Server error' });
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

    // Generate 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    appt.verificationOTP = otp;
    appt.otpExpiresAt = otpExpiresAt;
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
  } catch (e: any) {
    console.error('Error generating OTP:', e);
    res.status(500).json({ message: 'Server error' });
  }
});

// Verify OTP and complete appointment
router.post('/:id/verify-otp', requireAuth, async (req, res) => {
  try {
    const { otp } = req.body;
    const appt = await loadOwnAppointment(req, res, ['doctor']);
    if (!appt) return;
    if (!appt.verificationOTP) {
      return res.status(400).json({ message: 'No OTP generated for this appointment' });
    }
    if (!appt.otpExpiresAt || appt.otpExpiresAt < new Date()) {
      return res.status(400).json({ message: 'OTP has expired. Please generate a new one.' });
    }
    if (appt.verificationOTP !== otp) {
      return res.status(400).json({ message: 'Invalid OTP' });
    }

    // OTP verified, complete the appointment
    appt.status = 'completed';
    appt.verificationOTP = undefined;
    appt.otpExpiresAt = undefined;
    await appt.save();
    await appt.populate(APPOINTMENT_PARTIES);

    res.json({ 
      appointment: appt, 
      message: 'Appointment verified and completed successfully' 
    });
  } catch (e: any) {
    console.error('Error verifying OTP:', e);
    res.status(500).json({ message: 'Server error' });
  }
});

export default router;
