import { Router, type Request } from 'express';
import { IUser, User } from '../models/User.js';
import { Doctor } from '../models/Doctor.js';
import { Appointment } from '../models/Appointment.js';
import { Rating } from '../models/Rating.js';
import { SystemSettings } from '../models/SystemSettings.js';
import { getSettings, clearSettingsCache, newPasswordFrom } from '../services/settingsService.js';
import { HttpError } from '../lib/httpError.js';
import { cleanEmail, cleanText, yesOrNo } from '../lib/input.js';
import { allowOnly } from '../lib/rateLimit.js';
import { requireAdmin } from '../middleware/auth.js';
import { route } from '../middleware/errors.js';
import { checkIds } from '../middleware/safeInput.js';
import { usernameFrom } from '../services/usernames.js';
import { deleteAccount, hashPassword } from '../services/accountService.js';
import { sendAccountRemoved, sendAccountSuspended, sendNoticeEmail, sendTestEmail } from '../services/emails.js';
import { notifyUsers, NotificationData } from '../services/notificationService.js';
import { isEmailConfigured } from '../lib/brevoMail.js';
import { env } from '../config/env.js';
import { clinicToday } from '../lib/clinicTime.js';

const router = Router();

// Every route in this file is admin-only
router.use(requireAdmin);
checkIds(router, 'id');

/** Appointments store their date as a 'YYYY-MM-DD' string in the clinic time zone */
const todayDateString = clinicToday;

// Get sidebar badge counts
router.get('/sidebar-badges', route(async (req, res) => {
  const since = (name: string) => {
    const date = new Date(String(req.query[name] ?? 0));
    return Number.isNaN(date.getTime()) ? new Date(0) : date;
  };
  const lastViewedDoctors = since('lastViewedDoctors');
  const lastViewedPatients = since('lastViewedPatients');
  const lastViewedAppointments = since('lastViewedAppointments');
  const lastViewedRatings = since('lastViewedRatings');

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
}));

// Get all patients
router.get('/patients', route(async (req, res) => {
  const users = await User.find({ role: 'patient' }).select('name email username phone avatar dateOfBirth gender address isBlocked createdAt').sort({ createdAt: -1 });
  res.json({ users });
}));

// Get all doctors
router.get('/doctors', route(async (req, res) => {
  const doctors = await Doctor.find().populate('user', 'name email avatar').sort({ createdAt: -1 });
  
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
}));

const reasonFrom = (req: Request) => cleanText(req.body.reason, 1000);

async function findDoctor(id: string) {
  const doctor = await Doctor.findById(id).populate<{ user: IUser | null }>('user');
  if (!doctor) throw new HttpError(404, 'Doctor not found');
  return doctor;
}

async function findPatient(id: string) {
  const patient = await User.findOne({ _id: id, role: 'patient' });
  if (!patient) throw new HttpError(404, 'Patient not found');
  return patient;
}

/** Another admin, whom only the super admin may manage. Super admins themselves stay as they are. */
async function findOtherAdmin(req: Request) {
  requireSuperAdmin(req);
  const admin = await User.findOne({ _id: req.params.id, role: 'admin' });
  if (!admin) throw new HttpError(404, 'Admin not found');
  if (admin.superAdmin) throw new HttpError(403, 'The super administrator cannot be changed here');
  return admin;
}

function requireSuperAdmin(req: Request) {
  if (!req.account!.superAdmin) throw new HttpError(403, 'Only the super administrator can manage admin accounts');
}

async function setBlocked(user: IUser, blocked: boolean, reason?: string) {
  user.isBlocked = blocked;
  await user.save();
  if (blocked) await sendAccountSuspended(user, reason);
}

// Block/unblock doctor
router.put('/doctors/:id/block', route(async (req, res) => {
  const blocked = yesOrNo(req.body.blocked);
  const doctor = await findDoctor(req.params.id);
  doctor.isBlocked = blocked;
  await doctor.save();
  if (doctor.user) await setBlocked(doctor.user, blocked, reasonFrom(req));
  res.json({ message: `Doctor ${blocked ? 'blocked' : 'unblocked'} successfully` });
}));

// Approve or Disapprove doctor
router.put('/doctors/:id/approve', route(async (req, res) => {
  const approved = yesOrNo(req.body.approved);
  const reason = reasonFrom(req);
  const doctor = await findDoctor(req.params.id);
  if (approved && !doctor.profileCompleted) throw new HttpError(400, 'Cannot approve doctor with incomplete profile');
  doctor.isApproved = approved;
  await doctor.save();

  // Tell the doctor by email and in-app notification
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
  if (doctor.user) {
    await notifyUsers([doctor.user._id], notice, req.account!._id);
    await sendNoticeEmail(doctor.user, notice);
  }
  res.json({ message: `Doctor ${approved ? 'approved' : 'disapproved'} successfully` });
}));

/** Deletes the account with everything in it, then tells the person why */
async function removeAccount(user: IUser, reason: string) {
  try {
    await deleteAccount(user);
  } catch (error) {
    console.error(`Removing account ${user.id} failed:`, error);
    throw new HttpError(500, 'The account could not be removed completely. Please try again.');
  }
  if (reason) await sendAccountRemoved(user, reason);
}

// Remove doctor
router.delete('/doctors/:id', route(async (req, res) => {
  const doctor = await findDoctor(req.params.id);
  if (doctor.user) await removeAccount(doctor.user, reasonFrom(req));
  else await doctor.deleteOne(); // a profile left without its account
  res.json({ message: 'Doctor removed successfully' });
}));

// Block/unblock patient
router.put('/patients/:id/block', route(async (req, res) => {
  const blocked = yesOrNo(req.body.blocked);
  await setBlocked(await findPatient(req.params.id), blocked, reasonFrom(req));
  res.json({ message: `Patient ${blocked ? 'blocked' : 'unblocked'} successfully` });
}));

// Remove patient
router.delete('/patients/:id', route(async (req, res) => {
  await removeAccount(await findPatient(req.params.id), reasonFrom(req));
  res.json({ message: 'Patient removed successfully' });
}));

const ADMIN_FIELDS = 'name email role superAdmin createdAt isBlocked avatar';

// Get all admins
router.get('/admins', route(async (req, res) => {
  res.json({
    admins: await User.find({ role: 'admin' }).select(ADMIN_FIELDS).sort({ createdAt: -1 }),
    isSuperAdmin: req.account!.superAdmin || false,
  });
}));

// Create new admin
router.post('/create', route(async (req, res) => {
  requireSuperAdmin(req);
  const name = cleanText(req.body.name, 100);
  const email = cleanEmail(req.body.email);
  if (!name || !email) throw new HttpError(400, 'Please enter a name and a valid email address');
  const password = await newPasswordFrom(req.body.password);
  if (await User.exists({ email })) throw new HttpError(409, 'An account with this email already exists');

  const username = await usernameFrom(email.split('@')[0]);
  const { _id, role, createdAt } = await User.create({ name, email, username, passwordHash: await hashPassword(password), emailVerified: false, role: 'admin' });
  res.status(201).json({ message: 'Admin created successfully', admin: { _id, name, email, role, createdAt } });
}));

// Delete admin
router.delete('/admins/:id', route(async (req, res) => {
  const admin = await findOtherAdmin(req);
  await User.findByIdAndDelete(admin._id); // also removes the photo
  res.json({ message: 'Admin deleted successfully' });
}));

// Block/unblock admin
router.put('/admins/:id/block', route(async (req, res) => {
  const blocked = yesOrNo(req.body.isBlocked);
  const admin = await findOtherAdmin(req);
  await setBlocked(admin, blocked);
  const { _id, name, email } = admin;
  res.json({ message: `Admin ${blocked ? 'blocked' : 'unblocked'} successfully`, admin: { _id, name, email, isBlocked: blocked } });
}));

// Get dashboard statistics
router.get('/stats', route(async (req, res) => {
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
}));

/** Fields an admin may change (everything else in the body is ignored) */
const EDITABLE_SETTINGS = Object.keys(SystemSettings.schema.paths)
  .filter((key) => !['_id', '__v', 'createdAt', 'updatedAt', 'lastUpdatedBy'].includes(key));

// Get system settings
router.get('/settings', route(async (_req, res) => {
  res.json({ settings: await getSettings() });
}));

// Update system settings
router.put('/settings', route(async (req, res) => {
  const updates: Record<string, unknown> = { lastUpdatedBy: req.auth!.userId };
  for (const key of EDITABLE_SETTINGS) {
    if (key in req.body) updates[key] = req.body[key];
  }

  const settings = await SystemSettings.findOneAndUpdate({}, updates, {
    returnDocument: 'after',
    upsert: true,
    runValidators: true,
    setDefaultsOnInsert: true,
  });
  clearSettingsCache();

  res.json({ settings, message: 'Settings updated successfully' });
}));

// Email (Brevo) status - configured on the server in .env, read-only here
router.get('/email/status', (_req, res) => {
  res.json({
    provider: 'Brevo',
    configured: isEmailConfigured(),
    senderEmail: env.brevo.senderEmail,
    senderName: env.brevo.senderName,
  });
});

// Send a Brevo test email to the logged-in admin
router.post('/email/test', route(async (req, res) => {
  allowOnly(`test-email:${req.auth!.userId}`, 5, 10);
  const user = req.account!;
  if (!(await sendTestEmail(user)).sent) throw new HttpError(502, 'Brevo could not send the email. Check the backend log.');
  res.json({ message: `Test email sent to ${user.email}` });
}));

export default router;
