import mongoose from 'mongoose';
import type { Id } from '../lib/db.js';
import { Appointment } from '../models/Appointment.js';
import type { IDoctor } from '../models/Doctor.js';
import { DoctorChatSession } from '../models/DoctorChatSession.js';
import Message from '../models/Message.js';
import type { IUser } from '../models/User.js';
import { currentVisits, type CurrentVisit } from './bookingService.js';
import { chatsText, earlierChats } from './earlierChats.js';
import { clip, day, line, lines, medicalRecord, section } from './medicalRecord.js';

/** What Nalan knows when a doctor asks */

export interface Case {
  doctor: Pick<IDoctor, 'name' | 'specialization' | 'isApproved'> & { _id: mongoose.Types.ObjectId };
  /** The patient of this conversation; null for a general question */
  patient: IUser | null;
  /** The patient's current visit with this doctor. Without one the record stays closed. */
  visit?: CurrentVisit;
}

const wordsOf = (name: string): string[] => name.toLowerCase().match(/[\p{L}\p{M}]+/gu) ?? [];

/** "Sudhan" and "K. Sudhan" are the same person; "Arun Kumar" and "Meena Kumar" are not */
export function sameName(a: string, b: string): boolean {
  const [short, long] = [wordsOf(a), wordsOf(b)].sort((x, y) => x.join('').length - y.join('').length);
  return long.join('').includes(short.join('')) || short.every((word) => long.includes(word));
}

const slot = (visit: Pick<CurrentVisit, 'preferredDate' | 'preferredTime' | 'consultationType'>) => `${day(visit.preferredDate)} at ${visit.preferredTime}, ${visit.consultationType}`;

const visitText = (visit: CurrentVisit, patient: IUser) => lines(
  slot(visit),
  line('Booked for', visit.patientName || patient.name, visit.patientAge ? `${visit.patientAge} years old` : ''),
  !sameName(visit.patientName ?? '', patient.name) && `CAUTION: the visit is booked for ${visit.patientName}, but the record below belongs to the account of ${patient.name}. They may be two different people.`,
  line('Reason the patient wrote', visit.symptoms),
  line('Notes the patient wrote', visit.notes),
);

async function finishedVisits(doctorId: Id, patientId: Id) {
  const visits = await Appointment.find({ doctor: doctorId, patient: patientId, status: 'completed' }).sort({ preferredDate: -1, preferredTime: -1 }).limit(5).lean();
  return visits.map((visit) => `- ${slot(visit)}${visit.symptoms || visit.notes ? `. Patient wrote: ${clip([visit.symptoms, visit.notes].filter(Boolean).join('. '), 200)}` : ''}`).join('\n');
}

/** The end of the message exchange about the current visit */
async function messagesAbout(visitId: Id) {
  const messages = await Message.find({ appointment: visitId }).sort({ createdAt: -1 }).limit(8).select('senderRole content').lean();
  return messages.reverse().map(({ senderRole, content }) => `${senderRole === 'doctor' ? 'Doctor' : 'Patient'}: ${clip(content, 200)}`).join('\n');
}

/** Before a conversation belonged to one patient, the patient was noted on each message */
const OLD_PATIENT = 'messages.patientContext.patientId';

/** `budget` is the number of characters a text may take */
interface Ask { query: string; budget: number; signal?: AbortSignal }
interface Known { text: string; documentNames: string[] }

async function withoutPatient(doctor: Case['doctor'], { budget }: Ask): Promise<Known> {
  const list = (await currentVisits(doctor)).map((visit) => `- ${visit.patientName || visit.patient.name}: ${slot(visit)}${visit.symptoms ? `. Reason: ${clip(visit.symptoms, 100)}` : ''}`);
  return { documentNames: [], text: `# This is a general conversation. No patient record is open.\n\n${section('Patients who are booked with the doctor now', clip(list.join('\n'), Math.floor(budget * 0.15)))}` };
}

const withClosedRecord = (patient: IUser): Known => ({
  documentNames: [],
  text: `# This conversation is about ${patient.name}. The record is closed.\nThe patient has no current visit with this doctor, so you cannot see the record. You know only what is written in this conversation and below. If the doctor needs more, say that the record opens again with the next accepted visit.`,
});

async function withRecord(doctorId: Id, patient: IUser, visit: CurrentVisit, { query, budget, signal }: Ask): Promise<Known> {
  const share = (part: number) => Math.floor(budget * part);
  const [record, finished, messages] = await Promise.all([
    medicalRecord(patient, { query, budget: share(0.57), library: false, signal }), finishedVisits(doctorId, patient._id), messagesAbout(visit._id),
  ]);
  return {
    documentNames: record.documentNames,
    text: [
      '# This conversation is about one patient of the doctor',
      section('The current visit', clip(visitText(visit, patient), share(0.08))),
      section('Medical record: profile', record.profile),
      section('Medical record: documents, newest first', record.documents),
      record.passages && section('Other passages from those documents about this question', record.passages),
      section('Earlier visits with this doctor, newest first', clip(finished, share(0.06))),
      messages && section('Messages between the doctor and the patient about the current visit', clip(messages, share(0.06))),
    ].filter(Boolean).join('\n\n'),
  };
}

export async function buildDoctorContext({ doctor, patient, visit }: Case, { sessionId, ...ask }: Ask & { sessionId?: string }): Promise<Known> {
  const others = { doctorId: doctor._id, ...(sessionId && { _id: { $ne: new mongoose.Types.ObjectId(sessionId) } }) };
  const [{ text, documentNames }, chats] = await Promise.all([
    !patient ? withoutPatient(doctor, ask) : visit ? withRecord(doctor._id, patient, visit, ask) : withClosedRecord(patient),
    earlierChats(DoctorChatSession, patient
      ? { ...others, $or: [{ patientId: patient._id }, { [OLD_PATIENT]: patient.id }] }
      // Never those about a patient: their details do not belong in a general answer
      : { ...others, patientId: null, [OLD_PATIENT]: { $exists: false } }),
  ]);
  const memory = chatsText(chats, { who: 'Doctor', recent: patient ? 2 : 0, query: ask.query, budget: Math.min(ask.budget - text.length, Math.floor(ask.budget * 0.4)) });
  return { documentNames, text: `${text}\n\n${section(`The doctor's earlier ${patient ? 'conversations with you about this patient' : 'general conversations with you'}, newest first`, memory)}` };
}
