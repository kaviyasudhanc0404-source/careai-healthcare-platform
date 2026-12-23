import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';

export interface NotificationData {
  title: string;
  message: string;
  type: 'info' | 'warning' | 'alert' | 'success';
  metadata?: {
    type?: 'doctor_registration' | 'patient_registration' | 'appointment' | 'rating';
    doctorId?: string;
    patientId?: string;
    appointmentId?: string;
    ratingId?: string;
  };
}

/**
 * In-app notification for specific users. The single place notifications are created.
 * Never throws: a failed notification must not break the main action.
 * `createdBy` defaults to the first recipient (system notification).
 */
export async function notifyUsers(userIds: unknown[], data: NotificationData, createdBy?: unknown): Promise<void> {
  // ids may be strings or ObjectIds; Mongoose casts the strings back
  const recipients = userIds.filter(Boolean).map(String);
  if (recipients.length === 0) return;
  try {
    await Notification.create({
      ...data,
      targetAudience: 'individual',
      specificUsers: recipients,
      recipients: recipients.length,
      createdBy: createdBy ? String(createdBy) : recipients[0],
      status: 'sent',
      sentDate: new Date(),
    });
  } catch (error) {
    console.error(`Failed to create notification "${data.title}":`, error);
  }
}

/** Notification for all admin users */
export async function notifyAdmins(data: NotificationData): Promise<void> {
  const admins = await User.find({ role: 'admin' }).select('_id');
  await notifyUsers(admins.map((admin) => admin._id), data);
}

/**
 * Create notification for new doctor registration
 */
export async function notifyNewDoctorRegistration(doctorName: string, doctorId: string, email: string): Promise<void> {
  await notifyAdmins({
    title: '👨‍⚕️ New Doctor Registration',
    message: `${doctorName} (${email}) has registered as a doctor and is pending approval.`,
    type: 'info',
    metadata: {
      type: 'doctor_registration',
      doctorId
    }
  });
}

/**
 * Create notification for new patient registration
 */
export async function notifyNewPatientRegistration(patientName: string, patientId: string, email: string): Promise<void> {
  await notifyAdmins({
    title: '👤 New Patient Registration',
    message: `${patientName} (${email}) has registered as a patient.`,
    type: 'success',
    metadata: {
      type: 'patient_registration',
      patientId
    }
  });
}

/**
 * Create notification for new appointment
 */
export async function notifyNewAppointment(patientName: string, doctorName: string, appointmentId: string, date: string): Promise<void> {
  await notifyAdmins({
    title: '📅 New Appointment Booked',
    message: `${patientName} booked an appointment with Dr. ${doctorName} on ${date}.`,
    type: 'info',
    metadata: {
      type: 'appointment',
      appointmentId
    }
  });
}

/**
 * Create notification for new rating
 */
export async function notifyNewRating(patientName: string, doctorName: string, rating: number, ratingId: string): Promise<void> {
  await notifyAdmins({
    title: '⭐ New Rating Submitted',
    message: `${patientName} gave Dr. ${doctorName} a ${rating}-star rating.`,
    type: 'success',
    metadata: {
      type: 'rating',
      ratingId
    }
  });
}

/**
 * Create notification for a specific patient about profile completion
 */
export async function notifyPatientProfileCompletion(patientId: string, patientName: string): Promise<void> {
  await notifyUsers([patientId], {
    title: '👤 Complete Your Profile',
    message: `Welcome ${patientName}! Please complete your profile by adding your phone number, date of birth, gender, and address to get the best healthcare experience.`,
    type: 'info',
    metadata: { type: 'patient_registration', patientId },
  });
}
