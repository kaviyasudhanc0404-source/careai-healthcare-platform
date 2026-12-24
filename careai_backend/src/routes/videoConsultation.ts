import { Router } from 'express';
import { VideoConsultation } from '../models/VideoConsultation.js';
import { Appointment } from '../models/Appointment.js';
import { Doctor } from '../models/Doctor.js';
import { requireAuth } from '../middleware/auth.js';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import {
  getJitsiClientConfig,
  createJitsiJoinDetails,
  isWithinConsultationWindow,
  calculateRemainingTime
} from '../services/jitsiService.js';
import {
  BOOKABLE_TYPES,
  BookingError,
  MIN_LEAD_MINUTES,
  getDaySlots,
  validateBookingDate,
} from '../services/bookingService.js';
import { clinicNow } from '../lib/clinicTime.js';
import {
  getOrCreateVideoSession,
  requireVideoSession,
  getParticipant,
  sendVideoError
} from '../services/videoSessionService.js';
import { sendVideoConsultationEnded } from '../services/videoEmailService.js';

const router = Router();

/**
 * Free, still-bookable slots for one doctor, date and consultation type.
 * Video: 15-minute sessions with a 10-minute gap. In-person: 30 minutes.
 * Times already passed (or starting within MIN_LEAD_MINUTES) are never offered.
 */
router.get('/available-slots/:doctorId/:date', requireAuth, async (req, res) => {
  try {
    const { doctorId, date } = req.params;
    const consultationType = String(req.query.consultationType || 'video');
    if (!(BOOKABLE_TYPES as readonly string[]).includes(consultationType)) {
      return res.status(400).json({ message: 'Unknown consultation type' });
    }
    if (!mongoose.isValidObjectId(doctorId)) return res.status(404).json({ message: 'Doctor not found' });

    const doctor = await Doctor.findById(doctorId);
    if (!doctor || !doctor.isApproved || doctor.isBlocked) {
      return res.status(404).json({ message: 'Doctor not found' });
    }

    const now = clinicNow();
    const clock = { today: now.date, nowMinutes: now.minutes, timezone: env.appTimezone, minLeadMinutes: MIN_LEAD_MINUTES };
    try {
      validateBookingDate(date);
    } catch (e) {
      if (!(e instanceof BookingError)) throw e;
      return res.json({ ...clock, availableSlots: [], bookedSlots: [], isAvailable: false, reason: e.code, message: e.message });
    }

    const day = await getDaySlots(doctor, date, consultationType);
    return res.json({
      ...clock,
      ...day,
      allSlots: day.availableSlots,
      isFullyBooked: day.reason === 'fully_booked',
      remainingSlots: Math.max(0, day.maxPatientsPerDay - day.currentBookingsCount),
      consultationType,
    });
  } catch (error) {
    console.error('Error fetching available slots:', error);
    res.status(500).json({ message: 'Failed to fetch available slots' });
  }
});

/**
 * Get video consultation session details
 */
router.get('/session/:appointmentId', requireAuth, async (req, res) => {
  try {
    const session = await getOrCreateVideoSession(req.params.appointmentId);
    const { isDoctor, isPatient, role } = getParticipant(session, req.auth!.userId);

    const canJoin = isWithinConsultationWindow(session.scheduledStartTime, session.maxDuration);
    const remainingTime = session.status === 'in-progress' && session.actualStartTime
      ? calculateRemainingTime(session.actualStartTime, session.maxDuration)
      : null;

    return res.json({
      session,
      jitsiConfig: getJitsiClientConfig(),
      canJoin,
      remainingTime,
      isDoctor,
      isPatient,
      userRole: role
    });
  } catch (error) {
    return sendVideoError(res, error, 'Failed to fetch video session');
  }
});

/**
 * Join video consultation: returns the JaaS room + a signed token for this user
 */
router.post('/join/:appointmentId', requireAuth, async (req, res) => {
  try {
    const userId = req.auth!.userId;
    const session = await getOrCreateVideoSession(req.params.appointmentId);
    const participant = getParticipant(session, userId);

    if (!isWithinConsultationWindow(session.scheduledStartTime, session.maxDuration)) {
      return res.status(400).json({
        message: 'Cannot join - consultation time window has not started or has ended'
      });
    }

    // Signed JaaS token (doctor = moderator)
    const { roomName, jwt } = createJitsiJoinDetails(
      session.jitsiRoomName,
      { id: userId, name: participant.displayName, email: participant.email },
      participant.isDoctor
    );

    // Update join status
    const now = new Date();
    if (participant.isDoctor && !session.doctorJoined) {
      session.doctorJoined = true;
      session.doctorJoinedAt = now;
    } else if (participant.isPatient && !session.patientJoined) {
      session.patientJoined = true;
      session.patientJoinedAt = now;
    }

    // If both have joined and session not started, start it
    if (session.doctorJoined && session.patientJoined && session.status === 'scheduled') {
      session.status = 'in-progress';
      session.actualStartTime = now;
    } else if (session.status === 'scheduled') {
      session.status = 'waiting';
    }

    await session.save();

    return res.json({
      session,
      jitsiConfig: {
        ...getJitsiClientConfig(),
        userInfo: { displayName: participant.displayName, email: participant.email || '' }
      },
      roomId: session.jitsiRoomId,
      roomName,
      jwt,
      isDoctor: participant.isDoctor,
      displayName: participant.displayName
    });
  } catch (error) {
    return sendVideoError(res, error, 'Failed to join video session');
  }
});

/**
 * Send chat message in video consultation
 */
router.post('/chat/:appointmentId', requireAuth, async (req, res) => {
  try {
    const { message } = req.body;
    if (!message || !message.trim()) {
      return res.status(400).json({ message: 'Message cannot be empty' });
    }

    const session = await requireVideoSession(req.params.appointmentId);
    const { role, displayName } = getParticipant(session, req.auth!.userId);

    session.chatMessages.push({
      sender: role,
      senderName: displayName,
      message: message.trim(),
      timestamp: new Date()
    });
    await session.save();

    return res.json({ message: 'Message sent', chatMessages: session.chatMessages });
  } catch (error) {
    return sendVideoError(res, error, 'Failed to send message');
  }
});

/**
 * Get chat messages for video consultation
 */
router.get('/chat/:appointmentId', requireAuth, async (req, res) => {
  try {
    const session = await requireVideoSession(req.params.appointmentId);
    getParticipant(session, req.auth!.userId);

    return res.json({ chatMessages: session.chatMessages });
  } catch (error) {
    return sendVideoError(res, error, 'Failed to fetch messages');
  }
});

/**
 * End video consultation
 */
router.post('/end/:appointmentId', requireAuth, async (req, res) => {
  try {
    const { appointmentId } = req.params;
    const { reason } = req.body;

    const session = await requireVideoSession(appointmentId);
    const { appointment } = getParticipant(session, req.auth!.userId);

    // Calculate duration
    const now = new Date();
    const duration = session.actualStartTime
      ? Math.round((now.getTime() - session.actualStartTime.getTime()) / 60000)
      : 0;

    // Determine status: cancelled if nobody joined, or a reason (network issue, early leave) was given
    let status: 'completed' | 'cancelled' = 'completed';
    let cancellationReason: string | undefined;
    if (duration < 2 && !session.doctorJoined && !session.patientJoined) {
      status = 'cancelled';
      cancellationReason = reason || 'Session ended without participants joining';
    } else if (reason) {
      status = 'cancelled';
      cancellationReason = reason;
    }

    session.status = status;
    session.actualEndTime = now;
    session.duration = duration;
    if (cancellationReason) {
      session.cancellationReason = cancellationReason;
    }
    await session.save();

    await Appointment.findByIdAndUpdate(appointmentId, {
      status,
      ...(cancellationReason && { declineReason: cancellationReason })
    });

    // Notify both parties
    try {
      const doctorName = appointment?.doctor?.user?.name || 'Doctor';
      const patientName = appointment?.patient?.name || 'Patient';
      const recipients = [
        { to: appointment?.doctor?.user?.email, recipientName: doctorName },
        { to: appointment?.patient?.email, recipientName: patientName }
      ];

      for (const { to, recipientName } of recipients) {
        if (!to) continue;
        await sendVideoConsultationEnded({
          to,
          recipientName,
          patientName,
          doctorName,
          date: appointment.preferredDate,
          time: appointment.preferredTime,
          duration,
          status
        });
      }
    } catch (emailError) {
      console.error('Failed to send end call notifications:', emailError);
    }

    return res.json({ message: `Consultation ${status}`, session, duration });
  } catch (error) {
    return sendVideoError(res, error, 'Failed to end video session');
  }
});

/**
 * Get video consultation logs for doctor
 */
router.get('/logs/doctor', requireAuth, async (req, res) => {
  try {
    const userId = req.auth!.userId;
    
    // Find doctor by user ID
    const doctor = await Doctor.findOne({ user: userId });
    if (!doctor) {
      return res.status(404).json({ message: 'Doctor not found' });
    }
    
    const sessions = await VideoConsultation.find({ doctor: doctor._id })
      .populate({
        path: 'appointment',
        populate: { path: 'patient', select: 'name email' }
      })
      .sort({ createdAt: -1 })
      .limit(50);
    
    return res.json({ sessions });
  } catch (error) {
    console.error('Error fetching doctor logs:', error);
    res.status(500).json({ message: 'Failed to fetch logs' });
  }
});

export default router;
