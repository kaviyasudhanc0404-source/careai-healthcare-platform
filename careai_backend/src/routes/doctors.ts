import { Router } from 'express';
import { Doctor } from '../models/Doctor.js';
import { User } from '../models/User.js';
import { Appointment } from '../models/Appointment.js';
import { getSettings } from '../services/settingsService.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/', async (_req, res) => {
  try {
    // Only approved and non-blocked doctors are public
    const doctors = await Doctor.find({ isApproved: true, isBlocked: { $ne: true } })
      .populate('user', 'name email avatar role');

    // Real number of different patients each doctor has completed appointments with
    const patientCounts = await Appointment.aggregate([
      { $match: { doctor: { $in: doctors.map((d) => d._id) }, status: 'completed' } },
      { $group: { _id: { doctor: '$doctor', patient: '$patient' } } },
      { $group: { _id: '$_id.doctor', count: { $sum: 1 } } },
    ]);
    const patientsByDoctor = new Map(patientCounts.map((p) => [String(p._id), p.count]));

    const result = doctors.map((d) => ({
      id: d._id,
      name: d.name || (d as any).user?.name,
      email: (d as any).user?.email,
      avatar: (d as any).user?.avatar,
      specialization: d.specialization,
      experience: d.experience,
      fee: d.fee,
      rating: d.rating,
      ratingCount: d.ratingCount || 0,
      patientCount: patientsByDoctor.get(String(d._id)) || 0,
      address: d.address,
      availability: d.availability,
      consultationTypes: d.consultationTypes || [],
      maxPatientsPerDay: d.maxPatientsPerDay || 8,
      dateOfBirth: d.dateOfBirth,
    }));
    res.json({ doctors: result });
  } catch (e) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Get current doctor's profile (must come before /:id route)
router.get('/profile', requireAuth, async (req, res) => {
  try {
    const doctor = await Doctor.findOne({ user: req.auth!.userId }).populate('user', 'name email username avatar');
    if (!doctor) return res.status(404).json({ message: 'Doctor profile not found' });
    
    res.json({ 
      doctor: {
        ...doctor.toObject(),
        name: doctor.name || (doctor as any).user?.name,
        email: (doctor as any).user?.email,
        username: (doctor as any).user?.username,
        avatar: (doctor as any).user?.avatar,
        isApproved: doctor.isApproved ?? false,
        profileCompleted: doctor.profileCompleted ?? false,
        createdAt: doctor.createdAt
      } 
    });
  } catch (e) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Update doctor profile
router.put('/profile', requireAuth, async (req, res) => {
  try {
    const { 
      name,
      email,
      username,
      phone, 
      dateOfBirth,
      gender,
      upiId,
      address, 
      specialization, 
      experience, 
      fee, 
      bio, 
      languages, 
      education, 
      certifications,
      availability,
      consultationTypes,
      maxPatientsPerDay,
      avatar
    } = req.body;

    // Update User name, email, username and avatar if provided
    const userUpdate: any = {};
    if (name) userUpdate.name = name;
    if (email !== undefined && email !== '') {
      // Check if email is already taken by another user
      const existingUser = await User.findOne({ email, _id: { $ne: req.auth!.userId } });
      if (existingUser) {
        return res.status(400).json({ message: 'Email already registered' });
      }
      userUpdate.email = email;
    }
    if (username !== undefined && username !== '') {
      // Check if username is already taken by another user
      const existingUser = await User.findOne({ username, _id: { $ne: req.auth!.userId } });
      if (existingUser) {
        return res.status(400).json({ message: 'Username already taken' });
      }
      userUpdate.username = username;
    }
    if (avatar !== undefined) userUpdate.avatar = avatar;
    
    if (Object.keys(userUpdate).length > 0) {
      await User.findByIdAndUpdate(req.auth!.userId, userUpdate);
    }

    // Check if profile is being completed for the first time
    const currentDoctor = await Doctor.findOne({ user: req.auth!.userId });
    const wasProfileCompleted = currentDoctor?.profileCompleted ?? false;

    // Update Doctor profile
    const doctor = await Doctor.findOneAndUpdate(
      { user: req.auth!.userId },
      {
        name,
        phone,
        dateOfBirth,
        gender,
        upiId,
        address,
        specialization,
        experience,
        fee,
        bio,
        languages,
        education,
        certifications,
        availability,
        consultationTypes,
        maxPatientsPerDay
      },
      { new: true }
    ).populate('user', 'name email username avatar');

    if (!doctor) return res.status(404).json({ message: 'Doctor profile not found' });

    // Determine if profile is now complete by checking the ACTUAL stored values
    // ALL required fields including certifications and languages must be filled
    // Note: experience and fee can be 0, but must be explicitly set (not undefined/null)
    const isProfileComplete = !!(
      doctor.specialization && 
      doctor.specialization.trim() !== '' &&
      doctor.experience !== undefined && 
      doctor.experience !== null &&
      doctor.fee !== undefined && 
      doctor.fee !== null &&
      doctor.bio && 
      doctor.bio.trim() !== '' &&
      doctor.phone && 
      doctor.phone.trim() !== '' &&
      doctor.address &&
      doctor.address.trim() !== '' &&
      doctor.education &&
      doctor.education.trim() !== '' &&
      doctor.certifications &&
      Array.isArray(doctor.certifications) &&
      doctor.certifications.length > 0 &&
      doctor.languages &&
      Array.isArray(doctor.languages) &&
      doctor.languages.length > 0
    );

    // Update profile completion status if it changed
    const justCompleted = isProfileComplete && !wasProfileCompleted;
    const autoApprove = justCompleted && !doctor.isApproved && (await getSettings()).autoApproveDoctors;
    if (isProfileComplete !== doctor.profileCompleted || autoApprove) {
      doctor.profileCompleted = isProfileComplete;
      if (autoApprove) doctor.isApproved = true;
      await doctor.save();
    }

    let message = 'Profile updated successfully';
    if (autoApprove) {
      message = 'Profile completed and approved! Patients can now find and book you.';
    } else if (justCompleted) {
      message = 'Profile completed! Your profile is now pending admin approval. You will be notified once approved.';
    }

    res.json({ 
      doctor: {
        ...doctor.toObject(),
        name: (doctor as any).user?.name,
        email: (doctor as any).user?.email,
        username: (doctor as any).user?.username,
        avatar: (doctor as any).user?.avatar,
        isApproved: doctor.isApproved ?? false,
        profileCompleted: doctor.profileCompleted ?? false
      },
      message 
    });
  } catch (e: any) {
    console.error('Error updating doctor profile:', e);
    res.status(500).json({ message: e.message || 'Server error' });
  }
});

// Get specific doctor's public profile by ID (must come after /profile route)
router.get('/:id', async (req, res) => {
  try {
    const doctor = await Doctor.findById(req.params.id).populate('user', 'name email username avatar');
    if (!doctor) return res.status(404).json({ message: 'Doctor not found' });
    
    res.json({ 
      doctor: {
        ...doctor.toObject(),
        id: doctor._id,
        name: doctor.name || (doctor as any).user?.name,
        email: (doctor as any).user?.email,
        username: (doctor as any).user?.username,
        avatar: (doctor as any).user?.avatar
      } 
    });
  } catch (e) {
    console.error('Error fetching doctor by ID:', e);
    res.status(500).json({ message: 'Server error' });
  }
});

export default router;




