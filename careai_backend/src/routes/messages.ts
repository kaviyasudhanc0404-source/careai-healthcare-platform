import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import Message from '../models/Message.js';
import { Appointment } from '../models/Appointment.js';
import { Doctor } from '../models/Doctor.js';

const router = Router();

// Get messages for a specific appointment
router.get('/appointment/:appointmentId', requireAuth, async (req, res) => {
  try {
    const { appointmentId } = req.params;
    
    // Verify user has access to this appointment
    const appointment = await Appointment.findById(appointmentId).populate('doctor', 'user');
    
    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }
    
    const userId = req.auth!.userId;
    const isPatient = appointment.patient && appointment.patient.toString() === userId;
    const isDoctor = appointment.doctor && (appointment.doctor as any).user && (appointment.doctor as any).user.toString() === userId;
    
    if (!isPatient && !isDoctor) {
      console.log('Access denied - userId:', userId, 'patient:', appointment.patient?.toString(), 'doctor.user:', (appointment.doctor as any).user?.toString());
      return res.status(403).json({ message: 'Access denied' });
    }
    
    const messages = await Message.find({ appointment: appointmentId })
      .populate('sender', 'name avatar')
      .sort({ createdAt: 1 });
    
    res.json({ messages });
  } catch (error) {
    console.error('Error fetching messages:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Send a message
router.post('/appointment/:appointmentId', requireAuth, async (req, res) => {
  try {
    const { appointmentId } = req.params;
    const { content } = req.body;
    
    if (!content || content.trim().length === 0) {
      return res.status(400).json({ message: 'Message content is required' });
    }
    
    // Verify user has access to this appointment
    const appointment = await Appointment.findById(appointmentId).populate('doctor', 'user');
    
    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }
    
    const userId = req.auth!.userId;
    const isPatient = appointment.patient && appointment.patient.toString() === userId;
    const isDoctor = appointment.doctor && (appointment.doctor as any).user && (appointment.doctor as any).user.toString() === userId;
    
    if (!isPatient && !isDoctor) {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    const message = await Message.create({
      appointment: appointmentId,
      sender: userId,
      content: content.trim(),
      senderRole: isPatient ? 'patient' : 'doctor'
    });
    
    const populatedMessage = await Message.findById(message._id)
      .populate('sender', 'name avatar');
    
    res.status(201).json({ message: populatedMessage });
  } catch (error) {
    console.error('Error sending message:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Mark messages as read
router.put('/appointment/:appointmentId/read', requireAuth, async (req, res) => {
  try {
    const { appointmentId } = req.params;
    const userId = req.auth!.userId;
    
    // Verify user has access
    const appointment = await Appointment.findById(appointmentId).populate('doctor', 'user');
    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }
    
    const isPatient = appointment.patient && appointment.patient.toString() === userId;
    const isDoctor = appointment.doctor && (appointment.doctor as any).user && (appointment.doctor as any).user.toString() === userId;
    
    if (!isPatient && !isDoctor) {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    // Mark all messages from the other party as read
    await Message.updateMany(
      {
        appointment: appointmentId,
        sender: { $ne: userId },
        read: false
      },
      { $set: { read: true } }
    );
    
    res.json({ message: 'Messages marked as read' });
  } catch (error) {
    console.error('Error marking messages as read:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get unread message counts per appointment
router.get('/unread-per-appointment', requireAuth, async (req, res) => {
  try {
    const userId = req.auth!.userId;
    
    // Get doctor document if user is a doctor
    const doctorDoc = await Doctor.findOne({ user: userId });
    
    // Get all appointments for the user (as patient or doctor)
    const query: any = {
      $or: [
        { patient: userId }
      ]
    };
    
    if (doctorDoc) {
      query.$or.push({ doctor: doctorDoc._id });
    }
    
    const appointments = await Appointment.find(query);
    const appointmentIds = appointments.map((a: any) => a._id);
    
    // Count unread messages per appointment
    const unreadCounts: { [key: string]: number } = {};
    
    for (const appointmentId of appointmentIds) {
      const count = await Message.countDocuments({
        appointment: appointmentId,
        sender: { $ne: userId },
        read: false
      });
      if (count > 0) {
        unreadCounts[appointmentId.toString()] = count;
      }
    }
    
    res.json({ unreadCounts });
  } catch (error) {
    console.error('Error getting unread counts per appointment:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

export default router;


