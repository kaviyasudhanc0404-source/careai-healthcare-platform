import { Router } from 'express';
import { VideoConsultation } from '../models/VideoConsultation.js';
import { Appointment } from '../models/Appointment.js';
import { Doctor } from '../models/Doctor.js';
import { requireAuth } from '../middleware/auth.js';
import {
  getJitsiClientConfig,
  createJitsiJoinDetails,
  calculateVideoSlots,
  calculateInPersonSlots,
  isWithinConsultationWindow,
  calculateRemainingTime
} from '../services/jitsiService.js';
import {
  getOrCreateVideoSession,
  requireVideoSession,
  getParticipant,
  sendVideoError
} from '../services/videoSessionService.js';
import { sendVideoConsultationEnded } from '../services/videoEmailService.js';

const router = Router();

/**
 * Get available slots for video consultation
 * Implements 15-minute slots with 10-minute gaps
 */
router.get('/available-slots/:doctorId/:date', requireAuth, async (req, res) => {
  try {
    const { doctorId, date } = req.params;
    const { consultationType = 'video' } = req.query;
    
    const doctor = await Doctor.findById(doctorId);
    if (!doctor) {
      return res.status(404).json({ message: 'Doctor not found' });
    }
    
    // Get day of week
    const requestedDate = new Date(date);
    const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const dayName = dayNames[requestedDate.getDay()];
    
    // Check doctor availability for this day
    const dayAvailability = doctor.availability?.find(
      a => a.day.toLowerCase() === dayName && a.enabled
    );
    
    if (!dayAvailability) {
      return res.json({
        availableSlots: [],
        bookedSlots: [],
        isAvailable: false,
        message: `Doctor is not available on ${dayName}`
      });
    }
    
    // Get all existing bookings for this doctor on this date
    const existingAppointments = await Appointment.find({
      doctor: doctorId,
      preferredDate: date,
      status: { $in: ['pending', 'confirmed'] }
    });
    
    const existingBookings = existingAppointments.map(apt => ({
      time: apt.preferredTime,
      consultationType: apt.consultationType
    }));
    
    // Calculate available slots based on consultation type
    let availableSlots: string[];
    if (consultationType === 'video') {
      availableSlots = calculateVideoSlots(
        dayAvailability.start,
        dayAvailability.end,
        existingBookings
      );
    } else {
      availableSlots = calculateInPersonSlots(
        dayAvailability.start,
        dayAvailability.end,
        existingBookings
      );
    }
    
    // Get booked slots
    const bookedSlots = existingBookings.map(b => b.time);
    
    // Check if doctor has reached max patients
    const maxPatientsPerDay = doctor.maxPatientsPerDay || 8;
    const currentBookings = existingAppointments.length;
    const isFullyBooked = currentBookings >= maxPatientsPerDay;
    
    return res.json({
      availableSlots: isFullyBooked ? [] : availableSlots,
      allSlots: availableSlots,
      bookedSlots,
      isAvailable: availableSlots.length > 0 && !isFullyBooked,
      isFullyBooked,
      maxPatientsPerDay,
      currentBookingsCount: currentBookings,
      remainingSlots: maxPatientsPerDay - currentBookings,
      dayAvailability,
      consultationType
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
