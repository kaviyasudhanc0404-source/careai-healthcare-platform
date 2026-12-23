import { connectToDatabase } from '../lib/db.js';
import { autoDeleteIncompleteDoctors, sendDeletionWarnings } from '../jobs/autoDeleteIncompleteDoctors.js';
import { env } from '../config/env.js';

/**
 * Manual script to run doctor account cleanup
 * Usage: npx tsx src/scripts/runDoctorCleanup.ts [--warnings-only]
 */
async function main() {
  try {
    console.log('='.repeat(60));
    console.log('DOCTOR ACCOUNT CLEANUP SCRIPT');
    console.log('='.repeat(60));
    
    // Connect to database
    await connectToDatabase(env.mongoUri);
    console.log('✓ Connected to MongoDB\n');
    
    const warningsOnly = process.argv.includes('--warnings-only');
    
    if (warningsOnly) {
      console.log('Running deletion warnings only...\n');
      await sendDeletionWarnings();
    } else {
      // Run warning job first
      console.log('Step 1: Sending deletion warnings...\n');
      await sendDeletionWarnings();
      
      console.log('\n' + '-'.repeat(60) + '\n');
      
      // Run deletion job
      console.log('Step 2: Deleting incomplete doctor accounts...\n');
      const result = await autoDeleteIncompleteDoctors();
      
      console.log('\n' + '='.repeat(60));
      console.log('CLEANUP SUMMARY');
      console.log('='.repeat(60));
      console.log(`✓ Accounts deleted: ${result.deleted}`);
      console.log(`✗ Errors encountered: ${result.errors.length}`);
      
      if (result.errors.length > 0) {
        console.log('\nErrors:');
        result.errors.forEach((err, i) => {
          console.log(`${i + 1}. Doctor: ${err.email} (${err.doctorId})`);
          console.log(`   Error: ${err.error}`);
        });
      }
    }
    
    console.log('\n✓ Cleanup script completed successfully');
    process.exit(0);
    
  } catch (error: any) {
    console.error('\n✗ Fatal error:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

main();
