import { Router } from 'express';
import { env } from '../config/env.js';
import { HttpError } from '../lib/httpError.js';
import { cleanEmail, cleanText } from '../lib/input.js';
import { allowOnly, visitorIp } from '../lib/rateLimit.js';
import { route } from '../middleware/errors.js';
import { sendContactMessage } from '../services/emails.js';
import { getPublicSettings, getSettings } from '../services/settingsService.js';

/** Public website endpoints: settings the pages need, and the Contact form */
const router = Router();

router.get('/settings', route(async (_req, res) => {
  res.json(await getPublicSettings());
}));

router.post('/contact', route(async (req, res) => {
  const name = cleanText(req.body.name, 100);
  const subject = cleanText(req.body.subject, 200);
  const message = cleanText(req.body.message, 5000);
  if (!name || !subject || !message) throw new HttpError(400, 'Please fill in all fields');
  const email = cleanEmail(req.body.email);
  if (!email) throw new HttpError(400, 'Please enter a valid email address');
  allowOnly(`contact:${visitorIp(req)}`, 5, 60, 'Too many messages. Please try again later.');

  const supportEmail = (await getSettings()).supportEmail || env.brevo.senderEmail;
  const { sent } = await sendContactMessage(supportEmail, { name, email }, subject, message);
  if (!sent) throw new HttpError(502, 'Your message could not be sent right now. Please try again later.');
  res.json({ message: "Thank you for your message! We'll get back to you soon." });
}));

export default router;
