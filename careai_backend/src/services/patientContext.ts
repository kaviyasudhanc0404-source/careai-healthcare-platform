import mongoose from 'mongoose';
import { Appointment, DOCTOR_WITH_USER } from '../models/Appointment.js';
import { ChatSession } from '../models/ChatSession.js';
import type { IUser } from '../models/User.js';
import { chatsText, earlierChats, withoutRepeats } from './earlierChats.js';
import { clip, day, medicalRecord, section } from './medicalRecord.js';

/** What Nalan knows about the patient who is asking: the record, all doctor visits and earlier chats */

async function visits(userId: string) {
  const found = await Appointment.find({ patient: userId }).sort({ preferredDate: -1 }).limit(5).populate(DOCTOR_WITH_USER).lean();
  return found.map((visit) => {
    const doctor = visit.doctor as unknown as { name?: string; specialization?: string; user?: { name?: string } } | null;
    return `- ${day(visit.preferredDate)} ${visit.preferredTime}, ${doctor?.name || doctor?.user?.name || 'doctor'} (${doctor?.specialization || 'unknown field'}), ${visit.consultationType}, ${visit.status}`
      + (visit.symptoms || visit.notes ? `. Patient wrote: ${clip([visit.symptoms, visit.notes].filter(Boolean).join('. '), 200)}` : '');
  }).join('\n');
}

/** Without this the model mixes both: it told a patient to take the library's nitroglycerin in the dose of their own isosorbide dinitrate */
const LIBRARY_NOTE = '(General text from abroad, not about this patient. The medicines and phone numbers in it are NOT theirs: never tell them to take or call these.)';

/** `budget` is the number of characters the whole text may take */
export async function buildPatientContext(user: IUser, { sessionId, query, budget, signal }: { sessionId?: string; query: string; budget: number; signal?: AbortSignal }): Promise<{ text: string; documentNames: string[]; medicines: string[] }> {
  const share = (part: number) => Math.floor(budget * part);
  const others = { userId: user._id, ...(sessionId && { _id: { $ne: new mongoose.Types.ObjectId(sessionId) } }) };
  const [record, visited, chats] = await Promise.all([medicalRecord(user, { query, budget: share(0.62), library: true, signal }), visits(user.id), earlierChats(ChatSession, others)]);
  const file = [
    "# The patient's file",
    section('Patient profile', record.profile),
    section("Documents in the patient's Records, newest first", record.documents),
    record.passages && section('Other passages from those documents about this question', record.passages),
    section('Doctor visits, newest first', clip(visited, share(0.1))),
    section('Medical library passages about this question', record.library && `${LIBRARY_NOTE}\n${clip(record.library, share(0.12))}`),
  ].filter(Boolean).join('\n\n');
  const memory = chatsText(chats.map((chat) => ({ ...chat, messages: withoutRepeats(chat.messages, query) })), { who: 'Patient', recent: 2, query, budget: Math.min(budget - file.length, share(0.4)) });
  return { documentNames: record.documentNames, medicines: record.medicines, text: `${file}\n\n${section('Earlier conversations with this patient, newest first', memory)}` };
}
