import { VideoConsultation } from '../models/VideoConsultation.js';
import { sendVideoConsultationReminder } from '../services/videoEmailService.js';
import { notifyUsers } from '../services/notificationService.js';
import { APPOINTMENT_PARTIES } from '../services/videoSessionService.js';
import { env } from '../config/env.js';

/** Reminders sent before a video consultation: minutes before -> flag on the session */
const REMINDERS = [
  { minutes: 10, flag: 'tenMinutes' },
  { minutes: 5, flag: 'fiveMinutes' },
] as const;

/** Email + in-app reminder to the doctor and the patient of one session */
async function sendReminder(session: any, minutesBefore: number) {
  const appointment = session.appointment;
  const doctorName = appointment.doctor?.user?.name || 'Doctor';
  const patientName = appointment.patient?.name || 'Patient';
  const joinLink = `${env.frontendUrl}/video-consultation/${appointment._id}`;

  const recipients = [
    { userId: appointment.doctor?.user?._id, email: appointment.doctor?.user?.email, name: `Dr. ${doctorName}`, other: patientName },
    { userId: appointment.patient?._id, email: appointment.patient?.email, name: patientName, other: `Dr. ${doctorName}` },
  ];

  for (const recipient of recipients) {
    if (recipient.email) {
      await sendVideoConsultationReminder({
        to: recipient.email,
        recipientName: recipient.name,
        doctorName,
        patientName,
        date: appointment.preferredDate,
        time: appointment.preferredTime,
        minutesBefore,
        joinLink,
      });
    }
    await notifyUsers([recipient.userId], {
      title: `🎥 Video Consultation in ${minutesBefore} minutes`,
      message: `Your video consultation with ${recipient.other} starts in ${minutesBefore} minutes. Please be ready to join.`,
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
      scheduledStartTime: { $gte: now },
    }).populate({ path: 'appointment', populate: APPOINTMENT_PARTIES });

    for (const session of upcoming) {
      if (!session.appointment) continue;
      const minutesUntil = Math.floor((new Date(session.scheduledStartTime).getTime() - now.getTime()) / 60000);

      for (const { minutes, flag } of REMINDERS) {
        // +/- 1 minute window, because the job runs once a minute
        if (Math.abs(minutesUntil - minutes) <= 1 && !session.remindersSent[flag]) {
          await sendReminder(session, minutes);
          session.remindersSent[flag] = true;
          await session.save();
        }
      }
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
