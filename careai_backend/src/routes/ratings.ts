import { Router } from 'express';
import { isValidObjectId } from 'mongoose';
import { HttpError } from '../lib/httpError.js';
import { cleanText, pageOf, wholeNumber } from '../lib/input.js';
import { requireAdmin, requireAuth, requireRole } from '../middleware/auth.js';
import { route } from '../middleware/errors.js';
import { checkIds } from '../middleware/safeInput.js';
import { Appointment, DOCTOR_WITH_USER } from '../models/Appointment.js';
import { Doctor } from '../models/Doctor.js';
import { Rating } from '../models/Rating.js';
import { notifyNewRating } from '../services/notificationService.js';
import { updateDoctorRating } from '../services/ratingService.js';
import { getSettings } from '../services/settingsService.js';

const router = Router();
checkIds(router, 'id', 'appointmentId');

/** The patient's own finished visit, when it has no rating yet; otherwise it is refused with the reason */
async function ratableVisit(appointmentId: unknown, patientId: string) {
  const visit = typeof appointmentId === 'string' && isValidObjectId(appointmentId) ? await Appointment.findOne({ _id: appointmentId, patient: patientId }) : null;
  if (!visit) throw new HttpError(404, 'Appointment not found');
  if (visit.status !== 'completed') throw new HttpError(400, 'Can only rate completed appointments');
  if (await Rating.exists({ appointment: visit._id })) throw new HttpError(400, 'You have already rated this appointment');
  return visit;
}

// Submit a rating (patient only)
router.post('/', requireAuth, requireRole('patient'), route(async (req, res) => {
  if (!(await getSettings()).enableAppointmentRating) throw new HttpError(403, 'Ratings are currently turned off');
  const { _id: appointment, doctor: doctorId } = await ratableVisit(req.body.appointmentId, req.auth!.userId);
  const rating = await Rating.create({
    patient: req.account!._id,
    doctor: doctorId, // always the doctor of the visit
    appointment,
    rating: wholeNumber(req.body.rating, 1, 5, 'Rating must be between 1 and 5'),
    review: cleanText(req.body.review, 500),
  });
  await updateDoctorRating(String(doctorId));

  const doctor = await Doctor.findById(doctorId).populate<{ user: { name: string } | null }>('user', 'name');
  void notifyNewRating(req.account!.name, doctor?.user?.name || 'Unknown Doctor', rating.rating, rating.id);
  res.json({ message: 'Rating submitted successfully', rating });
}));

// Check if user can rate an appointment
router.get('/can-rate/:appointmentId', requireAuth, route(async (req, res) => {
  try {
    await ratableVisit(req.params.appointmentId, req.auth!.userId);
    res.json({ canRate: true });
  } catch (error) {
    if (!(error instanceof HttpError)) throw error;
    res.json({ canRate: false, reason: error.message });
  }
}));

// Get all ratings (admin only)
router.get('/admin/all', requireAdmin, route(async (req, res) => {
  const { page, limit, skip } = pageOf(req.query);
  const [ratings, total] = await Promise.all([
    Rating.find()
      .populate('patient', 'name email avatar')
      .populate(DOCTOR_WITH_USER)
      .populate('appointment', 'preferredDate preferredTime status')
      .sort({ createdAt: -1 }).skip(skip).limit(limit),
    Rating.countDocuments(),
  ]);
  res.json({ ratings, total, page, pages: Math.ceil(total / limit) });
}));

// Delete a rating (admin only)
router.delete('/:id', requireAdmin, route(async (req, res) => {
  const rating = await Rating.findByIdAndDelete(req.params.id);
  if (!rating) throw new HttpError(404, 'Rating not found');
  await updateDoctorRating(String(rating.doctor));
  res.json({ message: 'Rating deleted successfully' });
}));

export default router;
