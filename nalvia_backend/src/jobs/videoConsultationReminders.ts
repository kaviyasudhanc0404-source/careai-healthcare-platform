import { VideoConsultation } from '../models/VideoConsultation.js';
import { sendVideoVisitReminder } from '../services/emails.js';
import { notifyUsers } from '../services/notificationService.js';
import { APPOINTMENT_PARTIES, visitParties } from '../services/videoSessionService.js';
import { env } from '../config/env.js';

/** Reminders sent before a video consultation: minutes before -> flag on the session. The latest one comes first. */
const REMINDERS = [
  { minutes: 5, flag: 'fiveMinutes' },
  { minutes: 10, flag: 'tenMinutes' },
] as const;

/** Email + in-app reminder to the doctor and the patient of one session */
async function sendReminder(session: any, minutesBefore: number) {
  const wait = `${minutesBefore} ${minutesBefore === 1 ? 'minute' : 'minutes'}`;
  const appointment = session.appointment;
  const { doctor, patient, visit } = visitParties(appointment);
  const joinLink = `${env.frontendUrl}/video-consultation/${appointment._id}`;

  for (const [person, other] of [[doctor, patient], [patient, doctor]]) {
    await sendVideoVisitReminder(person, visit, wait, joinLink);
    await notifyUsers([person.id], {
      title: `🎥 Video Consultation in ${wait}`,
      message: `Your video consultation with ${other.name} starts in ${wait}. Please be ready to join.`,
      type: 'warning',
      metadata: { type: 'appointment', appointmentId: appointment._id.toString() },
    });
  }
}

/**
 * Send due reminders and mark sessions nobody joined as no-show.
 * Runs every minute.
 */
export async function checkVideoConsultationReminders() {
  try {
    const now = new Date();

    const upcoming = await VideoConsultation.find({
      status: { $in: ['scheduled', 'waiting'] },
      scheduledStartTime: { $gte: now, $lte: new Date(now.getTime() + 11 * 60_000) },
    }).populate({ path: 'appointment', populate: APPOINTMENT_PARTIES });

    for (const session of upcoming) {
      if (!session.appointment) continue;
      const minutesUntil = Math.round((session.scheduledStartTime.getTime() - now.getTime()) / 60_000);

      // Only the latest one that is due: when the server slept through the first, people get one email with the right time
      const due = REMINDERS.findIndex(({ minutes }) => minutesUntil <= minutes);
      if (due < 0 || session.remindersSent[REMINDERS[due].flag]) continue;
      for (const { flag } of REMINDERS.slice(due)) session.remindersSent[flag] = true;
      await session.save(); // before sending, so that a failure never sends them every minute
      await sendReminder(session, Math.max(1, minutesUntil));
    }

    // No-shows: 10 minutes past the start and nobody joined
    const noShow = await VideoConsultation.updateMany(
      {
        status: 'scheduled',
        scheduledStartTime: { $lt: new Date(now.getTime() - 10 * 60 * 1000) },
        doctorJoined: { $ne: true },
        patientJoined: { $ne: true },
      },
      { status: 'no-show' },
    );
    if (noShow.modifiedCount) console.log(`Marked ${noShow.modifiedCount} video session(s) as no-show`);
  } catch (error) {
    console.error('Error in video consultation reminder job:', error);
  }
}

/** Start the reminder check: now, then every minute */
export function startVideoConsultationReminderJob() {
  console.log('🎥 Starting video consultation reminder job...');
  checkVideoConsultationReminders();
  setInterval(checkVideoConsultationReminders, 60 * 1000);
}
