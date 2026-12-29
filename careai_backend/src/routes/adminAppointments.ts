import { Router } from 'express';
import { Appointment, DOCTOR_WITH_USER, appointmentStart } from '../models/Appointment.js';
import { Doctor } from '../models/Doctor.js';
import { HttpError } from '../lib/httpError.js';
import { requireAdmin } from '../middleware/auth.js';
import { route } from '../middleware/errors.js';
import { checkIds } from '../middleware/safeInput.js';
import { ACTIVE_STATUSES, assertNoConflict, cancelVideoSession } from '../services/bookingService.js';

const router = Router();
router.use(requireAdmin);
checkIds(router, 'id');

/** What the patient told the doctor stays between the two of them */
const NO_HEALTH_DATA = '-symptoms -notes -chatMessages';

const STATUSES = ['pending', 'confirmed', 'completed', 'cancelled', 'declined'];

// Admin: Get all appointments
router.get('/', route(async (_req, res) => {
  const appointments = await Appointment.find()
    .select(NO_HEALTH_DATA)
    .populate('patient', 'name email avatar')
    .populate(DOCTOR_WITH_USER)
    .sort({ createdAt: -1 });
  res.json({ appointments });
}));

// Admin: Update appointment status
router.put('/:id/status', route(async (req, res) => {
  const { status } = req.body;
  if (!STATUSES.includes(status)) throw new HttpError(400, 'Invalid status');

  const current = await Appointment.findById(req.params.id);
  if (!current) throw new HttpError(404, 'Appointment not found');

  const wasActive = (ACTIVE_STATUSES as readonly string[]).includes(current.status);
  const willBeActive = (ACTIVE_STATUSES as readonly string[]).includes(status);
  if (willBeActive && !wasActive) {
    // Re-opening an appointment must not double-book the doctor or the patient
    if (appointmentStart(current.preferredDate, current.preferredTime) <= new Date()) {
      throw new HttpError(400, 'This appointment time has passed, so it cannot be re-opened');
    }
    const doctor = await Doctor.findById(current.doctor);
    if (!doctor) throw new HttpError(404, 'Doctor not found');
    await assertNoConflict({
      doctor,
      patientId: String(current.patient),
      date: current.preferredDate,
      time: current.preferredTime,
      type: current.consultationType,
      isNewBooking: false,
      excludeId: current._id,
    });
  }

  current.status = status;
  await current.save();
  if (wasActive && !willBeActive && current.consultationType === 'video') {
    await cancelVideoSession(current._id, `Status changed to ${status} by an admin`);
  }

  const appointment = await Appointment.findById(current._id)
    .select(NO_HEALTH_DATA)
    .populate('patient', 'name email')
    .populate(DOCTOR_WITH_USER);
  res.json({ appointment, message: 'Appointment status updated' });
}));

// Admin: Delete appointment
router.delete('/:id', route(async (req, res) => {
  const appointment = await Appointment.findByIdAndDelete(req.params.id);
  if (!appointment) throw new HttpError(404, 'Appointment not found');
  if (appointment.consultationType === 'video') await cancelVideoSession(appointment._id, 'Appointment deleted by an admin');
  res.json({ message: 'Appointment deleted successfully' });
}));

export default router;
