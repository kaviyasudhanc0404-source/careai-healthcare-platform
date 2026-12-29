# Incomplete doctor accounts

Doctors who register but never finish their profile are warned, and can be deleted after a deadline.

## Which accounts

An account counts as incomplete when it is **not approved** and the **profile or the working hours are missing**. Approved doctors
and doctors who are waiting for approval with everything filled in are never touched.

The deadline is **Admin -> Settings -> Days to complete a profile** (7 days by default), counted from the registration.

## What runs when

| Step | When | How |
|---|---|---|
| Warning in the app | Daily at 9:00 AM, once per doctor, during the last day before the deadline | Scheduled in `services/scheduler.ts` |
| Deletion | Only when you start it | `npm run cleanup:doctors` |

Deletion is not scheduled because it cannot be undone. It uses the same `deleteAccount` function as every other account removal.

## Commands

Run them in `nalvia_backend/`. They use the database in `.env`.

| Command | Purpose |
|---|---|
| `npm run check:incomplete` | List the incomplete accounts and the hours each one has left. Changes nothing. |
| `npm run cleanup:warnings` | Send the warnings now |
| `npm run cleanup:doctors` | Delete the accounts past the deadline |

## Code

| File in `nalvia_backend/src/` | Purpose |
|---|---|
| `jobs/autoDeleteIncompleteDoctors.ts` | The rule, the deadline, the warning and the deletion |
| `services/scheduler.ts` | Daily start of the warning |
| `scripts/checkIncompleteDoctors.ts`, `scripts/runDoctorCleanup.ts` | The commands above |
