import { env } from '../config/env.js';
import { BRAND } from '../lib/brand.js';
import { sendEmail, EmailResult } from '../lib/brevoMail.js';
import { CODE_MINUTES } from '../lib/codes.js';
import { EmailContent, EmailTone, renderEmail } from '../lib/emailTemplate.js';

/** Every email the platform sends, in one place. None of them throws: a failed email never breaks the action behind it. */

interface Person {
  email?: string;
  name?: string;
}

const deliver = async (to: Person, subject: string, content: EmailContent, replyTo?: { email: string; name?: string }): Promise<EmailResult> =>
  to.email
    ? sendEmail({ to: to.email, toName: to.name, subject, replyTo, ...renderEmail({ name: to.name, ...content }) })
    : { sent: false, error: 'No email address' };

const page = (path: string) => `${env.frontendUrl}${path}`;

// ---------- Visits ----------

export interface VisitEmail {
  doctorName: string;
  patientName: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
}

export const withTitle = (name: string) => (/^dr\.?\s/i.test(name) ? name : `Dr. ${name}`);
/** "Tue, 5 Jan 2027" and "4:30 pm" */
const showDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const showTime = (time: string) =>
  new Date(`2000-01-01T${time}:00Z`).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'UTC' });

const visitDetails = (visit: VisitEmail, ...more: [string, string][]): [string, string][] => [
  ['Doctor', withTitle(visit.doctorName)], ['Patient', visit.patientName], ['Date', showDate(visit.date)], ['Time', showTime(visit.time)], ...more,
];

export const sendVideoVisitBooked = (to: Person, visit: VisitEmail) =>
  deliver(to, `Your video visit is booked for ${showDate(visit.date)}, ${showTime(visit.time)}`, {
    label: 'Video visit', tone: 'success', title: 'Your video visit is booked',
    text: ['Everything is set. We will remind you 10 minutes and 5 minutes before it starts.'],
    details: visitDetails(visit, ['Length', '15 minutes']),
    note: 'You join from your browser, with nothing to install. A quiet room and a steady connection help.',
  });

export const sendVideoVisitReminder = (to: Person, visit: VisitEmail, minutes: number, joinLink: string) =>
  deliver(to, `Your video visit starts in ${minutes} minutes`, {
    label: 'Starting soon', tone: 'warning', title: `Your video visit starts in ${minutes} minutes`,
    text: ['Open the call now, so you can check your camera and microphone first.'],
    details: visitDetails(visit),
    button: { label: 'Join the call', href: joinLink },
    note: 'The call ends by itself after 15 minutes.',
  });

export const sendVideoVisitEnded = (to: Person, visit: VisitEmail, minutes: number, status: 'completed' | 'cancelled') =>
  deliver(to, status === 'completed' ? 'Your video visit is finished' : 'Your video visit was cancelled', {
    label: 'Video visit',
    ...(status === 'completed'
      ? { tone: 'success', title: 'Your video visit is finished', text: ['Thank you for using video visits. The summary is in your account.'] }
      : { tone: 'alert', title: 'Your video visit was cancelled', text: ['The call was cancelled or ended early. You can book another time in your account.'] }),
    details: visitDetails(visit, ...(status === 'completed' ? [['Length', `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`] as [string, string]] : [])),
    button: { label: 'Open your account', href: page('/login') },
  });

/** The other person closed their account, so the visit cannot take place */
export const sendVisitCancelled = (to: Person, visit: Pick<VisitEmail, 'date' | 'time'>, who: 'doctor' | 'patient') =>
  deliver(to, `Your visit on ${showDate(visit.date)} was cancelled`, {
    label: 'Visit cancelled', tone: 'alert', title: 'Your visit was cancelled',
    text: [who === 'doctor'
      ? `The doctor for this visit has left ${BRAND}, so it cannot take place. Please book with another doctor. If you feel worse, do not wait for a visit: call 112 or go to the nearest hospital.`
      : `The patient for this visit closed their ${BRAND} account. The time is free again.`],
    details: [['Date', showDate(visit.date)], ['Time', showTime(visit.time)]],
    button: who === 'doctor' ? { label: 'Find another doctor', href: page('/doctors') } : undefined,
  });

// ---------- Codes and account security ----------

const CODE_NOTE = `Never share this code. Nobody from ${BRAND} will ask you for it.`;
const VALID = `The code works for ${CODE_MINUTES} minutes.`;

export const sendVisitCode = (to: Person, code: string) =>
  deliver(to, `${code} is your visit code`, {
    label: 'Visit code', title: 'Read this code to your doctor', code,
    text: [`It confirms that your visit took place. ${VALID}`],
    note: 'Give this code only to the doctor you are visiting.',
  });

export const sendPasswordCode = (to: Person, code: string) =>
  deliver(to, `${code} is your ${BRAND} password code`, {
    label: 'Security', title: 'Choose a new password', code,
    text: [`Enter this code on the page where you asked for it. ${VALID}`],
    note: `${CODE_NOTE} If you did not ask for a new password, ignore this email: your password stays the same.`,
  });

export const sendDeletionCode = (to: Person, code: string) =>
  deliver(to, `${code} is your code to delete your account`, {
    label: 'Security', tone: 'alert', title: 'Confirm that you want to delete your account', code,
    text: [`Entering this code deletes your ${BRAND} account and everything in it, for good. ${VALID}`],
    note: `${CODE_NOTE} If this was not you, do not use the code, and change your password now.`,
  });

export const sendPasswordChanged = (to: Person) =>
  deliver(to, `Your ${BRAND} password was changed`, {
    label: 'Security', tone: 'success', title: 'Your password was changed',
    text: ['Other devices have been signed out. Use the new password from now on.'],
    button: { label: 'This was not me', href: page('/forgot-password') },
    note: 'If you made this change, there is nothing else to do.',
  });

export const sendEmailCode = (to: Person, code: string) =>
  deliver(to, `${code} is your code to use this email address`, {
    label: 'Security', title: 'Confirm your new email address', code,
    text: [`Enter this code in your ${BRAND} profile. From then on you sign in with this address. ${VALID}`],
    note: `${CODE_NOTE} If you did not ask for this, ignore this email.`,
  });

export const sendEmailChanged = (to: Person, email: string) =>
  deliver(to, `The email address of your ${BRAND} account was changed`, {
    label: 'Security', tone: 'alert', title: 'Your email address was changed',
    text: [`Your account now uses ${email}. We no longer write to this address.`],
    button: { label: 'This was not me', href: page('/contact') },
    note: 'If you made this change, there is nothing else to do.',
  });

export const sendPasswordClosed = (to: Person) =>
  deliver(to, `You signed in to ${BRAND} with Google`, {
    label: 'Security', title: 'Your old password no longer works',
    text: ['Google confirmed that this address is yours. Nobody had confirmed it before, so we closed the password that was made at sign-up and signed out every device that used it.', 'Keep signing in with Google, or choose a new password.'],
    button: { label: 'Choose a new password', href: page('/forgot-password') },
  });

export const sendAccountDeleted = (to: Person) =>
  deliver(to, `Your ${BRAND} account was deleted`, {
    label: 'Your account', title: 'Your account was deleted',
    text: ['Your profile, visits, messages, chats, reports and files have been removed for good. We cannot bring them back.', `Thank you for using ${BRAND}. You are welcome to open a new account at any time.`],
  });

// ---------- Decisions by the admin team ----------

export const sendAccountSuspended = (to: Person, reason?: string) =>
  deliver(to, `Your ${BRAND} account is suspended`, {
    label: 'Your account', tone: 'alert', title: 'Your account is suspended',
    text: ['You cannot sign in until this is resolved. If you think this is a mistake, contact us and we will look at it again.'],
    quote: reason ? { label: 'Reason', text: reason } : undefined,
    button: { label: 'Contact us', href: page('/contact') },
  });

export const sendAccountRemoved = (to: Person, reason: string) =>
  deliver(to, `Your ${BRAND} account was removed`, {
    label: 'Your account', tone: 'alert', title: 'Your account was removed',
    text: ['Our team removed your account and deleted its data. This cannot be undone.'],
    quote: { label: 'Reason', text: reason },
    button: { label: 'Contact us', href: page('/contact') },
  });

export interface Notice {
  title: string;
  message: string;
  type: EmailTone;
}

const NOTICE_LABEL: Record<EmailTone, string> = { info: 'News', success: 'Good news', warning: 'Please read', alert: 'Important' };

/** An in-app notification sent as an email too */
export const sendNoticeEmail = (to: Person, { title, message, type = 'info' }: Notice) =>
  deliver(to, title, {
    label: NOTICE_LABEL[type] ?? NOTICE_LABEL.info, tone: type, title,
    text: message.split(/\n{2,}/),
    button: { label: `Open ${BRAND}`, href: page('/login') },
  });

export async function sendNoticeEmails(recipients: Person[], notice: Notice): Promise<{ success: number; failed: number }> {
  let success = 0;
  for (const recipient of recipients) {
    if ((await sendNoticeEmail(recipient, notice)).sent) success++;
    // Small gap between emails to stay within Brevo's rate limits
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return { success, failed: recipients.length - success };
}

// ---------- Team ----------

/** The contact form, sent to the support address; replying answers the visitor */
export const sendContactMessage = (supportEmail: string, from: { name: string; email: string }, subject: string, message: string) =>
  deliver({ email: supportEmail }, `Contact form: ${subject}`, {
    label: 'Contact form', title: subject, text: ['Reply to this email to answer.'],
    details: [['Name', from.name], ['Email', from.email]],
    quote: { label: 'Message', text: message },
  }, from);

export const sendTestEmail = (to: Person) =>
  deliver(to, `${BRAND} email test`, { label: 'Test', tone: 'success', title: 'Email works', text: [`This message was sent by ${BRAND} through Brevo.`] });
