import type { ChatCompletionMessageParam } from 'groq-sdk/resources/chat/completions.js';
import { env } from '../config/env.js';
import { ChatProblem } from '../lib/chatProblem.js';
import type { IChatAttachment, IChatMessage } from '../models/ChatSession.js';
import { withoutRepeats } from './earlierChats.js';
import { complete } from './groq.js';
import { clip } from './medicalRecord.js';

/** How Nalan answers one message. Patients and doctors differ in the prompt, the context and the extra fields. */

export interface Turn {
  /** Missing in a new conversation */
  sessionId?: string;
  /** The messages of this conversation before the question */
  earlier: IChatMessage[];
  question: string;
  attachments: IChatAttachment[];
  signal?: AbortSignal;
}

export interface Reply {
  text: string;
  /** Name for a new conversation */
  title?: string;
  followUps: string[];
  recordsUsed: string[];
  /** The other fields of the assistant's schema; empty when a model could only answer in plain text */
  fields: Record<string, unknown>;
}

interface Assistant {
  prompt: string;
  sender: 'patient' | 'doctor';
  /** Who reads the answer. The last thing the model reads: a rule in a long prompt is easily forgotten, above all next to earlier answers that break it. */
  reader?: string;
  /** Fields the model fills in before the answer, to think them through. Nobody sees them. */
  checks?: Record<string, object>;
  /** Schema of what comes with the answer, `recordsUsed` and `followUps` included */
  fields: Record<string, object>;
  /** Collects what Nalan should know about this question, within `budget` characters */
  context: (query: string, budget: number) => Promise<{ text: string; documentNames: string[] }>;
  /** How long the model thinks before it writes */
  effort: 'low' | 'medium';
  /** Thinking included */
  maxTokens: number;
}

/** Characters per request. Groq's free plan takes 8,000 tokens a minute, answer included. */
const BUDGET = { context: 10_000, chat: 5_000, attachments: 6_000 };
const PLAIN_NOTE = 'Reply with the Markdown answer only, not with JSON.';

/** The models write special hyphens and narrow spaces, which older software shows as "?" when an answer is pasted there */
const plainSigns = (text: string) => text.replace(/[\u2010\u2011]/g, '-').replace(/[\u2009\u202f]/g, '\u00a0');

export const listOf = (description: string) => ({ type: 'array', items: { type: 'string' }, description });
export const strings = (value: unknown, max: number) => (Array.isArray(value) ? [...new Set(value.filter((item): item is string => typeof item === 'string').map((item) => plainSigns(item).trim()).filter(Boolean))].slice(0, max) : []);

const withFiles = (text: string, attachments: IChatAttachment[] | undefined, sender: string, budget: number) =>
  attachments?.length
    ? `${text}\n\n${attachments.map((file) => `[File sent by the ${sender}: ${file.fileName}]\n${clip(file.text, Math.floor(budget / attachments.length))}\n[End of file]`).join('\n\n')}`
    : text;

/** The conversation so far, newest messages first until the budget is used up */
function recentMessages(messages: IChatMessage[], sender: string, budget: number): ChatCompletionMessageParam[] {
  const recent: ChatCompletionMessageParam[] = [];
  let left = budget;
  for (const message of messages.slice(-12).reverse()) {
    const content = withFiles(clip(message.content, 1_500), message.attachments, sender, 1_800);
    if (content.length > left) break;
    left -= content.length;
    recent.unshift({ role: message.role, content });
  }
  return recent;
}

/** Where the next point of a list follows on the same line: "- Stop it. - Start that." */
const NEXT_POINT = /(?<=[.:!?।]\**)\s+(?=(?:-|\d+\.)\s+[\p{L}*])/gu;
/** Markdown needs every point on its own line. A backslash that ends a line would be shown before a list. */
const tidy = (text: string) => plainSigns(text).trim().replace(/\\+[ \t]*$/gm, '').split('\n').map((line) => {
  const more = line.startsWith('|') ? 0 : line.match(NEXT_POINT)?.length ?? 0;
  return more > (/^\s*(?:-|\d+\.)\s/.test(line) ? 0 : 1) ? line.replace(NEXT_POINT, '\n') : line;
}).join('\n');

/** Whether the text names this file; "lab-report.pdf" does not name "report.pdf" */
const names = (text: string, fileName: string) => text.split(plainSigns(fileName)).slice(0, -1).some((before) => !/[\p{L}\d_-]$/u.test(before));

/** Groq often writes the fields in alphabetical order. The letters in front ("a_language") keep ours, so that the model thinks first and answers then. */
const inOrder = (fields: Record<string, object>) => Object.fromEntries(Object.entries(fields).map(([name, field], i) => [`${String.fromCharCode(97 + i)}_${name}`, field]));
const withoutOrder = (data: Record<string, unknown> | null) => data && Object.fromEntries(Object.entries(data).map(([name, value]) => [name.slice(2), value]));

/** Latin letters or another script; the models sometimes mix them after a chat in two languages */
const isLatin = (text: string) => (text.match(/\p{Script=Latin}/gu)?.length ?? 0) * 2 > (text.match(/[\p{L}\p{M}]/gu)?.length ?? 0);

export async function askNalan({ prompt, sender, reader = '', checks, fields, context, effort, maxTokens }: Assistant, { earlier, question, attachments, signal }: Turn): Promise<Reply> {
  const properties = inOrder({
    // Named first, so that everything after it keeps to it
    language: { type: 'string', description: 'Language to answer in: that of the newest message, for example English. Earlier messages and files do not count.' },
    ...(!earlier.length && { title: { type: 'string', description: 'Name for this conversation in that language: its subject in 2 to 6 words, without names of people' } }),
    ...checks,
    answer: { type: 'string', description: 'The full reply in Markdown, in that language' },
    ...fields,
  });
  const schema = { type: 'object', additionalProperties: false, required: Object.keys(properties), properties };

  // "What does it mean?" only finds something together with the question before it
  const before = earlier.filter(({ role }) => role === 'user').at(-1)?.content ?? '';
  const query = [question.length < 80 ? before.slice(0, 300) : '', question, ...attachments.map(({ text }) => text.slice(0, 300))].filter(Boolean).join('\n');

  const ask = async (scale: number) => {
    const known = await context(query, Math.floor((attachments.length ? 0.6 : 1) * scale * BUDGET.context));
    const now = new Date().toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: env.appTimezone });
    const completion = await complete([
      { role: 'system', content: prompt },
      { role: 'system', content: `It is ${now}.\n\n${known.text}` },
      ...recentMessages(withoutRepeats(earlier, question), sender, scale * BUDGET.chat),
      { role: 'user', content: withFiles(question, attachments, sender, scale * BUDGET.attachments) },
    ], { schema, plainNote: PLAIN_NOTE, lastNote: reader, effort, maxTokens, signal });
    return { ...completion, data: withoutOrder(completion.data), documentNames: known.documentNames };
  };

  const { data, text: plain, documentNames } = await ask(1).catch((error) => {
    // Some languages need several times more tokens for the same number of characters
    if (error instanceof RangeError) return ask(0.4);
    throw error;
  }).catch((error) => {
    if (error instanceof RangeError) throw new ChatProblem('This is too much to read at once. Please send a shorter message or fewer files.', 413);
    throw error;
  });

  const text = tidy(data ? String(data.answer ?? '') : plain);
  if (!text) throw new ChatProblem('The answer came back empty. Please ask again.');
  // A document also counts as used when the answer names it: not every model can fill in the list
  const sources = [...strings(data?.recordsUsed, 10), text].join('\n');
  return {
    text,
    title: typeof data?.title === 'string' ? plainSigns(data.title).trim().replace(/^["']|["'.]$/g, '') : undefined,
    followUps: strings(data?.followUps, 3).filter((item) => isLatin(item) === isLatin(text)),
    recordsUsed: [...new Set(documentNames)].filter((name) => names(sources, name)).slice(0, 5),
    fields: data ?? {},
  };
}
