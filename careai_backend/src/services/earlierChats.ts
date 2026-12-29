import type { QueryFilter, Model } from 'mongoose';
import type { IConversation } from '../models/ChatSession.js';
import { clip, day, lines } from './medicalRecord.js';

/** What was asked and answered in other conversations, so that Nalan can go on where they ended */

interface PastChat {
  title: string;
  /** Doctors: the name the visit was booked under */
  patientName?: string;
  updatedAt: Date;
  messages: { role: string; content: string; files: { name?: string; text: string }[] }[];
}

/**
 * The newest conversations, each with its beginning and its end: a case is described at the beginning
 * and decided at the end. The database already shortens the texts.
 */
export const earlierChats = (sessions: Model<any>, filter: QueryFilter<IConversation>) => sessions.aggregate<PastChat>([
  { $match: { ...filter, isActive: true, 'messages.0': { $exists: true } } },
  { $sort: { updatedAt: -1 } },
  { $limit: 40 },
  { $set: { messages: { $cond: [{ $gt: [{ $size: '$messages' }, 6] }, { $concatArrays: [{ $slice: ['$messages', 2] }, { $slice: ['$messages', -4] }] }, '$messages'] } } },
  { $project: {
    title: 1,
    patientName: 1,
    updatedAt: 1,
    messages: { $map: { input: '$messages', as: 'message', in: {
      role: '$$message.role',
      content: { $substrCP: ['$$message.content', 0, 1000] },
      files: { $map: { input: { $ifNull: ['$$message.attachments', []] }, as: 'file', in: { name: '$$file.fileName', text: { $substrCP: ['$$file.text', 0, 300] } } } },
    } } },
  } },
]);

const bare = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{M}\d]+/gu, ' ').trim();
/**
 * Messages without the times the same question was asked before: next to its old answer the model would only copy it.
 * Questions with files stay, because their text is needed. `query` may hold several questions, one per line.
 */
export function withoutRepeats<T extends { role: string; content: string; attachments?: unknown[]; files?: unknown[] }>(messages: T[], query: string): T[] {
  const asked = new Set([query, ...query.split('\n')].map(bare).filter(Boolean));
  const again = (message?: T) => message?.role === 'user' && !message.attachments?.length && !message.files?.length && asked.has(bare(message.content));
  return messages.filter((message, i) => !again(message) && !(message.role === 'assistant' && again(messages[i - 1])));
}

/** Words that say nothing about the subject of a medical question */
const COMMON = new Set('what which when where with without from this that these those have having should would could does about give tell show explain list please need want also more most best first line patient patients doctor treatment diagnosis symptom symptoms report results test tests medicine medicines year years possible cause causes suspected before after'.split(' '));
const wordsOf = (text: string) => new Set((text.toLowerCase().match(/[\p{L}\p{M}\p{N}]{4,}/gu) ?? []).filter((word) => !COMMON.has(word)));

const flat = (text: string, max: number) => clip(text.replace(/[#*|]/g, '').replace(/\s+/g, ' '), max);

function describe({ title, patientName, updatedAt, messages }: PastChat, who: string, inDetail: boolean) {
  const head = `- ${day(updatedAt)}, "${flat(title, 80)}"${patientName ? `, visit booked for ${patientName}` : ''}`;
  if (!inDetail) return lines(head, ...messages.filter(({ role }) => role === 'user').map(({ content }) => `  ${who}: ${flat(content, 100)}`));
  return lines(head, ...messages.flatMap(({ role, content, files }) => [
    `  ${role === 'user' ? who : 'You'}: ${flat(content, role === 'user' ? 300 : 400)}`,
    ...files.map(({ name, text }) => `  File sent: ${name}: ${flat(text, 250)}`),
  ]));
}

/**
 * The newest `recent` conversations and the two closest to the question in detail, then the questions of the others.
 * Newest first, within `budget` characters.
 */
export function chatsText(chats: PastChat[], { who, recent, query, budget }: { who: 'Patient' | 'Doctor'; recent: number; query: string; budget: number }): string {
  const texts = new Map(chats.map((chat) => [chat, wordsOf([chat.title, ...chat.messages.flatMap(({ content, files }) => [content, ...files.flatMap(({ name, text }) => [name, text])])].join(' '))]));
  const asked = [...wordsOf(query)];
  // A word that comes up in many conversations counts less
  const weight = new Map(asked.map((word) => [word, 1 / chats.filter((chat) => texts.get(chat)!.has(word)).length]));
  const closeness = (chat: PastChat) => asked.reduce((sum, word) => sum + (texts.get(chat)!.has(word) ? weight.get(word)! : 0), 0);
  const closest = chats.map((chat) => ({ chat, score: closeness(chat) })).filter(({ score }) => score > 0.5).sort((a, b) => b.score - a.score).slice(0, 2).map(({ chat }) => chat);

  const detailed = new Set([...closest, ...chats.slice(0, recent)]);
  const parts = new Map<PastChat, string>();
  let left = budget;
  for (const chat of new Set([...detailed, ...chats])) {
    // In detail when it should be and there is room for it, otherwise only what was asked
    const part = [true, false].filter((inDetail) => !inDetail || detailed.has(chat)).map((inDetail) => describe(chat, who, inDetail)).find((text) => text.length <= left);
    if (!part) continue;
    left -= part.length;
    parts.set(chat, part);
  }
  return chats.flatMap((chat) => parts.get(chat) ?? []).join('\n');
}
