import { Router } from 'express';
import { HttpError } from '../lib/httpError.js';
import { isValidTime } from '../lib/clinicTime.js';
import { birthDate, cleanList, cleanText, onlySent, optionalText, wholeNumber } from '../lib/input.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { route } from '../middleware/errors.js';
import { checkIds } from '../middleware/safeInput.js';
import { Appointment } from '../models/Appointment.js';
import { Doctor, type IDoctor } from '../models/Doctor.js';
import type { IUser } from '../models/User.js';
import { BOOKABLE_TYPES } from '../services/bookingService.js';
import { getSettings } from '../services/settingsService.js';
import { chosenUsername } from '../services/usernames.js';

const router = Router();
checkIds(router, 'id');

// ---------- Public: only approved doctors, and only what a patient needs to choose one ----------

type WithUser = Omit<IDoctor, 'user'> & { user: Pick<IUser, 'name' | 'avatar'> | null };
const findPublic = (filter: { _id?: string } = {}) =>
  Doctor.find({ ...filter, isApproved: true, isBlocked: { $ne: true } }).populate<{ user: WithUser['user'] }>('user', 'name avatar');

const toPublic = (doctor: WithUser) => ({
  id: doctor._id,
  name: doctor.name || doctor.user?.name,
  avatar: doctor.user?.avatar,
  specialization: doctor.specialization,
  experience: doctor.experience,
  fee: doctor.fee,
  rating: doctor.rating,
  ratingCount: doctor.ratingCount || 0,
  address: doctor.address, // of the clinic
  availability: doctor.availability,
  consultationTypes: doctor.consultationTypes || [],
});

router.get('/', route(async (_req, res) => {
  const doctors = await findPublic();

  // Real number of different patients each doctor has completed appointments with
  const patientCounts = await Appointment.aggregate([
    { $match: { doctor: { $in: doctors.map((d) => d._id) }, status: 'completed' } },
    { $group: { _id: { doctor: '$doctor', patient: '$patient' } } },
    { $group: { _id: '$_id.doctor', count: { $sum: 1 } } },
  ]);
  const patientsByDoctor = new Map(patientCounts.map((p) => [String(p._id), p.count]));

  res.json({ doctors: doctors.map((doctor) => ({ ...toPublic(doctor), patientCount: patientsByDoctor.get(doctor.id) || 0 })) });
}));

// ---------- The signed-in doctor's own profile (must come before /:id) ----------

const ownProfile = [requireAuth, requireRole('doctor')];

const toOwn = (doctor: IDoctor, { name, email, username, avatar }: IUser) =>
  ({ ...doctor.toObject(), name: doctor.name || name, email, username, avatar });

async function findOwn(user: IUser) {
  const doctor = await Doctor.findOne({ user: user._id });
  if (!doctor) throw new HttpError(404, 'Doctor profile not found');
  return doctor;
}

router.get('/profile', ownProfile, route(async (req, res) => {
  res.json({ doctor: toOwn(await findOwn(req.account!), req.account!) });
}));

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

/** The working week: at most one entry per day, with real times */
function weekFrom(value: unknown): IDoctor['availability'] {
  const week = (Array.isArray(value) ? value : []).map((entry) => ({
    day: cleanText(entry?.day, 10), enabled: entry?.enabled === true, start: cleanText(entry?.start, 5), end: cleanText(entry?.end, 5),
  }));
  const right = week.every(({ day, start, end }, i) =>
    DAYS.includes(day.toLowerCase()) && isValidTime(start) && isValidTime(end) && week.findIndex((other) => other.day.toLowerCase() === day.toLowerCase()) === i);
  if (!right) throw new HttpError(400, 'Please choose valid working hours');
  return week;
}

/** Every field a patient needs is filled in. Experience and fee may be 0. */
const isComplete = (doctor: IDoctor) =>
  [doctor.specialization, doctor.bio, doctor.phone, doctor.address, doctor.education].every((text) => text?.trim()) &&
  [doctor.experience, doctor.fee].every((number) => number != null) &&
  [doctor.certifications, doctor.languages].every((list) => list?.length);

// The photo is changed through /api/profile-photo and the email address through /api/account/email
router.put('/profile', ownProfile, route(async (req, res) => {
  const { body } = req;
  const user = req.account!;
  const doctor = await findOwn(user);
  const sent = <T>(value: unknown, read: () => T) => (value === undefined ? undefined : read());
  const name = cleanText(body.name, 100) || undefined;

  doctor.set(onlySent({
    name,
    phone: optionalText(body.phone, 20),
    dateOfBirth: birthDate(body.dateOfBirth),
    gender: optionalText(body.gender, 30),
    upiId: optionalText(body.upiId, 100),
    address: optionalText(body.address, 300),
    specialization: cleanText(body.specialization, 80) || undefined,
    experience: sent(body.experience, () => wholeNumber(body.experience, 0, 70, 'Please enter your years of experience')),
    fee: sent(body.fee, () => wholeNumber(body.fee, 0, 1_000_000, 'Please enter a valid fee')),
    bio: optionalText(body.bio, 3000),
    education: optionalText(body.education, 2000),
    languages: sent(body.languages, () => cleanList(body.languages, 20, 50)),
    certifications: sent(body.certifications, () => cleanList(body.certifications, 30, 200)),
    availability: sent(body.availability, () => weekFrom(body.availability)),
    consultationTypes: sent(body.consultationTypes, () => BOOKABLE_TYPES.filter((type) => cleanList(body.consultationTypes, 5, 20).includes(type))),
    maxPatientsPerDay: sent(body.maxPatientsPerDay, () => wholeNumber(body.maxPatientsPerDay, 1, 100, 'Please enter how many patients you see a day')),
  }));
  user.set({ name: name ?? user.name, username: body.username ? await chosenUsername(body.username, user) : user.username });

  const wasComplete = doctor.profileCompleted;
  doctor.profileCompleted = isComplete(doctor);
  const justCompleted = doctor.profileCompleted && !wasComplete;
  const autoApprove = justCompleted && !doctor.isApproved && (await getSettings()).autoApproveDoctors;
  if (autoApprove) doctor.isApproved = true;
  await user.save();
  await doctor.save();

  res.json({
    doctor: toOwn(doctor, user),
    message: autoApprove ? 'Profile completed and approved! Patients can now find and book you.'
      : justCompleted ? 'Profile completed! Your profile is now pending admin approval. You will be notified once approved.'
        : 'Profile updated successfully',
  });
}));

router.get('/:id', route(async (req, res) => {
  const [doctor] = await findPublic({ _id: req.params.id });
  if (!doctor) throw new HttpError(404, 'Doctor not found');
  const { bio, education, certifications, languages } = doctor;
  res.json({ doctor: { ...toPublic(doctor), bio, education, certifications, languages } });
}));

export default router;
