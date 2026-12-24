import { Router } from 'express';
import mongoose from 'mongoose';
import { Appointment, DOCTOR_WITH_USER, appointmentStart } from '../models/Appointment.js';
import { Doctor } from '../models/Doctor.js';
import { requireAdmin } from '../middleware/auth.js';
import { ACTIVE_STATUSES, BookingError, assertNoConflict, cancelVideoSession } from '../services/bookingService.js';

const router = Router();
router.use(requireAdmin);

const STATUSES = ['pending', 'confirmed', 'completed', 'cancelled', 'declined'];

// Admin: Get all appointments
router.get('/', async (_req, res) => {
  try {
    const appointments = await Appointment.find()
      .populate('patient', 'name email avatar')
      .populate(DOCTOR_WITH_USER)
      .sort({ createdAt: -1 });
    res.json({ appointments });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin: Update appointment status
router.put('/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    if (!STATUSES.includes(status)) return res.status(400).json({ message: 'Invalid status' });
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Appointment not found' });

    const current = await Appointment.findById(req.params.id);
    if (!current) return res.status(404).json({ message: 'Appointment not found' });

    const wasActive = (ACTIVE_STATUSES as readonly string[]).includes(current.status);
    const willBeActive = (ACTIVE_STATUSES as readonly string[]).includes(status);
    if (willBeActive && !wasActive) {
      // Re-opening an appointment must not double-book the doctor or the patient
      if (appointmentStart(current.preferredDate, current.preferredTime) <= new Date()) {
        return res.status(400).json({ message: 'This appointment time has passed, so it cannot be re-opened' });
      }
      const doctor = await Doctor.findById(current.doctor);
      if (!doctor) return res.status(404).json({ message: 'Doctor not found' });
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
      .populate('patient', 'name email')
      .populate(DOCTOR_WITH_USER);
    res.json({ appointment, message: 'Appointment status updated' });
  } catch (e) {
    if (e instanceof BookingError) return res.status(e.status).json({ message: e.message, code: e.code });
    console.error('Error updating appointment status:', e);
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin: Delete appointment
router.delete('/:id', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Appointment not found' });
    const appointment = await Appointment.findByIdAndDelete(req.params.id);
    if (!appointment) return res.status(404).json({ message: 'Appointment not found' });
    if (appointment.consultationType === 'video') await cancelVideoSession(appointment._id, 'Appointment deleted by an admin');
    res.json({ message: 'Appointment deleted successfully' });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
});

export default router;
