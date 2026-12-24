import cron from 'node-cron';
import { sendDeletionWarnings } from '../jobs/autoDeleteIncompleteDoctors.js';
import { expireStaleAppointments } from './bookingService.js';
import { env } from '../config/env.js';

/**
 * Initialize and start all scheduled jobs
 */
export function initializeScheduler() {
  console.log('[Scheduler] Initializing scheduled jobs...');
  
  // Run profile completion reminder notification job daily at 9 AM
  cron.schedule('0 9 * * *', async () => {
    console.log('[Scheduler] Running profile completion reminder job at', new Date().toISOString());
    try {
      await sendDeletionWarnings();
      console.log('[Scheduler] Profile reminder job completed');
    } catch (error: any) {
      console.error('[Scheduler] Profile reminder job failed:', error.message);
    }
  }, { timezone: env.appTimezone });

  // Expire unanswered requests at their start time and close old confirmed visits
  cron.schedule('*/5 * * * *', async () => {
    try {
      const expired = await expireStaleAppointments();
      if (expired > 0) console.log(`[Scheduler] Expired ${expired} appointment(s)`);
    } catch (error: any) {
      console.error('[Scheduler] Appointment expiry job failed:', error.message);
    }
  });

  console.log('[Scheduler] All scheduled jobs initialized successfully');
  console.log(`[Scheduler] - Profile completion reminders: Daily at 9:00 AM (${env.appTimezone})`);
  console.log('[Scheduler] - Appointment expiry: every 5 minutes');
}
