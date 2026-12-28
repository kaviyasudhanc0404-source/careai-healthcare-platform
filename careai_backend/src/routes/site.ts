import { Router } from 'express';
import { env } from '../config/env.js';
import { tooMany } from '../lib/rateLimit.js';
import { sendContactMessage } from '../services/emails.js';
import { getPublicSettings, getSettings } from '../services/settingsService.js';

/** Public website endpoints: settings the pages need, and the Contact form */
const router = Router();

router.get('/settings', async (_req, res) => {
  try {
    res.json(await getPublicSettings());
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
});

router.post('/contact', async (req, res) => {
  try {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim();
    const subject = String(req.body?.subject || '').trim();
    const message = String(req.body?.message || '').trim();

    if (!name || !email || !subject || !message) {
      return res.status(400).json({ message: 'Please fill in all fields' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: 'Please enter a valid email address' });
    }
    if (name.length > 100 || subject.length > 200 || message.length > 5000) {
      return res.status(400).json({ message: 'Your message is too long' });
    }

    if (tooMany(`contact:${req.ip}`, 5, 60)) {
      return res.status(429).json({ message: 'Too many messages. Please try again later.' });
    }

    const supportEmail = (await getSettings()).supportEmail || env.brevo.senderEmail;
    const result = await sendContactMessage(supportEmail, { name, email }, subject, message);
    if (!result.sent) {
      return res.status(502).json({ message: 'Your message could not be sent right now. Please try again later.' });
    }

    res.json({ message: "Thank you for your message! We'll get back to you soon." });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
});

export default router;
