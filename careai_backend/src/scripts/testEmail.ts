/**
 * Brevo email test.
 *   npm run test:email                 -> sends to BREVO_SENDER_EMAIL (yourself)
 *   npm run test:email -- you@mail.com -> sends to the given address
 */
import { env } from '../config/env.js';
import { isEmailConfigured } from '../lib/brevoMail.js';
import { sendTestEmail } from '../services/emails.js';

async function main() {
  if (!isEmailConfigured()) {
    throw new Error('Set BREVO_API_KEY and BREVO_SENDER_EMAIL in .env');
  }

  const to = process.argv[2] || env.brevo.senderEmail;
  const result = await sendTestEmail({ email: to });

  if (!result.sent) throw new Error(result.error);
  console.log(`✅ Brevo accepted the email (messageId: ${result.messageId})`);
}

main().catch((err) => {
  console.error('❌ Test email failed:', err?.message || err);
  process.exit(1);
});
