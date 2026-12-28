import { Appointment, DOCTOR_WITH_USER, appointmentStart } from '../models/Appointment.js';
import { VideoConsultation } from '../models/VideoConsultation.js';
import {
  generateJitsiRoomId,
  generateJitsiRoomName,
  VIDEO_CONSULTATION_DURATION,
} from './jitsiService.js';
import { VisitEmail, withTitle } from './emails.js';

/**
 * Shared helpers for video consultation sessions.
 * Every route uses these, so session creation and access checks live in ONE place.
 */

/** An error that carries the HTTP status to send back */
export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Doctor (with user) + patient, populated on an appointment */
export const APPOINTMENT_PARTIES = [DOCTOR_WITH_USER, { path: 'patient', select: 'name email' }];

const SESSION_POPULATE = { path: 'appointment', populate: APPOINTMENT_PARTIES };

const getScheduledStart = (appointment: any): Date =>
  appointmentStart(appointment.preferredDate, appointment.preferredTime);

/**
 * Create the video session for a confirmed video appointment.
 * `appointment` must have doctor.user and patient populated (APPOINTMENT_PARTIES).
 */
export async function createVideoSession(appointment: any) {
  const { doctor, patient } = visitParties(appointment);

  return VideoConsultation.create({
    appointment: appointment._id,
    doctor: appointment.doctor?._id ?? appointment.doctor,
    patient: appointment.patient?._id ?? appointment.patient,
    jitsiRoomId: generateJitsiRoomId(appointment._id.toString()),
    jitsiRoomName: generateJitsiRoomName(doctor.name, patient.name),
    scheduledStartTime: getScheduledStart(appointment),
    maxDuration: VIDEO_CONSULTATION_DURATION,
    status: 'scheduled',
    consultationType: 'video',
    chatMessages: [],
    remindersSent: { tenMinutes: false, fiveMinutes: false },
  });
}

/** Appointment moved to a new date/time: move its video session and re-arm the reminders */
export async function rescheduleVideoSession(appointment: any) {
  await VideoConsultation.updateOne(
    { appointment: appointment._id, status: { $in: ['scheduled', 'waiting'] } },
    {
      scheduledStartTime: getScheduledStart(appointment),
      remindersSent: { tenMinutes: false, fiveMinutes: false },
    },
  );
}

/** Session for an appointment, with doctor + patient populated (or null) */
export function findVideoSession(appointmentId: string, extraFilter: Record<string, unknown> = {}) {
  return VideoConsultation.findOne({ appointment: appointmentId, ...extraFilter }).populate(SESSION_POPULATE);
}

/** Existing session, or a new one for a confirmed video appointment */
export async function getOrCreateVideoSession(appointmentId: string) {
  const existing = await findVideoSession(appointmentId);
  if (existing) return existing;

  const appointment = await Appointment.findById(appointmentId).populate(APPOINTMENT_PARTIES);
  if (!appointment) throw new HttpError(404, 'Appointment not found');
  if (appointment.consultationType !== 'video') {
    throw new HttpError(400, 'This appointment is not a video consultation');
  }
  if (appointment.status !== 'confirmed') {
    throw new HttpError(400, 'Appointment must be confirmed to access the video consultation');
  }

  await createVideoSession(appointment);
  return (await findVideoSession(appointmentId))!;
}

/** Session that must already exist */
export async function requireVideoSession(appointmentId: string, extraFilter: Record<string, unknown> = {}) {
  const session = await findVideoSession(appointmentId, extraFilter);
  if (!session) throw new HttpError(404, 'Video session not found');
  return session;
}

/** Who the logged-in user is in this session. Throws 403 for anyone else. */
export function getParticipant(session: any, userId: string) {
  const appointment = session.appointment as any;
  const doctorUser = appointment?.doctor?.user;
  const patient = appointment?.patient;

  if (doctorUser?._id?.toString() === userId) {
    return {
      role: 'doctor' as const,
      isDoctor: true,
      isPatient: false,
      displayName: `Dr. ${doctorUser.name || 'Doctor'}`,
      email: doctorUser.email as string | undefined,
      appointment,
    };
  }
  if (patient?._id?.toString() === userId) {
    return {
      role: 'patient' as const,
      isDoctor: false,
      isPatient: true,
      displayName: (patient.name as string) || 'Patient',
      email: patient.email as string | undefined,
      appointment,
    };
  }
  throw new HttpError(403, 'You are not authorized to access this video consultation');
}

/** Send HttpErrors with their status; log anything else as a 500 */
export function sendVideoError(res: any, error: unknown, fallbackMessage: string) {
  if (error instanceof HttpError) {
    return res.status(error.status).json({ message: error.message });
  }
  console.error(`${fallbackMessage}:`, error);
  return res.status(500).json({ message: fallbackMessage });
}

/** Who takes part in a visit and what its emails show. The appointment must be loaded with APPOINTMENT_PARTIES. */
export function visitParties(appointment: any) {
  const doctorUser = appointment.doctor?.user;
  const patientUser = appointment.patient;
  const doctor = { id: doctorUser?._id, email: doctorUser?.email, name: withTitle(doctorUser?.name || 'Doctor') };
  const patient = {
    id: patientUser?._id,
    email: patientUser?.email || appointment.patientEmail,
    name: patientUser?.name || appointment.patientName || 'Patient',
  };
  const visit: VisitEmail = {
    doctorName: doctor.name,
    patientName: patient.name,
    date: appointment.preferredDate,
    time: appointment.preferredTime,
  };
  return { doctor, patient, visit };
}
