import { Request, Response, Router } from 'express';
import { isValidObjectId, type Model, type UpdateQuery } from 'mongoose';
import { getSignedFileUrl } from '../lib/b2Storage.js';
import { ChatProblem } from '../lib/chatProblem.js';
import { tooMany } from '../lib/rateLimit.js';
import { manyFilesUpload } from '../middleware/upload.js';
import type { IChatAttachment, IChatMessage, IConversation } from '../models/ChatSession.js';
import type { Turn } from '../services/assistant.js';
import { deleteAttachments, readAttachments, storeAttachments } from '../services/chatFiles.js';

/** Conversations with Nalan: list, open, rename, delete, files and asking. The same for patients and doctors. */

export const READABLE_TYPES = [
  'image/jpeg', 'image/png', 'image/webp',
  'application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain',
];
const MAX_MESSAGE = 4_000;
const chatFiles = manyFilesUpload({ maxMB: 10, maxFiles: 3, types: READABLE_TYPES });

const titleOf = (text: string) => (text.length > 60 ? `${text.slice(0, 60).replace(/\s+\S*$/, '')}...` : text);
const notFound = (res: Response) => res.status(404).json({ message: 'This conversation no longer exists' });

/** The text read from a file and its place in storage stay on the server */
const publicFile = ({ id, fileName, mimeType, size, fileKey }: IChatAttachment) => ({ id, fileName, mimeType, size, hasFile: Boolean(fileKey) });
const publicMessage = ({ role, content, timestamp, attachments, doctorRecommendations, urgency, conditions, followUps, recordsUsed }: IChatMessage) =>
  ({ role, content, timestamp, attachments: attachments?.map(publicFile), doctorRecommendations, urgency, conditions, followUps, recordsUsed });

/** Runs a route and turns every failure into a message the chat can show */
export const route = (work: (req: Request, res: Response) => Promise<unknown>) => async (req: Request, res: Response) => {
  try {
    await work(req, res);
  } catch (error) {
    if (res.headersSent || res.destroyed) return; // the person pressed stop or left
    if (error instanceof ChatProblem) return res.status(error.status).json({ message: error.message });
    console.error(`${req.method} ${req.originalUrl} failed:`, error);
    res.status(500).json({ message: 'Something went wrong. Please try again.' });
  }
};

interface ChatRoutes<Session extends IConversation> {
  sessions: Model<Session>;
  /** Marks the conversations of the person who is signed in */
  owner: (req: Request, res: Response) => Record<string, unknown>;
  /** Asked for the person when only files were sent */
  filesOnly: string;
  /** More about conversations for the browser, by conversation id */
  describe?: (sessions: Session[]) => Promise<Map<string, object>>;
  /** `start` is saved with a new conversation */
  answer: (request: { req: Request; res: Response; saved: Session | null; turn: Turn }) => Promise<{ reply: Omit<IChatMessage, 'role' | 'timestamp'>; title?: string; start?: object }>;
}

export function addChatRoutes<Session extends IConversation>(router: Router, { sessions, owner, filesOnly, describe, answer }: ChatRoutes<Session>) {
  const find = (req: Request, res: Response, id: unknown): Promise<Session | null> =>
    typeof id === 'string' && isValidObjectId(id) ? sessions.findOne({ _id: id, ...owner(req, res), isActive: true }).exec() : Promise.resolve(null);
  const more = async (found: Session[]) => (await describe?.(found)) ?? new Map<string, object>();

  router.get('/sessions', route(async (req, res) => {
    const found = await sessions.find({ ...owner(req, res), isActive: true }).select('-messages').sort({ updatedAt: -1 }).limit(200);
    const details = await more(found);
    res.json({ sessions: found.map(({ id, title, updatedAt }) => ({ _id: id, title, updatedAt, ...details.get(id) })) });
  }));

  router.get('/sessions/:sessionId', route(async (req, res) => {
    const session = await find(req, res, req.params.sessionId);
    if (!session) return notFound(res);
    const { id, title, updatedAt } = session;
    res.json({ session: { _id: id, title, updatedAt, ...(await more([session])).get(id), messages: session.toObject().messages.map(publicMessage) } });
  }));

  router.patch('/sessions/:sessionId', route(async (req, res) => {
    const title = typeof req.body.title === 'string' ? req.body.title.trim().slice(0, 100) : '';
    if (!title) return res.status(400).json({ message: 'Title is required' });
    const session = await find(req, res, req.params.sessionId);
    if (!session) return notFound(res);
    // Renaming is not a new message, so the chat keeps its place in the list
    await sessions.updateOne({ _id: session._id }, { title }, { timestamps: false });
    res.json({ session: { _id: session.id, title } });
  }));

  /** Deletes the conversation and the files sent in it for good */
  router.delete('/sessions/:sessionId', route(async (req, res) => {
    const session = await find(req, res, req.params.sessionId);
    if (!session) return notFound(res);
    await deleteAttachments(session.messages.flatMap(({ attachments }) => attachments ?? []));
    await session.deleteOne();
    res.json({ message: 'Conversation deleted' });
  }));

  /** Link to a file sent in a chat; it works for five minutes */
  router.get('/sessions/:sessionId/files/:fileId', route(async (req, res) => {
    const session = await find(req, res, req.params.sessionId);
    const file = session?.messages.flatMap(({ attachments }) => attachments ?? []).find(({ id }) => id === req.params.fileId);
    if (!file?.fileKey) return res.status(404).json({ message: 'This file is no longer stored' });
    res.json({ url: await getSignedFileUrl(file.fileKey, file.fileName) });
  }));

  /** JSON { message, sessionId? }, or multipart with the same fields and up to three "files" */
  router.post('/chat', chatFiles, route(async (req, res) => {
    const userId = req.auth!.userId;
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    const message = typeof req.body.message === 'string' ? req.body.message.trim() : '';
    if (!message && !files.length) return res.status(400).json({ message: 'Write a message first' });
    if (message.length > MAX_MESSAGE) return res.status(400).json({ message: `Please keep a message under ${MAX_MESSAGE} characters` });
    if (tooMany(`chat:${userId}`, 12, 1)) return res.status(429).json({ message: 'That was fast. Please wait a minute before the next question.' });

    const saved = await find(req, res, req.body.sessionId);
    if (req.body.sessionId && !saved) return notFound(res);

    // Pressing stop closes the connection; then nothing more is worked out or saved
    const stopped = new AbortController();
    res.on('close', () => { if (!res.writableEnded) stopped.abort(); });
    const { signal } = stopped;

    const askedAt = new Date();
    const question = message || filesOnly;
    const attachments = await readAttachments(files, signal);
    // The originals are stored while the answer is written, and removed again when the answer is not saved
    const stored = storeAttachments(userId, files, attachments);
    let kept = false;
    try {
      const { reply, title, start } = await answer({ req, res, saved, turn: { sessionId: saved?.id, earlier: saved?.toObject().messages ?? [], question, attachments, signal } });
      await stored;
      if (signal.aborted) return;

      const answered: IChatMessage = { role: 'assistant', timestamp: new Date(), ...reply };
      const messages: IChatMessage[] = [{ role: 'user', content: question, timestamp: askedAt, ...(attachments.length && { attachments }) }, answered];
      const session = saved
        ? await sessions.findByIdAndUpdate(saved._id, { $push: { messages: { $each: messages } } } as UpdateQuery<Session>).select('_id')
        : await sessions.create({ ...owner(req, res), ...start, title: title || titleOf(message || files[0].originalname), messages });
      if (!session) return notFound(res); // deleted in another window while the answer was written
      kept = true;
      res.json({ sessionId: session.id, files: attachments.map(publicFile), reply: publicMessage(answered) });
    } finally {
      await stored;
      if (!kept) await deleteAttachments(attachments).catch((error) => console.error('Unused chat files were not deleted:', error));
    }
  }));
}
