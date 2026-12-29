import mongoose, { type QueryFilter } from 'mongoose';
import { Notification, type INotification } from '../models/Notification.js';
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

/** Notification for all admin users. Never throws either. */
export async function notifyAdmins(data: NotificationData): Promise<void> {
  const admins = await User.find({ role: 'admin' }).select('_id').catch(() => []);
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

// ---------- Reading and removing a user's notifications ----------

type Viewer = { _id: unknown; role: string; createdAt?: Date };

const AUDIENCE_BY_ROLE: Record<string, INotification['targetAudience']> = { doctor: 'doctors', patient: 'patients' };

/**
 * Notifications this user can see: broadcasts for everyone or their role, and the ones
 * sent to them, from the day they joined, minus broadcasts they removed.
 * Every user route filters with this, so a user can never touch someone else's notification.
 */
export function visibleTo(user: Viewer, notificationId?: string): QueryFilter<INotification> {
  const userId = new mongoose.Types.ObjectId(String(user._id));
  const audiences: INotification['targetAudience'][] = ['all', ...(AUDIENCE_BY_ROLE[user.role] ? [AUDIENCE_BY_ROLE[user.role]] : [])];
  return {
    ...(notificationId ? { _id: notificationId } : {}),
    $or: [
      { targetAudience: { $in: audiences } },
      { targetAudience: 'individual', specificUsers: userId },
    ],
    ...(user.createdAt ? { sentDate: { $gte: user.createdAt } } : {}),
    deletedBy: { $ne: userId },
  };
}

/** Mark one notification (or all of them) as read. Returns how many changed. */
export async function markRead(user: Viewer, notificationId?: string): Promise<number> {
  const userId = new mongoose.Types.ObjectId(String(user._id));
  const result = await Notification.updateMany(
    { ...visibleTo(user, notificationId), readBy: { $ne: userId } },
    { $addToSet: { readBy: userId } },
  );
  return result.matchedCount;
}

/**
 * Delete one notification (or all of them) for this user. Returns how many were removed.
 * - Sent to this user: they are taken off it, and once nobody is left the record is
 *   deleted from the database for good.
 * - An admin broadcast to everyone/a role: hidden for this user only, because other users
 *   still need it (the admin removes it for everyone in the Notification Center).
 */
export async function removeForUser(user: Viewer, notificationId?: string): Promise<number> {
  const userId = new mongoose.Types.ObjectId(String(user._id));
  const filter = visibleTo(user, notificationId);

  const personal = await Notification.updateMany(
    { ...filter, targetAudience: 'individual' },
    { $pull: { specificUsers: userId, readBy: userId } },
  );
  const broadcast = await Notification.updateMany(
    { ...filter, targetAudience: { $ne: 'individual' } },
    { $addToSet: { deletedBy: userId } },
  );
  await deleteEmptyNotifications();
  return personal.modifiedCount + broadcast.modifiedCount;
}

/** Personal notifications with no recipients left are deleted for good */
function deleteEmptyNotifications() {
  return Notification.deleteMany({ targetAudience: 'individual', specificUsers: { $size: 0 } });
}

/**
 * A deleted account leaves no trace: notifications it caused or that mention it, its visits
 * or its ratings are deleted, and it is taken off every other one.
 */
export async function deleteNotificationsAbout(personIds: string[], thingIds: string[]): Promise<void> {
  const users = personIds.map((id) => new mongoose.Types.ObjectId(id));
  await Notification.deleteMany({
    targetAudience: 'individual',
    $or: [
      { createdBy: { $in: users } },
      { 'metadata.patientId': { $in: personIds } },
      { 'metadata.doctorId': { $in: personIds } },
      { 'metadata.appointmentId': { $in: thingIds } },
      { 'metadata.ratingId': { $in: thingIds } },
    ],
  });
  const isUser = { $in: users };
  await Notification.updateMany(
    { $or: [{ specificUsers: isUser }, { readBy: isUser }, { deletedBy: isUser }] },
    { $pull: { specificUsers: isUser, readBy: isUser, deletedBy: isUser } },
  );
  await deleteEmptyNotifications();
}

/**
 * One-time cleanup: personal notifications users "cleared" before deletes became permanent
 * were only hidden. Take those users off them and delete the ones nobody has left.
 */
export async function purgeClearedNotifications(): Promise<void> {
  try {
    await Notification.updateMany(
      { targetAudience: 'individual', 'deletedBy.0': { $exists: true } },
      [{
        $set: {
          specificUsers: { $setDifference: ['$specificUsers', '$deletedBy'] },
          readBy: { $setDifference: ['$readBy', '$deletedBy'] },
          deletedBy: [],
        },
      }],
      { updatePipeline: true },
    );
    const { deletedCount } = await deleteEmptyNotifications();
    if (deletedCount > 0) console.log(`🧹 Deleted ${deletedCount} cleared notification(s)`);
  } catch (error) {
    console.error('Failed to purge cleared notifications:', error);
  }
}
