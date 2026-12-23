/**
 * Brevo email test.
 *   npm run test:email                 -> sends to BREVO_SENDER_EMAIL (yourself)
 *   npm run test:email -- you@mail.com -> sends to the given address
 */
import { env } from '../config/env.js';
import { isEmailConfigured, sendEmail } from '../lib/brevoMail.js';

async function main() {
  if (!isEmailConfigured()) {
    throw new Error('Set BREVO_API_KEY and BREVO_SENDER_EMAIL in careai_backend/.env');
  }

  const to = process.argv[2] || env.brevo.senderEmail;
  const result = await sendEmail({
    to,
    subject: 'CareAI - Brevo test email',
    text: 'If you received this, CareAI emails are working through Brevo.',
    html: '<p>If you received this, <strong>CareAI emails are working through Brevo</strong>.</p>',
  });

  if (!result.sent) throw new Error(result.error);
  console.log(`✅ Brevo accepted the email (messageId: ${result.messageId})`);
}

main().catch((err) => {
  console.error('❌ Test email failed:', err?.message || err);
  process.exit(1);
});
