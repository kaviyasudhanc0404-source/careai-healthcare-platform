import mongoose from 'mongoose';
import { env, mlServiceHeaders } from '../config/env.js';
import { buildFileKey, deleteFile, isB2Configured, uploadFile } from '../lib/b2Storage.js';
import { ChatProblem } from '../lib/chatProblem.js';
import type { IChatAttachment } from '../models/ChatSession.js';

const NOT_NOW = 'Files cannot be read right now. Please try again in a minute, or ask without the file.';

interface IncomingFile { buffer: Buffer; mimetype: string; originalname: string; size: number }

/** Text of a photo, PDF, Word or text file, read by the ML service */
export async function readFileText(file: Pick<IncomingFile, 'buffer' | 'mimetype' | 'originalname'>, signal?: AbortSignal): Promise<string> {
  const body = new FormData();
  body.append('file', new Blob([new Uint8Array(file.buffer)], { type: file.mimetype }), file.originalname);
  // fetch writes the multipart Content-Type itself
  const { 'Content-Type': _json, ...headers } = mlServiceHeaders();
  const limit = AbortSignal.timeout(90_000);
  let response: Response;
  try {
    response = await fetch(`${env.mlServiceUrl}/read-file`, { method: 'POST', headers, body, signal: signal ? AbortSignal.any([signal, limit]) : limit });
  } catch (error) {
    if (signal?.aborted) throw error;
    console.error('File reading service not reachable:', error);
    throw new ChatProblem(NOT_NOW);
  }
  const answer = (await response.json().catch(() => ({}))) as { text?: string; error?: string };
  if (response.ok && answer.text) return answer.text;
  if (response.status === 422) throw new ChatProblem(`${file.originalname}: ${answer.error}`, 422);
  console.error('File was not read:', response.status, answer.error);
  throw new ChatProblem(NOT_NOW);
}

/** Reads the files one after another: together they would go over the vision model's limit per minute */
export async function readAttachments(files: IncomingFile[], signal?: AbortSignal): Promise<IChatAttachment[]> {
  const attachments: IChatAttachment[] = [];
  for (const file of files) {
    attachments.push({
      id: new mongoose.Types.ObjectId().toString(),
      fileName: file.originalname.slice(0, 200) || 'file',
      mimeType: file.mimetype,
      size: file.size,
      text: await readFileText(file, signal),
    });
  }
  return attachments;
}

/** Keeps the originals in private storage. The chat goes on without them when storage does not work. */
export async function storeAttachments(userId: string, files: IncomingFile[], attachments: IChatAttachment[]): Promise<void> {
  if (!isB2Configured()) return;
  await Promise.all(attachments.map(async (attachment, i) => {
    const key = buildFileKey(userId, 'chat', attachment.id, attachment.mimeType);
    try {
      await uploadFile(key, files[i].buffer, attachment.mimeType, attachment.fileName);
      attachment.fileKey = key;
    } catch (error) {
      console.error('Chat file was not stored:', error);
    }
  }));
}

export const deleteAttachments = (attachments: IChatAttachment[]) =>
  Promise.all(attachments.flatMap(({ fileKey }) => (fileKey ? [deleteFile(fileKey)] : [])));
