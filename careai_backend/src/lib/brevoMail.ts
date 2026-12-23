import { env } from '../config/env.js';

/**
 * Brevo (transactional email API) - the only email sender used by CareAI.
 * Docs: https://developers.brevo.com/reference/sendtransacemail
 */
const BREVO_SEND_URL = 'https://api.brevo.com/v3/smtp/email';
const REQUEST_TIMEOUT_MS = 10_000;

export interface EmailMessage {
  to: string;
  toName?: string;
  subject: string;
  html: string;
  text?: string;
  /** Display name shown as the sender, e.g. "CareAI Notifications" */
  fromName?: string;
  /** Where replies go (e.g. the visitor who used the contact form) */
  replyTo?: { email: string; name?: string };
}

export interface EmailResult {
  sent: boolean;
  messageId?: string;
  error?: string;
}

export function isEmailConfigured(): boolean {
  return Boolean(env.brevo.apiKey && env.brevo.senderEmail);
}

/** Send one email through Brevo. Never throws: check `result.sent`. */
export async function sendEmail(message: EmailMessage): Promise<EmailResult> {
  if (!isEmailConfigured()) {
    const error = 'Email not configured: set BREVO_API_KEY and BREVO_SENDER_EMAIL in .env';
    console.warn(`⚠️  ${error}`);
    return { sent: false, error };
  }

  try {
    const response = await fetch(BREVO_SEND_URL, {
      method: 'POST',
      headers: {
        'api-key': env.brevo.apiKey,
        'content-type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify({
        sender: { email: env.brevo.senderEmail, name: message.fromName || env.brevo.senderName },
        to: [{ email: message.to, ...(message.toName ? { name: message.toName } : {}) }],
        subject: message.subject,
        htmlContent: message.html,
        ...(message.text ? { textContent: message.text } : {}),
        ...(message.replyTo ? { replyTo: message.replyTo } : {}),
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    const body: any = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = `Brevo ${response.status}: ${body?.message || response.statusText}`;
      console.error(`❌ Email to ${message.to} failed - ${error}`);
      return { sent: false, error };
    }

    console.log(`📧 Email sent to ${message.to} (${message.subject})`);
    return { sent: true, messageId: body?.messageId };
  } catch (err: any) {
    const error = err?.name === 'TimeoutError' ? 'Brevo request timed out' : err?.message || String(err);
    console.error(`❌ Email to ${message.to} failed - ${error}`);
    return { sent: false, error };
  }
}
