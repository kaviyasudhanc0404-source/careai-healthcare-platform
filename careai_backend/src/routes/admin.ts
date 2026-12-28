import { Router, Request, Response } from 'express';
import { IUser, User } from '../models/User.js';
import { Doctor } from '../models/Doctor.js';
import { Appointment } from '../models/Appointment.js';
import { Rating } from '../models/Rating.js';
import { SystemSettings } from '../models/SystemSettings.js';
import { getSettings, clearSettingsCache, checkPasswordRules } from '../services/settingsService.js';
import { requireAdmin } from '../middleware/auth.js';
import { deleteAccount } from '../services/accountService.js';
import { sendAccountRemoved, sendAccountSuspended, sendNoticeEmail, sendTestEmail } from '../services/emails.js';
import { notifyUsers, NotificationData } from '../services/notificationService.js';
import { isEmailConfigured } from '../lib/brevoMail.js';
import { env } from '../config/env.js';
import bcrypt from 'bcryptjs';
import { clinicToday } from '../lib/clinicTime.js';

const router = Router();

// Every route in this file is admin-only
router.use(requireAdmin);

/** Appointments store their date as a 'YYYY-MM-DD' string in the clinic time zone */
const todayDateString = clinicToday;

// Get sidebar badge counts
router.get('/sidebar-badges', async (req: Request, res: Response): Promise<void> => {
  try {
    // Get last viewed timestamps from query params
    const lastViewedDoctors = req.query.lastViewedDoctors 
      ? new Date(req.query.lastViewedDoctors as string) 
      : new Date(0);
    const lastViewedPatients = req.query.lastViewedPatients 
      ? new Date(req.query.lastViewedPatients as string) 
      : new Date(0);
    const lastViewedAppointments = req.query.lastViewedAppointments 
      ? new Date(req.query.lastViewedAppointments as string) 
      : new Date(0);
    const lastViewedRatings = req.query.lastViewedRatings 
      ? new Date(req.query.lastViewedRatings as string) 
      : new Date(0);

    // Count pending doctor approvals created/updated since last view
    const pendingDoctors = await Doctor.countDocuments({
      isApproved: false,
      profileCompleted: true,
      $or: [
        { createdAt: { $gt: lastViewedDoctors } },
        { updatedAt: { $gt: lastViewedDoctors } }
      ]
    });

    // Count new patient registrations since last view
    const newPatients = await User.countDocuments({
      role: 'patient',
      createdAt: { $gt: lastViewedPatients }
    });

    // Count today's appointments created/updated since last view
    const todayAppointments = await Appointment.countDocuments({
      preferredDate: todayDateString(),
      status: { $in: ['pending', 'confirmed'] },
      $or: [
        { createdAt: { $gt: lastViewedAppointments } },
        { updatedAt: { $gt: lastViewedAppointments } }
      ]
    });

    // Count new ratings since last view
    const newRatings = await Rating.countDocuments({
      createdAt: { $gt: lastViewedRatings }
    });

    res.json({
      pendingDoctors,
      newPatients,
      todayAppointments,
      newRatings
    });
  } catch (error) {
    console.error('Failed to fetch sidebar badges:', error);
    res.status(500).json({ error: 'Failed to fetch sidebar badges' });
  }
});

// Get all patients
router.get('/patients', async (req: Request, res: Response): Promise<void> => {
  try {
    const users = await User.find({ role: 'patient' }).select('-passwordHash').sort({ createdAt: -1 });
    res.json({ users });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch patients' });
  }
});

// Get all doctors
router.get('/doctors', async (req: Request, res: Response): Promise<void> => {
  try {
    const doctors = await Doctor.find().populate('user', '-passwordHash').sort({ createdAt: -1 });
    
    // Get actual ratings for all doctors
    const doctorIds = doctors.map(d => d._id);
    const ratingsData = await Rating.aggregate([
      { $match: { doctor: { $in: doctorIds } } },
      { 
        $group: { 
          _id: '$doctor', 
          avgRating: { $avg: '$rating' },
          totalReviews: { $sum: 1 }
        } 
      }
    ]);
    
    // Create a map for quick lookup
    const ratingsMap = new Map(
      ratingsData.map(r => [r._id.toString(), { avgRating: r.avgRating, totalReviews: r.totalReviews }])
    );
    
    const result = doctors.map((d: any) => {
      const doctorRating = ratingsMap.get(d._id.toString());
      return {
        _id: d._id,
        id: d._id,
        name: d.name || d.user?.name,
        email: d.user?.email,
        avatar: d.user?.avatar,
        specialization: d.specialization,
        experience: d.experience,
        fee: d.fee,
        rating: doctorRating ? doctorRating.avgRating : d.rating,
        totalReviews: doctorRating ? doctorRating.totalReviews : 0,
        isApproved: d.isApproved ?? false,
        isBlocked: d.isBlocked ?? false,
        profileCompleted: d.profileCompleted ?? false,
        createdAt: d.createdAt,
        phone: d.phone,
        address: d.address,
        bio: d.bio,
        education: d.education,
        certifications: d.certifications || [],
        languages: d.languages || [],
        consultationTypes: d.consultationTypes || [],
        maxPatientsPerDay: d.maxPatientsPerDay || 8,
        availability: d.availability || [],
        dateOfBirth: d.dateOfBirth,
        gender: d.gender,
        upiId: d.upiId,
        user: {
          _id: d.user?._id,
          name: d.user?.name,
          email: d.user?.email
        }
      };
    });
    
    res.json({ doctors: result });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch doctors' });
  }
});

// Block/unblock doctor
router.put('/doctors/:id/block', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { blocked, reason } = req.body;

    const doctor = await Doctor.findById(id).populate('user');
    if (!doctor) {
      res.status(404).json({ error: 'Doctor not found' });
      return;
    }

    // Update doctor isBlocked status
    doctor.isBlocked = blocked;
    await doctor.save();
    
    // Also update the associated user isBlocked status
    await User.findByIdAndUpdate(doctor.user, { isBlocked: blocked });

    if (blocked) await sendAccountSuspended(doctor.user as any, reason);

    res.json({ message: `Doctor ${blocked ? 'blocked' : 'unblocked'} successfully`, doctor });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update doctor status' });
  }
});

// Approve or Disapprove doctor
router.put('/doctors/:id/approve', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { approved, reason } = req.body; // approved: true/false, reason: optional message

    const doctor = await Doctor.findById(id).populate('user');
    if (!doctor) {
      res.status(404).json({ error: 'Doctor not found' });
      return;
    }

    // Check if profile is complete before approval
    if (approved && !doctor.profileCompleted) {
      res.status(400).json({ error: 'Cannot approve doctor with incomplete profile' });
      return;
    }

    doctor.isApproved = approved;
    await doctor.save();

    // Tell the doctor by email and in-app notification
    const doctorUser = doctor.user as any;
    const notice: NotificationData = approved
      ? {
          title: 'Your doctor profile is approved',
          message: `Our team checked your profile and approved it. Patients can now find you and book a visit.\n\nPlease keep your times and profile up to date.${reason ? `\n\nNote from our team: ${reason}` : ''}`,
          type: 'success'
        }
      : {
          title: 'Your doctor profile needs changes',
          message: `Our team checked your profile and could not approve it yet.${reason ? `\n\nReason: ${reason}` : ''}\n\nPlease correct your profile and send it for review again.`,
          type: 'warning'
        };
    await notifyUsers([doctorUser?._id], notice, req.account!._id);
    await sendNoticeEmail(doctorUser, notice);

    res.json({ 
      message: `Doctor ${approved ? 'approved' : 'disapproved'} successfully`, 
      doctor 
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update doctor approval status' });
  }
});

// Remove doctor
router.delete('/doctors/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const doctor = await Doctor.findById(id).populate<{ user: IUser | null }>('user');
    if (!doctor) {
      res.status(404).json({ error: 'Doctor not found' });
      return;
    }

    if (doctor.user) {
      await deleteAccount(doctor.user);
      if (reason) await sendAccountRemoved(doctor.user, reason);
    } else {
      await doctor.deleteOne(); // a profile left without its account
    }

    res.json({ message: 'Doctor removed successfully' });
  } catch (error) {
    console.error('Removing a doctor failed:', error);
    res.status(500).json({ error: 'The doctor could not be removed completely. Please try again.' });
  }
});

// Block/unblock patient
router.put('/patients/:id/block', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { blocked, reason } = req.body;

    const user = await User.findOne({ _id: id, role: 'patient' });
    if (!user) {
      res.status(404).json({ error: 'Patient not found' });
      return;
    }

    user.isBlocked = blocked;
    await user.save();

    if (blocked) await sendAccountSuspended(user, reason);

    res.json({ message: `Patient ${blocked ? 'blocked' : 'unblocked'} successfully`, user });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update patient status' });
  }
});

// Remove patient
router.delete('/patients/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const user = await User.findOne({ _id: id, role: 'patient' });
    if (!user) {
      res.status(404).json({ error: 'Patient not found' });
      return;
    }

    await deleteAccount(user);
    if (reason) await sendAccountRemoved(user, reason);

    res.json({ message: 'Patient removed successfully' });
  } catch (error) {
    console.error('Removing a patient failed:', error);
    res.status(500).json({ error: 'The patient could not be removed completely. Please try again.' });
  }
});

// Get all admins
router.get('/admins', async (req: Request, res: Response): Promise<void> => {
  try {
    const currentUser = req.account!;
    const admins = await User.find({ role: 'admin' })
      .select('-passwordHash')
      .sort({ createdAt: -1 });
    
    res.json({ 
      admins: admins.map(admin => ({
        _id: admin._id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
        superAdmin: admin.superAdmin,
        createdAt: admin.createdAt,
        isBlocked: admin.isBlocked,
        avatar: admin.avatar
      })),
      isSuperAdmin: currentUser?.superAdmin || false
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch admins' });
  }
});

// Create new admin
router.post('/create', async (req: Request, res: Response): Promise<void> => {
  try {
    // Check if the current user is a super admin
    const currentUser = req.account!;
    if (!currentUser.superAdmin) {
      res.status(403).json({ error: 'Only Super Administrator can create admin accounts' });
      return;
    }

    const { name, email, password } = req.body;

    // Validate required fields
    if (!name || !email || !password) {
      res.status(400).json({ error: 'Name, email, and password are required' });
      return;
    }

    const passwordProblem = await checkPasswordRules(password);
    if (passwordProblem) {
      res.status(400).json({ error: passwordProblem });
      return;
    }

    // Check if user with this email already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      res.status(400).json({ error: 'An account with this email already exists' });
      return;
    }

    // Create new admin user
    const hashedPassword = await bcrypt.hash(password, 10);

    const newAdmin = new User({
      name,
      email,
      username: email.split('@')[0] + '_admin',
      passwordHash: hashedPassword,
      role: 'admin',
      isVerified: true
    });

    await newAdmin.save();

    res.status(201).json({ 
      message: 'Admin created successfully',
      admin: {
        _id: newAdmin._id,
        name: newAdmin.name,
        email: newAdmin.email,
        role: newAdmin.role,
        createdAt: newAdmin.createdAt
      }
    });
  } catch (error) {
    console.error('Create admin error:', error);
    res.status(500).json({ error: 'Failed to create admin account' });
  }
});

// Delete admin
router.delete('/admins/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    // Check if the current user is a super admin
    const currentUser = req.account!;
    if (!currentUser.superAdmin) {
      res.status(403).json({ error: 'Only Super Administrator can delete admin accounts' });
      return;
    }

    const { id } = req.params;

    // Prevent deleting yourself
    if (req.auth?.userId === id) {
      res.status(400).json({ error: 'You cannot delete your own account' });
      return;
    }

    // Prevent deleting other super admins
    const adminToDelete = await User.findById(id);
    if (adminToDelete?.superAdmin) {
      res.status(403).json({ error: 'Cannot delete Super Administrator account' });
      return;
    }

    const admin = await User.findById(id);
    if (!admin || admin.role !== 'admin') {
      res.status(404).json({ error: 'Admin not found' });
      return;
    }

    await User.findByIdAndDelete(id);
    res.json({ message: 'Admin deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete admin' });
  }
});

// Block/unblock admin
router.put('/admins/:id/block', async (req: Request, res: Response): Promise<void> => {
  try {
    // Check if the current user is a super admin
    const currentUser = req.account!;
    if (!currentUser.superAdmin) {
      res.status(403).json({ error: 'Only Super Administrator can block admin accounts' });
      return;
    }

    const { id } = req.params;
    const { isBlocked } = req.body;

    // Prevent blocking yourself
    if (req.auth?.userId === id) {
      res.status(400).json({ error: 'You cannot block your own account' });
      return;
    }

    // Prevent blocking other super admins
    const adminToBlock = await User.findById(id);
    if (adminToBlock?.superAdmin) {
      res.status(403).json({ error: 'Cannot block Super Administrator account' });
      return;
    }

    const admin = await User.findById(id);
    if (!admin || admin.role !== 'admin') {
      res.status(404).json({ error: 'Admin not found' });
      return;
    }

    admin.isBlocked = isBlocked;
    await admin.save();

    if (isBlocked) await sendAccountSuspended(admin);

    res.json({ 
      message: `Admin ${isBlocked ? 'blocked' : 'unblocked'} successfully`,
      admin: {
        _id: admin._id,
        name: admin.name,
        email: admin.email,
        isBlocked: admin.isBlocked
      }
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update admin status' });
  }
});

// Get dashboard statistics
router.get('/stats', async (req: Request, res: Response) => {
  try {
    // Count total users (excluding admins)
    const totalPatients = await User.countDocuments({ role: 'patient' });
    const totalDoctors = await Doctor.countDocuments();
    const totalUsers = totalPatients + totalDoctors;
    
    // Count active doctors (approved)
    const activeDoctors = await Doctor.countDocuments({ isApproved: true });
    
    // Get today's appointments
    const todayAppointments = await Appointment.countDocuments({ preferredDate: todayDateString() });
    
    // Count total appointments
    const totalAppointments = await Appointment.countDocuments();
    
    // Count appointments by status
    const completedAppointments = await Appointment.countDocuments({ status: 'completed' });
    const cancelledAppointments = await Appointment.countDocuments({ status: 'cancelled' });
    const pendingAppointments = await Appointment.countDocuments({ status: 'pending' });
    
    // Get specialty distribution
    const specialtyAggregation = await Doctor.aggregate([
      { $match: { isApproved: true } },
      { $group: { _id: '$specialization', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);
    
    const totalActiveForSpecialties = activeDoctors || 1;
    const specialties = specialtyAggregation.map(item => ({
      specialty: item._id || 'General',
      count: item.count,
      percentage: Math.round((item.count / totalActiveForSpecialties) * 100)
    }));
    
    // Calculate trends (simple calculation - can be enhanced with historical data)
    const recentPatients = await User.countDocuments({
      role: 'patient',
      createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }
    });
    const patientTrend = totalPatients > 0 ? Math.round((recentPatients / totalPatients) * 100) : 0;
    
    const recentDoctors = await Doctor.countDocuments({
      createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }
    });
    const doctorTrend = totalDoctors > 0 ? Math.round((recentDoctors / totalDoctors) * 100) : 0;
    
    const recentActiveDoctors = await Doctor.countDocuments({
      isApproved: true,
      updatedAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }
    });
    const activeDoctorTrend = activeDoctors > 0 ? Math.round((recentActiveDoctors / activeDoctors) * 100) : 0;
    
    res.json({
      overview: {
        totalUsers,
        activeDoctors,
        totalPatients,
        todayAppointments,
        totalAppointments
      },
      trends: {
        doctorTrend,
        patientTrend,
        activeDoctorTrend
      },
      appointments: {
        total: totalAppointments,
        completed: completedAppointments,
        cancelled: cancelledAppointments,
        pending: pendingAppointments
      },
      specialties
    });
  } catch (error) {
    console.error('Error fetching stats:', error);
    res.status(500).json({ error: 'Failed to fetch statistics' });
  }
});

/** Fields an admin may change (everything else in the body is ignored) */
const EDITABLE_SETTINGS = Object.keys(SystemSettings.schema.paths)
  .filter((key) => !['_id', '__v', 'createdAt', 'updatedAt', 'lastUpdatedBy'].includes(key));

// Get system settings
router.get('/settings', async (_req: Request, res: Response): Promise<void> => {
  try {
    res.json({ settings: await getSettings() });
  } catch (error) {
    console.error('Error fetching settings:', error);
    res.status(500).json({ message: 'Failed to fetch settings' });
  }
});

// Update system settings
router.put('/settings', async (req: Request, res: Response): Promise<void> => {
  try {
    const updates: Record<string, unknown> = { lastUpdatedBy: req.auth!.userId };
    for (const key of EDITABLE_SETTINGS) {
      if (key in req.body) updates[key] = req.body[key];
    }

    const settings = await SystemSettings.findOneAndUpdate({}, updates, {
      new: true,
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    });
    clearSettingsCache();

    res.json({ settings, message: 'Settings updated successfully' });
  } catch (error: any) {
    console.error('Error updating settings:', error);
    const invalid = error?.name === 'ValidationError' || error?.name === 'CastError';
    res.status(invalid ? 400 : 500).json({ message: invalid ? 'Some settings have invalid values' : 'Failed to update settings' });
  }
});

// Email (Brevo) status - configured on the server in .env, read-only here
router.get('/email/status', async (req: Request, res: Response): Promise<void> => {
  res.json({
    provider: 'Brevo',
    configured: isEmailConfigured(),
    senderEmail: env.brevo.senderEmail,
    senderName: env.brevo.senderName,
  });
});

// Send a Brevo test email to the logged-in admin
router.post('/email/test', async (req: Request, res: Response): Promise<void> => {
  const user = req.account!;
  const { sent } = await sendTestEmail(user);
  if (!sent) {
    res.status(502).json({ error: 'Brevo could not send the email. Check the backend log.' });
    return;
  }
  res.json({ message: `Test email sent to ${user.email}` });
});

export default router;
