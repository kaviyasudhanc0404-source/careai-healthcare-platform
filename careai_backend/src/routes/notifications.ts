import { Router } from 'express';
import { HttpError } from '../lib/httpError.js';
import { cleanList, cleanText } from '../lib/input.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { route } from '../middleware/errors.js';
import { checkIds } from '../middleware/safeInput.js';
import { Doctor } from '../models/Doctor.js';
import { Notification, type INotification } from '../models/Notification.js';
import { User } from '../models/User.js';
import { sendNoticeEmails } from '../services/emails.js';
import { markRead, removeForUser, visibleTo } from '../services/notificationService.js';

const router = Router();
checkIds(router, 'id');

const TYPES = ['info', 'warning', 'alert', 'success'] as const;

/** Who gets a notification, by the audience the admin chose */
const AUDIENCES: Record<INotification['targetAudience'], (ids: string[]) => Record<string, unknown>> = {
  all: () => ({}),
  doctors: () => ({ role: 'doctor' }),
  patients: () => ({ role: 'patient' }),
  individual: (ids) => ({ _id: { $in: ids } }),
};

// Admin: Send notification
router.post('/send', requireAdmin, route(async (req, res) => {
  const { body } = req;
  const title = cleanText(body.title, 200);
  const message = cleanText(body.message, 5000);
  if (!title || !message) throw new HttpError(400, 'Title and message are required');
  const targetAudience = (Object.keys(AUDIENCES) as INotification['targetAudience'][]).find((name) => name === body.targetAudience);
  if (!targetAudience) throw new HttpError(400, 'Please choose who should get this');
  const type = TYPES.find((name) => name === body.type) ?? 'info';

  const people = await User.find(AUDIENCES[targetAudience](cleanList(body.specificUserIds, 1000, 24))).select('email name');
  if (!people.length) throw new HttpError(400, 'There is nobody to send this to');

  const notification = await Notification.create({
    title,
    message,
    type,
    targetAudience,
    specificUsers: targetAudience === 'individual' ? people.map(({ _id }) => _id) : undefined,
    recipients: people.length,
    createdBy: req.auth!.userId,
  });

  if (body.sendEmail === true) {
    notification.emailStatus = await sendNoticeEmails(people, { title, message, type });
    notification.emailSent = true;
    await notification.save();
  }
  res.json({ message: 'Notification sent successfully', notification, emailSent: notification.emailSent, emailStatus: notification.emailStatus });
}));

// ---------- The logged-in user's own notifications (role + join date decide what they can see) ----------

// List (newest first) with the user's read state
router.get('/user', requireAuth, route(async (req, res) => {
  const user = req.account!;
  const notifications = await Notification.find(visibleTo(user))
    .select('-deletedBy -specificUsers -emailStatus')
    .sort({ sentDate: -1 })
    .limit(50)
    .lean();
  res.json({
    notifications: notifications.map(({ readBy, ...notification }) => ({ ...notification, isRead: readBy.some((id) => String(id) === user.id) })),
  });
}));

router.get('/unread-count', requireAuth, route(async (req, res) => {
  const user = req.account!;
  res.json({ unreadCount: await Notification.countDocuments({ ...visibleTo(user), readBy: { $ne: user._id } }) });
}));

router.put('/user/read-all', requireAuth, route(async (req, res) => {
  res.json({ message: 'All notifications marked as read', updated: await markRead(req.account!) });
}));

router.put('/user/:id/read', requireAuth, route(async (req, res) => {
  await markRead(req.account!, req.params.id);
  res.json({ message: 'Notification marked as read' });
}));

// Delete one notification for good (see removeForUser for admin broadcasts)
router.delete('/user/:id', requireAuth, route(async (req, res) => {
  if (!(await removeForUser(req.account!, req.params.id))) throw new HttpError(404, 'Notification not found');
  res.json({ message: 'Notification deleted' });
}));

// Delete all of the user's notifications for good
router.delete('/user', requireAuth, route(async (req, res) => {
  res.json({ message: 'All notifications deleted', removed: await removeForUser(req.account!) });
}));

// ---------- Admin ----------

// Admin: Get all sent notifications
router.get('/all', requireAdmin, route(async (_req, res) => {
  res.json({ notifications: await Notification.find().populate('createdBy', 'name email').sort({ sentDate: -1 }) });
}));

// Admin: Get all patients for notification targeting
router.get('/users/patients', requireAdmin, route(async (_req, res) => {
  res.json({ patients: await User.find({ role: 'patient' }).select('name email username').sort({ name: 1 }) });
}));

// Admin: Get all doctors for notification targeting
router.get('/users/doctors', requireAdmin, route(async (_req, res) => {
  const doctors = await Doctor.find().populate<{ user: { _id: unknown; name: string; email: string; username: string } | null }>('user', 'name email username');
  res.json({
    doctors: doctors.flatMap(({ user, specialization }) => (user ? [{ _id: user._id, name: user.name, email: user.email, username: user.username, specialization }] : []))
      .sort((a, b) => a.name.localeCompare(b.name)),
  });
}));

// Admin: Delete notification. Registered last: '/:id' would otherwise swallow paths like '/user'
router.delete('/:id', requireAdmin, route(async (req, res) => {
  if (!(await Notification.findByIdAndDelete(req.params.id))) throw new HttpError(404, 'Notification not found');
  res.json({ message: 'Notification deleted successfully' });
}));

export default router;
