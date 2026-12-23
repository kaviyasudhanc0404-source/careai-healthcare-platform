import cron from 'node-cron';
import { sendDeletionWarnings } from '../jobs/autoDeleteIncompleteDoctors.js';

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
  });

  console.log('[Scheduler] All scheduled jobs initialized successfully');
  console.log('[Scheduler] - Profile completion reminders: Daily at 9:00 AM');
}
