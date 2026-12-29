import { Router, type Request } from 'express';
import { HttpError } from '../lib/httpError.js';
import { cleanText } from '../lib/input.js';
import { allowOnly } from '../lib/rateLimit.js';
import { requireAuth } from '../middleware/auth.js';
import { route } from '../middleware/errors.js';
import { checkIds } from '../middleware/safeInput.js';
import { Appointment } from '../models/Appointment.js';
import { Doctor } from '../models/Doctor.js';
import Message from '../models/Message.js';

/** Messages between the patient and the doctor of one appointment. Nobody else can read or write them. */
const router = Router();
router.use(requireAuth);
checkIds(router, 'appointmentId');

/** Appointments of the signed-in person, as the patient or as the doctor */
async function ownVisits({ auth }: Request) {
  if (auth!.role !== 'doctor') return { patient: auth!.userId };
  return { doctor: (await Doctor.findOne({ user: auth!.userId }).select('_id'))?._id ?? null };
}

async function requireOwnVisit(req: Request) {
  const visit = await Appointment.findOne({ _id: req.params.appointmentId, ...(await ownVisits(req)) }).select('status');
  if (!visit) throw new HttpError(404, 'Appointment not found');
  return visit;
}

const unread = (req: Request) => ({ sender: { $ne: req.account!._id }, read: false });

router.get('/appointment/:appointmentId', route(async (req, res) => {
  const visit = await requireOwnVisit(req);
  res.json({ messages: await Message.find({ appointment: visit._id }).populate('sender', 'name avatar').sort({ createdAt: 1 }) });
}));

router.post('/appointment/:appointmentId', route(async (req, res) => {
  const content = cleanText(req.body.content, 2000);
  if (!content) throw new HttpError(400, 'Message content is required');
  const { _id: appointment, status } = await requireOwnVisit(req);
  if (status !== 'confirmed') throw new HttpError(400, 'You can write messages while the visit is confirmed');
  allowOnly(`message:${req.auth!.userId}`, 30, 1, 'That was fast. Please wait a minute before the next message.');
  const message = await Message.create({ appointment, sender: req.account!._id, content, senderRole: req.auth!.role === 'doctor' ? 'doctor' : 'patient' });
  res.status(201).json({ message: await message.populate('sender', 'name avatar') });
}));

router.put('/appointment/:appointmentId/read', route(async (req, res) => {
  const visit = await requireOwnVisit(req);
  await Message.updateMany({ appointment: visit._id, ...unread(req) }, { read: true });
  res.json({ message: 'Messages marked as read' });
}));

/** How many unread messages each appointment has */
router.get('/unread-per-appointment', route(async (req, res) => {
  const visits = await Appointment.find(await ownVisits(req)).distinct('_id');
  const counts = await Message.aggregate<{ _id: unknown; count: number }>([
    { $match: { appointment: { $in: visits }, ...unread(req) } },
    { $group: { _id: '$appointment', count: { $sum: 1 } } },
  ]);
  res.json({ unreadCounts: Object.fromEntries(counts.map(({ _id, count }) => [String(_id), count])) });
}));

export default router;
