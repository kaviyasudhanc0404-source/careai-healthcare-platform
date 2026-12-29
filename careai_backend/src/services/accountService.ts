import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { Appointment, appointmentStart } from '../models/Appointment.js';
import { ChatSession } from '../models/ChatSession.js';
import { Doctor } from '../models/Doctor.js';
import { DoctorChatSession } from '../models/DoctorChatSession.js';
import Message from '../models/Message.js';
import { PatientMedicalHistory } from '../models/PatientMedicalHistory.js';
import { PlatformReview } from '../models/PlatformReview.js';
import { Rating } from '../models/Rating.js';
import { IUser, User } from '../models/User.js';
import { VideoConsultation } from '../models/VideoConsultation.js';
import { deleteUserFiles, isB2Configured } from '../lib/b2Storage.js';
import { deleteAvatar } from '../lib/cloudinary.js';
import { deleteGoogleSignIn } from '../lib/firebaseAdmin.js';
import { deleteReportText } from '../lib/vectorStore.js';
import { ACTIVE_STATUSES } from './bookingService.js';
import { removeCodes } from './accountCodeService.js';
import { deleteAttachments } from './chatFiles.js';
import { sendPasswordChanged, sendVisitCancelled } from './emails.js';
import { deleteNotificationsAbout, notifyUsers } from './notificationService.js';
import { updateDoctorRating } from './ratingService.js';
import { APPOINTMENT_PARTIES } from './videoSessionService.js';

/** Without a password (Google users) nobody knows the one behind it, which keeps password login closed */
export const hashPassword = (password = crypto.randomBytes(32).toString('hex')) => bcrypt.hash(password, 10);

/** Save a new password, sign out every older session and tell the owner by email */
export async function setPassword(user: IUser, password: string): Promise<void> {
  user.passwordHash = await hashPassword(password);
  user.passwordChangedAt = new Date();
  await user.save();
  await removeCodes(user, 'password');
  void sendPasswordChanged(user);
}

/**
 * Permanently delete a patient or doctor and everything stored about them:
 * report files (Backblaze, every version), searchable report text (vector database),
 * profile photo (Cloudinary), Google sign-in record (Firebase) and all records in MongoDB.
 *
 * The outside stores go first and the account itself goes last, so when a step fails this
 * throws, the person can still sign in, and running it again finishes the job.
 */
export async function deleteAccount(user: IUser): Promise<void> {
  if (user.role === 'admin') throw new Error('Admin accounts are removed by the super admin');
  const userId = user._id;
  const id = String(userId);

  const [doctor, history] = await Promise.all([Doctor.findOne({ user: userId }), PatientMedicalHistory.findOne({ userId }).select('uploadedDocuments._id').lean()]);
  const hasReports = Boolean(history?.uploadedDocuments?.length);
  if (hasReports) await deleteReportText(id);
  // No reports now, but text of an earlier one may be left: try, without making the person wait
  else if (history) deleteReportText(id).catch((error) => console.error('Leftover report text was not checked:', error.message));
  if (hasReports || isB2Configured()) await deleteUserFiles(id);
  // Doctors may have sent files to Nalan in conversations about this patient; those are kept in the doctors' folders
  const aboutThem = { $or: [{ patientId: userId }, { 'messages.patientContext.patientId': id }] };
  const doctorChats = await DoctorChatSession.find({ ...aboutThem, 'messages.attachments.fileKey': { $exists: true } }).select('messages.attachments').lean();
  await deleteAttachments(doctorChats.flatMap(({ messages }) => messages.flatMap(({ attachments }) => attachments ?? [])));
  await deleteAvatar(user.avatar);
  await deleteGoogleSignIn(user.email);

  // A visit belongs to this account when they are its patient or its doctor
  const theirs = { $or: [{ patient: userId }, ...(doctor ? [{ doctor: doctor._id }] : [])] };
  const visits = await Appointment.find(theirs).populate(APPOINTMENT_PARTIES);
  const visitIds = visits.map((visit) => visit._id);
  const ratings = await Rating.find(theirs).select('doctor').lean();

  await Promise.all([
    Message.deleteMany({ $or: [{ appointment: { $in: visitIds } }, { sender: userId }] }),
    VideoConsultation.deleteMany(theirs),
    Rating.deleteMany(theirs),
    ChatSession.deleteMany({ userId }),
    DoctorChatSession.deleteMany(doctor ? { doctorId: doctor._id } : aboutThem),
    PatientMedicalHistory.deleteOne({ userId }),
    PlatformReview.deleteMany({ email: user.email.toLowerCase() }),
    removeCodes(user),
    deleteNotificationsAbout([id, String(doctor?._id ?? id)], [...visitIds, ...ratings.map((rating) => rating._id)].map(String)),
    // Nalan may have suggested this doctor in other people's chats
    doctor && ChatSession.updateMany(
      { 'messages.doctorRecommendations.userId': id },
      { $pull: { 'messages.$[].doctorRecommendations': { userId: id } } },
      { timestamps: false },
    ),
  ]);
  await Appointment.deleteMany(theirs);
  if (doctor) await doctor.deleteOne();
  await user.deleteOne();

  if (!doctor) await Promise.all([...new Set(ratings.map((rating) => String(rating.doctor)))].map(updateDoctorRating));
  await tellTheOthers(visits, doctor ? 'doctor' : 'patient');
}

/** The other side of every visit that was still to come hears that it is cancelled */
async function tellTheOthers(visits: any[], who: 'doctor' | 'patient') {
  for (const visit of visits) {
    if (!ACTIVE_STATUSES.includes(visit.status) || appointmentStart(visit.preferredDate, visit.preferredTime) < new Date()) continue;
    const other = who === 'doctor' ? visit.patient : visit.doctor?.user;
    if (!other) continue;
    await notifyUsers([other._id], {
      title: 'Appointment Cancelled',
      message: `Your appointment on ${visit.preferredDate} at ${visit.preferredTime} was cancelled because the ${who} closed their account.${who === 'doctor' ? ' Please book with another doctor.' : ''}`,
      type: 'warning',
    });
    await sendVisitCancelled(other, { date: visit.preferredDate, time: visit.preferredTime }, who);
  }
}
