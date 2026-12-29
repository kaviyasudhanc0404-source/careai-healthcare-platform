import { Router } from 'express';
import { VideoConsultation } from '../models/VideoConsultation.js';
import { Appointment } from '../models/Appointment.js';
import { Doctor } from '../models/Doctor.js';
import { env } from '../config/env.js';
import { clinicNow } from '../lib/clinicTime.js';
import { HttpError } from '../lib/httpError.js';
import { cleanText } from '../lib/input.js';
import { allowOnly } from '../lib/rateLimit.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { route } from '../middleware/errors.js';
import { checkIds } from '../middleware/safeInput.js';
import {
  getJitsiClientConfig,
  createJitsiJoinDetails,
  isWithinConsultationWindow,
  calculateRemainingTime
} from '../services/jitsiService.js';
import { BOOKABLE_TYPES, MIN_LEAD_MINUTES, getDaySlots, validateBookingDate } from '../services/bookingService.js';
import {
  CLOSED,
  getOrCreateVideoSession,
  requireVideoSession,
  getParticipant,
  isOver,
  visitParties,
} from '../services/videoSessionService.js';
import { sendVideoVisitEnded } from '../services/emails.js';

const router = Router();
router.use(requireAuth);
checkIds(router, 'doctorId', 'appointmentId');

/**
 * Free, still-bookable slots for one doctor, date and consultation type.
 * Video: 15-minute sessions with a 10-minute gap. In-person: 30 minutes.
 * Times already passed (or starting within MIN_LEAD_MINUTES) are never offered.
 */
router.get('/available-slots/:doctorId/:date', route(async (req, res) => {
  const { doctorId, date } = req.params;
  const consultationType = String(req.query.consultationType || 'video');
  if (!(BOOKABLE_TYPES as readonly string[]).includes(consultationType)) throw new HttpError(400, 'Unknown consultation type');

  const doctor = await Doctor.findById(doctorId);
  if (!doctor || !doctor.isApproved || doctor.isBlocked) throw new HttpError(404, 'Doctor not found');

  const now = clinicNow();
  const clock = { today: now.date, nowMinutes: now.minutes, timezone: env.appTimezone, minLeadMinutes: MIN_LEAD_MINUTES };
  try {
    validateBookingDate(date);
  } catch (e) {
    if (!(e instanceof HttpError)) throw e;
    return res.json({ ...clock, availableSlots: [], bookedSlots: [], isAvailable: false, reason: e.code, message: e.message });
  }

  const day = await getDaySlots(doctor, date, consultationType);
  res.json({
    ...clock,
    ...day,
    allSlots: day.availableSlots,
    isFullyBooked: day.reason === 'fully_booked',
    remainingSlots: Math.max(0, day.maxPatientsPerDay - day.currentBookingsCount),
    consultationType,
  });
}));

/** Get video consultation session details */
router.get('/session/:appointmentId', route(async (req, res) => {
  const session = await getOrCreateVideoSession(req.params.appointmentId, req.auth!.userId);
  const { isDoctor, isPatient, role } = getParticipant(session, req.auth!.userId);
  res.json({
    session,
    jitsiConfig: getJitsiClientConfig(),
    canJoin: !isOver(session) && isWithinConsultationWindow(session.scheduledStartTime, session.maxDuration),
    remainingTime: session.status === 'in-progress' && session.actualStartTime ? calculateRemainingTime(session.actualStartTime, session.maxDuration) : null,
    isDoctor,
    isPatient,
    userRole: role,
  });
}));

/** Join video consultation: returns the JaaS room + a signed token for this user */
router.post('/join/:appointmentId', route(async (req, res) => {
  const { userId } = req.auth!;
  const session = await getOrCreateVideoSession(req.params.appointmentId, req.auth!.userId);
  const participant = getParticipant(session, userId);
  if (isOver(session)) throw new HttpError(400, 'This visit is already closed');
  if (!isWithinConsultationWindow(session.scheduledStartTime, session.maxDuration)) {
    throw new HttpError(400, 'Cannot join - consultation time window has not started or has ended');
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
  if (session.doctorJoined && session.patientJoined && ['scheduled', 'waiting'].includes(session.status)) {
    session.status = 'in-progress';
    session.actualStartTime = now;
  } else if (session.status === 'scheduled') {
    session.status = 'waiting';
  }
  await session.save();

  res.json({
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
}));

/** Send chat message in video consultation */
router.post('/chat/:appointmentId', route(async (req, res) => {
  const message = cleanText(req.body.message, 1000);
  if (!message) throw new HttpError(400, 'Message cannot be empty');
  const session = await requireVideoSession(req.params.appointmentId);
  const { role, displayName } = getParticipant(session, req.auth!.userId);
  if (isOver(session)) throw new HttpError(400, 'This visit is already closed');
  allowOnly(`call-chat:${req.auth!.userId}`, 30, 1, 'That was fast. Please wait a minute before the next message.');

  const saved = await VideoConsultation.findByIdAndUpdate(
    session._id,
    { $push: { chatMessages: { sender: role, senderName: displayName, message, timestamp: new Date() } } },
    { returnDocument: 'after' },
  );
  res.json({ message: 'Message sent', chatMessages: saved!.chatMessages });
}));

/** Get chat messages for video consultation */
router.get('/chat/:appointmentId', route(async (req, res) => {
  const session = await requireVideoSession(req.params.appointmentId);
  getParticipant(session, req.auth!.userId);
  res.json({ chatMessages: session.chatMessages });
}));

/** End video consultation: only somebody who joined the call can, and only once */
router.post('/end/:appointmentId', route(async (req, res) => {
  const { appointmentId } = req.params;
  const session = await requireVideoSession(appointmentId);
  const { appointment, isDoctor } = getParticipant(session, req.auth!.userId);
  const answer = (ended: typeof session) => res.json({ message: `Consultation ${ended.status}`, session: ended, duration: ended.duration ?? 0 });
  if (isOver(session)) return answer(session); // the other side was faster
  if (!(isDoctor ? session.doctorJoined : session.patientJoined)) throw new HttpError(400, 'Join the visit before you end it');

  const now = new Date();
  const duration = session.actualStartTime ? Math.round((now.getTime() - session.actualStartTime.getTime()) / 60000) : 0;
  // A reason (network issue, early leave) means the visit did not really take place
  const cancellationReason = cleanText(req.body.reason, 500) || undefined;
  const status = cancellationReason ? ('cancelled' as const) : ('completed' as const);

  // Both sides can press the button at the same moment: one of them closes the visit and sends the emails
  const { modifiedCount } = await VideoConsultation.updateOne(
    { _id: session._id, status: { $nin: CLOSED } },
    { status, actualEndTime: now, duration, ...(cancellationReason && { cancellationReason }) },
  );
  const ended = await requireVideoSession(appointmentId);
  if (!modifiedCount) return answer(ended);

  await Appointment.updateOne({ _id: appointmentId, status: 'confirmed' }, { status, ...(cancellationReason && { declineReason: cancellationReason }) });
  const { doctor, patient, visit } = visitParties(appointment);
  answer(ended);
  for (const person of [doctor, patient]) await sendVideoVisitEnded(person, visit, duration, status);
}));

/** Get video consultation logs for doctor */
router.get('/logs/doctor', requireRole('doctor'), route(async (req, res) => {
  const doctor = await Doctor.findOne({ user: req.auth!.userId });
  if (!doctor) throw new HttpError(404, 'Doctor not found');
  const sessions = await VideoConsultation.find({ doctor: doctor._id })
    .populate({ path: 'appointment', populate: { path: 'patient', select: 'name email' } })
    .sort({ createdAt: -1 })
    .limit(50);
  res.json({ sessions });
}));

export default router;
