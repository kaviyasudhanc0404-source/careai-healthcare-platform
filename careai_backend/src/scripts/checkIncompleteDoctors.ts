import { connectToDatabase } from '../lib/db.js';
import { Doctor } from '../models/Doctor.js';
import { SystemSettings } from '../models/SystemSettings.js';
import { env } from '../config/env.js';

/**
 * Test script to check incomplete doctor accounts and their status
 * This helps verify which accounts will be deleted by the auto-deletion job
 */
async function main() {
  try {
    console.log('='.repeat(70));
    console.log('INCOMPLETE DOCTOR ACCOUNTS STATUS CHECK');
    console.log('='.repeat(70));
    
    // Connect to database
    await connectToDatabase(env.mongoUri);
    console.log('✓ Connected to MongoDB\n');
    
    // Get system settings
    const settings = await SystemSettings.findOne();
    const verificationDays = settings?.doctorVerificationDays || 7;
    
    console.log(`System Configuration:`);
    console.log(`  Verification Deadline: ${verificationDays} days`);
    console.log(`  Auto-deletion enabled: Yes\n`);
    
    const deadlineDate = new Date();
    deadlineDate.setDate(deadlineDate.getDate() - verificationDays);
    
    // Find ALL incomplete doctors
    const allIncompleteDoctors = await Doctor.find({
      $or: [
        { profileCompleted: false },
        { profileCompleted: { $exists: false } },
        { availability: { $size: 0 } },
        { availability: null },
        { availability: { $exists: false } }
      ],
      isApproved: false
    }).populate('user', '_id email name createdAt').sort({ createdAt: 1 });
    
    // Find doctors that will be deleted
    const doctorsToDelete = allIncompleteDoctors.filter(doc => 
      new Date((doc as any).createdAt) < deadlineDate
    );
    
    // Find doctors that will receive warnings (1 day before deadline)
    const warningDate = new Date();
    warningDate.setDate(warningDate.getDate() - (verificationDays - 1));
    const doctorsToWarn = allIncompleteDoctors.filter(doc => {
      const createdDate = new Date((doc as any).createdAt);
      return createdDate < warningDate && createdDate >= deadlineDate;
    });
    
    // Find safe doctors (still within grace period)
    const safeDoctors = allIncompleteDoctors.filter(doc => 
      new Date((doc as any).createdAt) >= warningDate
    );
    
    console.log('='.repeat(70));
    console.log(`SUMMARY (Total incomplete: ${allIncompleteDoctors.length})`);
    console.log('='.repeat(70));
    console.log(`🔴 TO BE DELETED (older than ${verificationDays} days): ${doctorsToDelete.length}`);
    console.log(`🟡 WARNING ZONE (${verificationDays-1} to ${verificationDays} days old): ${doctorsToWarn.length}`);
    console.log(`🟢 SAFE (less than ${verificationDays-1} days old): ${safeDoctors.length}\n`);
    
    if (doctorsToDelete.length > 0) {
      console.log('─'.repeat(70));
      console.log('🔴 DOCTORS TO BE DELETED:');
      console.log('─'.repeat(70));
      doctorsToDelete.forEach((doc, i) => {
        const user = doc.user as any;
        const ageInDays = Math.ceil((Date.now() - new Date((doc as any).createdAt).getTime()) / (1000 * 60 * 60 * 24));
        console.log(`\n${i + 1}. ${user?.name || 'Unknown'} (${user?.email || 'No email'})`);
        console.log(`   Account Age: ${ageInDays} days`);
        console.log(`   Created: ${new Date((doc as any).createdAt).toLocaleString()}`);
        console.log(`   Profile Completed: ${doc.profileCompleted || false}`);
        console.log(`   Availability Set: ${doc.availability?.length || 0} days`);
        console.log(`   Admin Approved: ${doc.isApproved}`);
        console.log(`   Status: WILL BE DELETED ON NEXT RUN`);
      });
      console.log();
    }
    
    if (doctorsToWarn.length > 0) {
      console.log('─'.repeat(70));
      console.log('🟡 DOCTORS IN WARNING ZONE:');
      console.log('─'.repeat(70));
      doctorsToWarn.forEach((doc, i) => {
        const user = doc.user as any;
        const ageInDays = Math.ceil((Date.now() - new Date((doc as any).createdAt).getTime()) / (1000 * 60 * 60 * 24));
        const hoursRemaining = Math.ceil(
          ((new Date((doc as any).createdAt).getTime() + (verificationDays * 24 * 60 * 60 * 1000)) - Date.now()) 
          / (1000 * 60 * 60)
        );
        console.log(`\n${i + 1}. ${user?.name || 'Unknown'} (${user?.email || 'No email'})`);
        console.log(`   Account Age: ${ageInDays} days`);
        console.log(`   Time Remaining: ~${hoursRemaining} hours`);
        console.log(`   Created: ${new Date((doc as any).createdAt).toLocaleString()}`);
        console.log(`   Profile Completed: ${doc.profileCompleted || false}`);
        console.log(`   Availability Set: ${doc.availability?.length || 0} days`);
        console.log(`   Admin Approved: ${doc.isApproved}`);
        console.log(`   Status: WILL RECEIVE WARNING NOTIFICATION`);
      });
      console.log();
    }
    
    if (safeDoctors.length > 0) {
      console.log('─'.repeat(70));
      console.log('🟢 DOCTORS STILL SAFE:');
      console.log('─'.repeat(70));
      safeDoctors.forEach((doc, i) => {
        const user = doc.user as any;
        const ageInDays = Math.ceil((Date.now() - new Date((doc as any).createdAt).getTime()) / (1000 * 60 * 60 * 24));
        const daysRemaining = verificationDays - ageInDays;
        console.log(`\n${i + 1}. ${user?.name || 'Unknown'} (${user?.email || 'No email'})`);
        console.log(`   Account Age: ${ageInDays} days`);
        console.log(`   Days Remaining: ${daysRemaining} days`);
        console.log(`   Created: ${new Date((doc as any).createdAt).toLocaleString()}`);
        console.log(`   Profile Completed: ${doc.profileCompleted || false}`);
        console.log(`   Availability Set: ${doc.availability?.length || 0} days`);
        console.log(`   Admin Approved: ${doc.isApproved}`);
      });
      console.log();
    }
    
    console.log('='.repeat(70));
    console.log('RECOMMENDATIONS:');
    console.log('='.repeat(70));
    if (doctorsToDelete.length > 0) {
      console.log(`• Run cleanup to delete ${doctorsToDelete.length} expired accounts`);
      console.log(`  Command: npm run cleanup:doctors`);
    }
    if (allIncompleteDoctors.length === 0) {
      console.log('• All doctor accounts are complete or approved! 🎉');
    }
    console.log(`• The automated job runs daily at 2:00 AM`);
    console.log(`• Warning notifications sent daily at 9:00 AM\n`);
    
    process.exit(0);
    
  } catch (error: any) {
    console.error('\n✗ Error:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

main();
