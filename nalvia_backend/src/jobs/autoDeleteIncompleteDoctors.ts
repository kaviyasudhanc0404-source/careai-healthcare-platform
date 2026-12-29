import { Doctor } from '../models/Doctor.js';
import { IUser } from '../models/User.js';
import { Notification } from '../models/Notification.js';
import { getSettings } from '../services/settingsService.js';
import { deleteAccount } from '../services/accountService.js';
import { notifyUsers } from '../services/notificationService.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const WARNING_TITLE = 'Complete Your Profile - Account Will Be Deleted Soon!';

/** Doctors who have not finished their profile or their working hours, and are not approved */
export const INCOMPLETE = {
  isApproved: false,
  $or: [{ profileCompleted: { $ne: true } }, { availability: { $in: [null, []] } }],
};

/** Accounts made before `expired` are past the deadline of Admin -> Settings; those before `warn` have less than a day left */
export async function getDeadlines() {
  const { doctorVerificationDays: days } = await getSettings();
  const daysAgo = (count: number) => new Date(Date.now() - count * DAY_MS);
  return { days, expired: daysAgo(days), warn: daysAgo(days - 1) };
}

/** Hours until an account made at this moment is past the deadline */
export const hoursLeft = (createdAt: Date, days: number) => Math.ceil((createdAt.getTime() + days * DAY_MS - Date.now()) / 3_600_000);

/** Deletes the incomplete accounts that are past the deadline. Only `npm run cleanup:doctors` starts this. */
export async function autoDeleteIncompleteDoctors() {
  const { expired } = await getDeadlines();
  const doctors = await Doctor.find({ ...INCOMPLETE, createdAt: { $lt: expired } }).populate<{ user: IUser | null }>('user');

  const errors: { doctorId: string; email: string; error: string }[] = [];
  for (const doctor of doctors) {
    try {
      // A profile without its account has nothing else to clean up
      if (doctor.user) await deleteAccount(doctor.user);
      else await Doctor.deleteOne({ _id: doctor._id });
      console.log(`[Auto-Delete Job] Deleted incomplete doctor account ${doctor.id}`);
    } catch (error) {
      errors.push({ doctorId: doctor.id, email: doctor.user?.email ?? 'unknown', error: (error as Error).message });
    }
  }
  return { deleted: doctors.length - errors.length, errors };
}

/** Warns every doctor whose last day has begun, once. Runs daily. */
export async function sendDeletionWarnings() {
  const { days, expired, warn } = await getDeadlines();
  const doctors = await Doctor.find({ ...INCOMPLETE, createdAt: { $gte: expired, $lt: warn } });

  for (const doctor of doctors) {
    if (await Notification.exists({ specificUsers: doctor.user, title: WARNING_TITLE })) continue;
    await notifyUsers([doctor.user], {
      title: WARNING_TITLE,
      message: `Please complete your doctor profile and set your availability within ${hoursLeft(doctor.createdAt, days)} hours to submit for admin approval. Incomplete accounts are deleted automatically.`,
      type: 'warning',
    });
    console.log(`[Warning Job] Warning sent to doctor ${doctor.id}`);
  }
}
