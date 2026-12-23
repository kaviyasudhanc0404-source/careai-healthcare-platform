import { Router } from 'express';
import { env } from '../config/env.js';
import { sendEmail } from '../lib/brevoMail.js';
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

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

// Simple flood protection: at most 5 messages per IP per hour
const CONTACT_LIMIT = 5;
const contactLog = new Map<string, number[]>();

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

    const ip = req.ip || 'unknown';
    const hourAgo = Date.now() - 60 * 60 * 1000;
    const recent = (contactLog.get(ip) || []).filter((t) => t > hourAgo);
    if (recent.length >= CONTACT_LIMIT) {
      return res.status(429).json({ message: 'Too many messages. Please try again later.' });
    }

    const supportEmail = (await getSettings()).supportEmail || env.brevo.senderEmail;
    const result = await sendEmail({
      to: supportEmail,
      subject: `[CareAI Contact] ${subject}`,
      fromName: 'CareAI Contact Form',
      replyTo: { email, name },
      text: `From: ${name} <${email}>\n\n${message}`,
      html: `<p><strong>From:</strong> ${escapeHtml(name)} &lt;${escapeHtml(email)}&gt;</p>
             <p><strong>Subject:</strong> ${escapeHtml(subject)}</p>
             <p style="white-space:pre-wrap">${escapeHtml(message)}</p>`,
    });
    if (!result.sent) {
      return res.status(502).json({ message: 'Your message could not be sent right now. Please try again later.' });
    }

    contactLog.set(ip, [...recent, Date.now()]);
    res.json({ message: "Thank you for your message! We'll get back to you soon." });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
});

export default router;
