# Doctor Auto-Deletion System

## Overview
This system automatically deletes newly registered doctor accounts that fail to complete their profile, set availability, and get admin approval within the configured deadline.

## How It Works

### 1. **Automated Daily Jobs**
Two scheduled jobs run automatically:
- **Deletion Job**: Runs daily at 2:00 AM
- **Warning Job**: Runs daily at 9:00 AM

### 2. **Deletion Criteria**
A doctor account will be **permanently deleted** if ALL of the following conditions are met:
- ✗ Profile is not completed (`profileCompleted: false`)
- ✗ No availability schedule set (empty or missing availability array)
- ✗ Not approved by admin (`isApproved: false`)
- ✗ Account age exceeds the configured deadline (default: 7 days)

### 3. **Configurable Deadline**
The deletion deadline is controlled by the `doctorVerificationDays` setting in SystemSettings:
- **Default**: 7 days
- **Configurable**: Admin can change this in Admin Settings page
- The system respects this setting dynamically

### 4. **Warning System**
Doctors receive a warning notification 24 hours before deletion:
- Notification appears in their dashboard
- Shows exact hours remaining
- Reminds them to complete profile, set availability, and wait for approval

## What Gets Deleted

When a doctor account is deleted, the system removes:
1. ✓ Doctor profile record
2. ✓ Associated user account
3. ✓ All notifications related to the doctor
4. ✓ Any appointments (though incomplete profiles shouldn't have any)
5. ✓ All traces from the database

**Result**: The account is permanently removed and won't show up anywhere (not even in admin panel).

## Scheduler Configuration

The scheduler is initialized in `backend/src/index.ts`:
```typescript
import { initializeScheduler } from './services/scheduler.js';

// After database connection
initializeScheduler();
```

## Manual Management

### Check Incomplete Doctors
View all incomplete doctor accounts and their status:
```bash
npm run check:incomplete
```

This shows:
- 🔴 Doctors to be deleted (past deadline)
- 🟡 Doctors in warning zone (1 day before deadline)
- 🟢 Safe doctors (within grace period)

### Manual Cleanup
Run cleanup immediately without waiting for scheduled time:
```bash
npm run cleanup:doctors
```

### Send Warnings Only
Send warning notifications without deleting:
```bash
npm run cleanup:warnings
```

## Files Structure

```
backend/src/
├── jobs/
│   └── autoDeleteIncompleteDoctors.ts    # Main deletion & warning logic
├── services/
│   └── scheduler.ts                      # Cron job configuration
├── scripts/
│   ├── runDoctorCleanup.ts              # Manual cleanup script
│   └── checkIncompleteDoctors.ts        # Status checking script
└── models/
    ├── Doctor.ts                         # Doctor schema
    └── SystemSettings.ts                 # System configuration
```

## Scheduled Times

| Job | Time | Purpose |
|-----|------|---------|
| Warning Job | 9:00 AM daily | Send warning notifications to doctors approaching deadline |
| Deletion Job | 2:00 AM daily | Delete doctor accounts that exceeded deadline |

## Logs

The system provides detailed console logs:
- Account deletion confirmations
- Warning notification sent confirmations
- Error tracking with email/ID details
- Summary statistics (deleted count, error count)

Example log output:
```
[Auto-Delete Job] Starting incomplete doctor account cleanup...
[Auto-Delete Job] Using verification deadline: 7 days
[Auto-Delete Job] Found 2 incomplete doctor accounts to delete
[Auto-Delete Job] Deleting incomplete doctor account: Dr. John (john@example.com)
[Auto-Delete Job] - Profile completed: false
[Auto-Delete Job] - Availability set: 0 days
[Auto-Delete Job] - Admin approved: false
[Auto-Delete Job] - Account age: 8 days
[Auto-Delete Job] - Deleted 0 appointments
[Auto-Delete Job] - Deleted 3 notifications
[Auto-Delete Job] Successfully deleted account for john@example.com
[Auto-Delete Job] Completed. Deleted: 2, Errors: 0
```

## Development Mode

In development, the system runs an initial cleanup check 5 seconds after server start. This is disabled in production.

## Admin Settings

Admins can configure the deadline in the Admin Dashboard:
1. Go to Admin Dashboard → Settings
2. Navigate to "Users & Registration" tab
3. Adjust "Doctor Verification Days" field
4. Save changes

The new deadline takes effect immediately on the next scheduled run.

## Safety Features

1. **Only Incomplete Profiles**: Only deletes doctors who haven't met completion criteria
2. **Approved Doctors Safe**: If admin approves a doctor, they won't be deleted (even without complete profile)
3. **Grace Period**: Configurable grace period before deletion
4. **Warning System**: 24-hour advance warning before deletion
5. **Detailed Logging**: All deletions are logged with timestamps and reasons
6. **Error Handling**: Individual failures don't stop the entire cleanup process
7. **Referential Integrity**: Related records are properly cleaned up

## Testing

To test the system:

1. **Check Current Status**:
   ```bash
   npm run check:incomplete
   ```

2. **Create Test Doctor** (incomplete profile, no availability, not approved)

3. **Manually Backdate** the doctor's `createdAt` field to 8 days ago:
   ```javascript
   // In MongoDB or script
   await Doctor.updateOne(
     { _id: doctorId },
     { createdAt: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000) }
   );
   ```

4. **Run Manual Cleanup**:
   ```bash
   npm run cleanup:doctors
   ```

5. **Verify Deletion**: Check that the doctor no longer exists in database or admin panel

## Troubleshooting

### Doctors not being deleted?
- Check system settings: `doctorVerificationDays` value
- Verify scheduler is initialized in `index.ts`
- Check console logs for error messages
- Run manual status check: `npm run check:incomplete`

### Warnings not being sent?
- Check that notifications are enabled in system settings
- Verify doctor's user account has valid email
- Check notification table in database
- Run manual warning job: `npm run cleanup:warnings`

### Need to change deletion time?
Edit `backend/src/services/scheduler.ts`:
```typescript
// Change '0 2 * * *' to your preferred time
// Format: minute hour day-of-month month day-of-week
cron.schedule('0 2 * * *', async () => {
  // deletion job
});
```

## Security Notes

- Only incomplete and unapproved doctors are affected
- Active doctors with patients are never deleted
- Admin-approved doctors are always safe
- Deletion is permanent and cannot be undone
- All related data is cleaned up to prevent orphaned records

## Production Checklist

Before deploying to production:
- [ ] Configure appropriate `doctorVerificationDays` in system settings
- [ ] Test deletion job with backdated test accounts
- [ ] Verify scheduler initializes on server start
- [ ] Check cron schedule times match your timezone
- [ ] Review log output format and storage
- [ ] Set up monitoring/alerts for deletion job failures
- [ ] Document deletion policy in Terms of Service
- [ ] Inform doctors about auto-deletion during registration

## Support

If doctors complain about deleted accounts:
1. Check deletion logs in console output
2. Run status check to see if account exists: `npm run check:incomplete`
3. Verify they completed all requirements:
   - Full profile information
   - Availability schedule set
   - Admin approval received
4. If deletion was in error, they must re-register
