# Email

Every email is sent from **Nalvia** through [Brevo](https://www.brevo.com) (free plan: 300 emails a day).

## Set up

1. In Brevo, open **Senders & Domains** and verify the address the emails come from. For production, verify
   your own domain too, so the emails do not land in spam.
2. Open **SMTP & API -> API Keys** and create a key.
3. Put both in `careai_backend/.env`:

   ```env
   BREVO_API_KEY=...
   BREVO_SENDER_EMAIL=the address you verified
   BREVO_SENDER_NAME=Nalvia
   FRONTEND_URL=https://your-website   # used by the buttons in the emails
   ```
4. Restart the backend and run `npm run test:email -- you@example.com`.

## Where things are

| File in `careai_backend/src` | What it does |
|---|---|
| `lib/brevoMail.ts` | The only place that talks to Brevo |
| `lib/emailTemplate.ts` | The one design all emails share (HTML and plain text) |
| `services/emails.ts` | The text of every email |

To add an email, add a function to `services/emails.ts`. The design comes with it.

## Emails

| Email | Sent when |
|---|---|
| Video visit booked | The doctor accepts a video visit |
| Visit starts soon | 10 and 5 minutes before a video visit |
| Visit finished or cancelled | A video visit ends |
| Visit cancelled | The other person closed their account |
| Visit code | The doctor finishes a visit |
| Password code | Someone uses "Forgot password?" |
| Password changed | After any password change |
| Email code | Someone changes their email address (goes to the new address) |
| Email changed | After that change (goes to the old address) |
| Password closed | Google confirms an address whose account had an unconfirmed password |
| Deletion code, account deleted | Someone deletes their account |
| Account suspended or removed | An admin decides it |
| Notice | An admin sends a notification by email, or decides on a doctor profile |
| Contact form | A visitor writes to the support address |

## Codes

Codes have 6 digits, work for 10 minutes and allow 5 tries. Only a keyed hash is stored
(`lib/codes.ts`). A new code replaces the old one, and it can be asked for once every 45 seconds, 5 times an hour.

## When an email does not arrive

- Look in the spam folder.
- The backend log shows every email as sent or failed, with the reason from Brevo.
- Brevo -> **Transactional -> Logs** shows what happened after that.
