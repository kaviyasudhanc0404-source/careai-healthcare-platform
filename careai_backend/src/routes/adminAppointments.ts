import { Router } from 'express';
import { Appointment, DOCTOR_WITH_USER } from '../models/Appointment.js';
import { requireAdmin } from '../middleware/auth.js';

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

    const appointment = await Appointment.findByIdAndUpdate(req.params.id, { status }, { new: true })
      .populate('patient', 'name email')
      .populate(DOCTOR_WITH_USER);
    if (!appointment) return res.status(404).json({ message: 'Appointment not found' });
    res.json({ appointment, message: 'Appointment status updated' });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin: Delete appointment
router.delete('/:id', async (req, res) => {
  try {
    const appointment = await Appointment.findByIdAndDelete(req.params.id);
    if (!appointment) return res.status(404).json({ message: 'Appointment not found' });
    res.json({ message: 'Appointment deleted successfully' });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
});

export default router;
