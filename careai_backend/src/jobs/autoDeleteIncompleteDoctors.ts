import { Doctor } from '../models/Doctor.js';
import { User } from '../models/User.js';
import { Appointment } from '../models/Appointment.js';
import { Notification } from '../models/Notification.js';
import { getSettings } from '../services/settingsService.js';
import { notifyUsers } from '../services/notificationService.js';

const WARNING_TITLE = 'Complete Your Profile - Account Will Be Deleted Soon!';

/**
 * Auto-delete doctor accounts that haven't completed their profile, availability, 
 * and haven't been approved by admin within the configured deadline
 * This job should be run daily via a cron scheduler
 */
export async function autoDeleteIncompleteDoctors() {
  try {
    console.log('[Auto-Delete Job] Starting incomplete doctor account cleanup...');
    
    // Verification deadline from Admin -> Settings
    const { doctorVerificationDays: verificationDays } = await getSettings();
    
    console.log(`[Auto-Delete Job] Using verification deadline: ${verificationDays} days`);
    
    const deadlineDate = new Date();
    deadlineDate.setDate(deadlineDate.getDate() - verificationDays);
    
    // Find doctors that:
    // 1. Were created more than X days ago (based on settings)
    // 2. Have incomplete profile OR no availability set
    // 3. Are not yet approved by admin
    const incompleteDoctors = await Doctor.find({
      createdAt: { $lt: deadlineDate },
      $or: [
        { profileCompleted: false },
        { profileCompleted: { $exists: false } },
        { availability: { $size: 0 } },
        { availability: null },
        { availability: { $exists: false } }
      ],
      isApproved: false
    }).populate('user', '_id email name');

    console.log(`[Auto-Delete Job] Found ${incompleteDoctors.length} incomplete doctor accounts to delete`);
    
    if (incompleteDoctors.length === 0) {
      console.log('[Auto-Delete Job] No accounts to delete. Job completed.');
      return { deleted: 0, errors: [] };
    }

    const deletionResults = {
      deleted: 0,
      errors: [] as Array<{ doctorId: string; email: string; error: string }>
    };

    for (const doctor of incompleteDoctors) {
      try {
        const userId = doctor.user as any;
        const userEmail = userId?.email || 'unknown';
        const userName = userId?.name || 'Unknown';
        const doctorId = (doctor._id as any).toString();
        
        console.log(`[Auto-Delete Job] Deleting incomplete doctor account: ${userName} (${userEmail})`);
        console.log(`[Auto-Delete Job] - Profile completed: ${doctor.profileCompleted}`);
        console.log(`[Auto-Delete Job] - Availability set: ${doctor.availability?.length || 0} days`);
        console.log(`[Auto-Delete Job] - Admin approved: ${doctor.isApproved}`);
        console.log(`[Auto-Delete Job] - Account age: ${Math.ceil((Date.now() - new Date(doctor.createdAt).getTime()) / (1000 * 60 * 60 * 24))} days`);

        // Delete related data first to maintain referential integrity
        // 1. Delete any appointments (though incomplete profiles shouldn't have any)
        const deletedAppointments = await Appointment.deleteMany({ doctor: doctor._id });
        if (deletedAppointments.deletedCount > 0) {
          console.log(`[Auto-Delete Job] - Deleted ${deletedAppointments.deletedCount} appointments`);
        }
        
        // 2. Delete notifications related to this doctor
        const deletedNotifications = await Notification.deleteMany({ 
          $or: [
            // sent only to this doctor
            { targetAudience: 'individual', specificUsers: { $size: 1, $all: [userId._id] } },
            // admin alerts about this doctor's registration
            { 'metadata.doctorId': String(doctorId) }
          ]
        });
        if (deletedNotifications.deletedCount > 0) {
          console.log(`[Auto-Delete Job] - Deleted ${deletedNotifications.deletedCount} notifications`);
        }

        // 3. Delete the doctor record
        await Doctor.findByIdAndDelete(doctor._id);
        
        // 4. Delete the user account
        await User.findByIdAndDelete(userId._id);
        
        deletionResults.deleted++;
        console.log(`[Auto-Delete Job] Successfully deleted account for ${userEmail}`);
        
      } catch (error: any) {
        const errorMsg = error.message || 'Unknown error';
        console.error(`[Auto-Delete Job] Error deleting doctor ${(doctor._id as any).toString()}:`, errorMsg);
        deletionResults.errors.push({
          doctorId: (doctor._id as any).toString(),
          email: (doctor.user as any)?.email || 'unknown',
          error: errorMsg
        });
      }
    }

    console.log(`[Auto-Delete Job] Completed. Deleted: ${deletionResults.deleted}, Errors: ${deletionResults.errors.length}`);
    return deletionResults;
    
  } catch (error: any) {
    console.error('[Auto-Delete Job] Fatal error during auto-deletion process:', error);
    throw error;
  }
}

/**
 * Send warning notifications to doctors who are approaching the deadline
 * Should be run daily, ideally 24 hours before deletion
 */
export async function sendDeletionWarnings() {
  try {
    console.log('[Warning Job] Checking for doctors approaching deletion deadline...');
    
    // Verification deadline from Admin -> Settings
    const { doctorVerificationDays: verificationDays } = await getSettings();
    
    // Warning threshold: 1 day before deletion
    const warningDate = new Date();
    warningDate.setDate(warningDate.getDate() - (verificationDays - 1));
    
    // Range for checking (warn doctors created 23-25 hours before deadline)
    const warningRangeStart = new Date();
    warningRangeStart.setDate(warningRangeStart.getDate() - verificationDays + 1);
    warningRangeStart.setHours(warningRangeStart.getHours() + 1); // +1 hour buffer
    
    const warningRangeEnd = new Date();
    warningRangeEnd.setDate(warningRangeEnd.getDate() - verificationDays + 1);
    warningRangeEnd.setHours(warningRangeEnd.getHours() - 1); // -1 hour buffer
    
    console.log(`[Warning Job] Using verification deadline: ${verificationDays} days`);
    console.log(`[Warning Job] Warning range: ${warningRangeEnd.toISOString()} to ${warningRangeStart.toISOString()}`);
    
    // Find doctors created within warning range who still haven't completed profile
    const doctorsNearingDeletion = await Doctor.find({
      createdAt: { 
        $lt: warningRangeStart,
        $gt: warningRangeEnd 
      },
      $or: [
        { profileCompleted: false },
        { profileCompleted: { $exists: false } },
        { availability: { $size: 0 } },
        { availability: null },
        { availability: { $exists: false } }
      ],
      isApproved: false
    }).populate('user', '_id email name');

    console.log(`[Warning Job] Found ${doctorsNearingDeletion.length} doctors to warn`);
    
    for (const doctor of doctorsNearingDeletion) {
      try {
        const userId = (doctor.user as any)?._id;
        
        if (!userId) continue;

        // Check if warning notification already sent in last 48 hours
        const twoDaysAgo = new Date();
        twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);
        
        const existingWarning = await Notification.findOne({
          specificUsers: userId,
          title: WARNING_TITLE,
          createdAt: { $gt: twoDaysAgo }
        });

        if (existingWarning) {
          console.log(`[Warning Job] Warning already sent to doctor ${userId}`);
          continue;
        }

        const hoursRemaining = Math.ceil(
          ((new Date(doctor.createdAt).getTime() + (verificationDays * 24 * 60 * 60 * 1000)) - Date.now()) 
          / (1000 * 60 * 60)
        );

        await notifyUsers([userId], {
          title: WARNING_TITLE,
          message: `Please complete your doctor profile and set your availability within ${hoursRemaining} hours to submit for admin approval. Incomplete accounts are deleted automatically.`,
          type: 'warning',
        });

        console.log(`[Warning Job] Warning sent to doctor ${(doctor.user as any)?.email}`);
        
      } catch (error: any) {
        console.error(`[Warning Job] Error sending warning to doctor ${doctor._id}:`, error.message);
      }
    }

    console.log('[Warning Job] Completed warning notification job');
    
  } catch (error: any) {
    console.error('[Warning Job] Fatal error during warning job:', error);
    throw error;
  }
}
