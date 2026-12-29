import { Appointment, DOCTOR_WITH_USER, appointmentStart } from '../models/Appointment.js';
import { VideoConsultation, type IVideoConsultation } from '../models/VideoConsultation.js';
import { HttpError } from '../lib/httpError.js';
import { newRoomName, VIDEO_CONSULTATION_DURATION } from './jitsiService.js';
import { VisitEmail, withTitle } from './emails.js';

/**
 * Shared helpers for video consultation sessions.
 * Every route uses these, so session creation and access checks live in ONE place.
 */

/** Doctor (with user) + patient, populated on an appointment */
export const APPOINTMENT_PARTIES = [DOCTOR_WITH_USER, { path: 'patient', select: 'name email' }];

const SESSION_POPULATE = { path: 'appointment', populate: APPOINTMENT_PARTIES };

const getScheduledStart = (appointment: any): Date =>
  appointmentStart(appointment.preferredDate, appointment.preferredTime);

/**
 * Create the video session for a confirmed video appointment, once: doctor and patient may open it at the same moment.
 * `appointment` must have doctor.user and patient populated (APPOINTMENT_PARTIES).
 */
export async function createVideoSession(appointment: any) {
  const room = newRoomName();
  const session = {
    doctor: appointment.doctor?._id ?? appointment.doctor,
    patient: appointment.patient?._id ?? appointment.patient,
    jitsiRoomId: room,
    jitsiRoomName: room,
    scheduledStartTime: getScheduledStart(appointment),
    maxDuration: VIDEO_CONSULTATION_DURATION,
    status: 'scheduled',
    consultationType: 'video',
    chatMessages: [],
    remindersSent: { tenMinutes: false, fiveMinutes: false },
  };
  return VideoConsultation.findOneAndUpdate({ appointment: appointment._id }, { $setOnInsert: session }, { upsert: true, returnDocument: 'after' });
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
export function findVideoSession(appointmentId: string) {
  return VideoConsultation.findOne({ appointment: appointmentId }).populate(SESSION_POPULATE);
}

/** Existing session, or a new one for a confirmed video appointment. Only for the two people of the visit. */
export async function getOrCreateVideoSession(appointmentId: string, userId: string) {
  const existing = await findVideoSession(appointmentId);
  if (existing) {
    getParticipant(existing, userId);
    return existing;
  }

  const appointment = await Appointment.findById(appointmentId).populate(APPOINTMENT_PARTIES);
  if (!appointment) throw new HttpError(404, 'Appointment not found');
  getParticipant({ appointment }, userId);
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
export async function requireVideoSession(appointmentId: string) {
  const session = await findVideoSession(appointmentId);
  if (!session) throw new HttpError(404, 'Video session not found');
  return session;
}

export const CLOSED: IVideoConsultation['status'][] = ['completed', 'cancelled', 'no-show'];
/** Nobody enters a call that has ended, or whose visit is finished or cancelled. The visit must be populated. */
export const isOver = ({ status, appointment }: Pick<IVideoConsultation, 'status'> & { appointment: any }) => CLOSED.includes(status) || appointment?.status !== 'confirmed';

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
