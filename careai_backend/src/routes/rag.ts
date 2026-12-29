import { Router } from 'express';
import { HttpError } from '../lib/httpError.js';
import { cleanText } from '../lib/input.js';
import { allowOnly } from '../lib/rateLimit.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { route } from '../middleware/errors.js';
import { singleFileUpload } from '../middleware/upload.js';
import { ChatSession } from '../models/ChatSession.js';
import { readFileText } from '../services/chatFiles.js';
import { doctorsFor } from '../services/doctorMatch.js';
import { transcribe } from '../services/groq.js';
import { answerPatient } from '../services/patientAssistant.js';
import { parseReport } from '../services/reportParser.js';
import { addChatRoutes, READABLE_TYPES } from './chatRoutes.js';

/** Nalan for patients, speech to text for both assistants, and reading documents for the Records page */
const router = Router();
router.use(requireAuth);

const reportFile = singleFileUpload({ maxMB: 10, types: READABLE_TYPES });
const speechFile = singleFileUpload({ maxMB: 10, types: ['audio/webm', 'audio/mp4', 'audio/ogg'] });

router.post('/transcribe', speechFile, route(async (req, res) => {
  if (!req.file) throw new HttpError(400, 'No recording was received');
  allowOnly(`speech:${req.auth!.userId}`, 10, 1, 'Please wait a minute before you speak again.');
  res.json({ text: await transcribe(req.file.buffer, req.file.mimetype, req.auth!.role === 'doctor' ? 'doctor' : 'patient') });
}));

// Everything below belongs to patients
router.use(requireRole('patient'));

addChatRoutes(router, {
  sessions: ChatSession,
  owner: (req) => ({ userId: req.auth!.userId }),
  filesOnly: 'Please look at what I sent and tell me what it means.',
  answer: async ({ req, turn }) => {
    const { text, title, specialist, ...rest } = await answerPatient(req.account!, turn);
    const doctorRecommendations = specialist
      ? await doctorsFor(specialist).catch((error) => { console.error('Doctors were not found:', error); return []; })
      : [];
    return { title, reply: { content: text, ...rest, doctorRecommendations } };
  },
});

/** Reads a document for the Records page and sorts what it says. The patient checks it before it is saved. */
router.post('/parse-medical-document', reportFile, route(async (req, res) => {
  allowOnly(`report:${req.auth!.userId}`, 10, 1, 'Please wait a minute before the next document.');
  // The browser sends text instead of the file when it had to read the photo itself
  const text = req.file ? await readFileText(req.file) : cleanText(req.body.text, 50_000);
  if (!text) throw new HttpError(400, 'Text or a file is required');
  res.json({ text, data: await parseReport(text) });
}));

export default router;
