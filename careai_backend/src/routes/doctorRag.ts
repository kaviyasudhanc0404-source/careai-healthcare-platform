import { NextFunction, Request, Response, Router } from 'express';
import { isValidObjectId } from 'mongoose';
import { ChatProblem } from '../lib/chatProblem.js';
import { requireAuth } from '../middleware/auth.js';
import { Doctor } from '../models/Doctor.js';
import { DoctorChatSession } from '../models/DoctorChatSession.js';
import { User } from '../models/User.js';
import { countWaiting, currentVisits, type CurrentVisit } from '../services/bookingService.js';
import { answerDoctor } from '../services/doctorAssistant.js';
import { sameName, type Case } from '../services/doctorContext.js';
import { recordOverview } from '../services/medicalRecord.js';
import { addChatRoutes, route } from './chatRoutes.js';

/** Nalan for doctors: the patients who are booked now, their records, and conversations about them */
const router = Router();

const doctorOf = (res: Response) => res.locals.doctor as Case['doctor'];

/** Only doctors, and not the ones an admin has blocked since they signed in */
async function requireDoctor(req: Request, res: Response, next: NextFunction) {
  try {
    const doctor = req.auth!.role === 'doctor' ? await Doctor.findOne({ user: req.auth!.userId }).select('name specialization isApproved isBlocked').lean() : null;
    if (!doctor) return res.status(403).json({ message: 'Only doctors can use this assistant' });
    if (doctor.isBlocked) return res.status(403).json({ message: 'Your account has been blocked. Please contact administrator.' });
    res.locals.doctor = doctor;
    next();
  } catch (error) {
    console.error('Doctor was not loaded:', error);
    res.status(500).json({ message: 'Something went wrong. Please try again.' });
  }
}
router.use(requireAuth, requireDoctor);

// ---------- Patients who are booked now ----------

const nameOf = ({ patientName, patient }: CurrentVisit) => patientName || patient.name;

/** The patient as the doctor's pages show them, with the visit that opens the record */
function publicPatient(visit: CurrentVisit) {
  const { _id, patient, patientAge, preferredDate, preferredTime, consultationType, symptoms, notes } = visit;
  const name = nameOf(visit);
  return {
    id: String(patient._id),
    name,
    avatar: patient.avatar,
    age: patientAge,
    // Whose record it is, when the visit was booked for somebody else
    account: sameName(name, patient.name) ? undefined : patient.name,
    visit: { _id: String(_id), preferredDate, preferredTime, consultationType, symptoms, notes },
  };
}

/** The patient's current visit with the doctor; it opens the record */
async function requireVisit(doctor: Case['doctor'], patientId: unknown): Promise<CurrentVisit> {
  const [visit] = typeof patientId === 'string' && isValidObjectId(patientId) ? await currentVisits(doctor, patientId) : [];
  if (!visit) throw new ChatProblem('This patient has no current visit with you, so the record is closed.', 403);
  return visit;
}

router.get('/patients', route(async (_req, res) => {
  const doctor = doctorOf(res);
  const [visits, waiting] = await Promise.all([currentVisits(doctor), countWaiting(doctor._id)]);
  // One entry per patient, with the visit that comes first
  const patients = visits.map(publicPatient).filter(({ id }, i, all) => all.findIndex((other) => other.id === id) === i);
  res.json({ patients, waiting });
}));

router.get('/patients/:patientId', route(async (req, res) => {
  const visit = await requireVisit(doctorOf(res), req.params.patientId);
  const account = await User.findById(visit.patient._id);
  const { age, ...record } = await recordOverview(account!);
  const patient = publicPatient(visit);
  res.json({ patient: { ...patient, age: patient.account ? patient.age : age ?? patient.age }, record });
}));

// ---------- Conversations ----------

addChatRoutes(router, {
  sessions: DoctorChatSession,
  owner: (_req, res) => ({ doctorId: doctorOf(res)._id }),
  filesOnly: 'Please read what I sent and tell me what matters clinically.',

  describe: async (sessions) => {
    const accounts = new Map((await User.find({ _id: { $in: sessions.flatMap(({ patientId }) => patientId ?? []) } }).select('name avatar').lean()).map((account) => [String(account._id), account]));
    return new Map(sessions.map(({ id, patientId, patientName }) => {
      const account = accounts.get(String(patientId));
      return [id, { patient: account && { id: String(account._id), name: patientName || account.name, avatar: account.avatar } }];
    }));
  },

  answer: async ({ req, res, saved, turn }) => {
    const doctor = doctorOf(res);
    let visit: CurrentVisit | undefined;
    // The patient belongs to the conversation: what the browser sends counts only when it begins
    if (saved?.patientId) [visit] = await currentVisits(doctor, saved.patientId);
    else if (!saved && req.body.patientId) visit = await requireVisit(doctor, req.body.patientId);
    const patientId = saved ? saved.patientId : visit?.patient._id;

    const { text, title, followUps, recordsUsed } = await answerDoctor({ doctor, patient: patientId ? await User.findById(patientId) : null, visit }, turn);
    return { title, reply: { content: text, followUps, recordsUsed }, start: visit && { patientId, patientName: nameOf(visit) } };
  },
});

export default router;
