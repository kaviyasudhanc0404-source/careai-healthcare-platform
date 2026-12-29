import Groq, { APIError, toFile } from 'groq-sdk';
import type { ChatCompletionMessageParam } from 'groq-sdk/resources/chat/completions.js';
import { env } from '../config/env.js';
import { ChatProblem } from '../lib/chatProblem.js';

let client: Groq | null = null;

function getClient(): Groq {
  if (!env.groqApiKey) throw new ChatProblem('The assistant is not set up yet. Please try again later.');
  // Retrying is done below, with the next model, instead of waiting for the same one
  return (client ??= new Groq({ apiKey: env.groqApiKey, maxRetries: 0, timeout: 45_000 }));
}

/** Tried in order. Every model has its own limits on Groq, so a busy one does not stop the chat. */
const MODELS = [...new Set([env.groqChatModel, env.groqModel, env.groqBackupModel])];
const isGptOss = (model: string) => model.startsWith('openai/gpt-oss');

const JSON_NOTE = 'Reply with one JSON object that follows the schema, and nothing outside it.';
/** The models copy the shape of their earlier answers. After plain text they write plain text again, and Groq refuses it. */
const inShape = (message: ChatCompletionMessageParam) => (message.role === 'assistant' ? { ...message, content: JSON.stringify({ answer: message.content }) } : message);

/** What the model wrote when Groq refused it for not being valid JSON */
const refusedText = (error: unknown) => (error instanceof APIError ? (error.error as { error?: { failed_generation?: string } } | undefined)?.error?.failed_generation?.trim() : '') || '';
/** Names of schema fields: they are not for the reader */
const LISTS_FIELDS = /records?\W*used|follow\W*ups\b|medicine\W*check|causes\W*complaint|^\W*(?:[a-z]_)?(language|urgency|specialist|conflicts|related|medicines|everyday)\W*:/im;
/** Groq keeps nothing of a JSON answer that got too long; it sends this sentence in its place */
const TOO_LONG = 'max completion tokens reached';

/** Seconds until a model takes questions again; on the free plan this can be hours. The headers are a plain object, whatever the SDK's types say. */
const waitOf = (error: unknown) => (error instanceof APIError && error.status === 429 ? Number((error.headers as unknown as Record<string, string> | undefined)?.['retry-after']) || 60 : Infinity);

function busyMessage(seconds: number): string {
  if (seconds === Infinity) return 'Nalan cannot answer right now. Please try again in a minute.';
  const minutes = Math.ceil(seconds / 60);
  if (minutes <= 2) return 'A lot of people are asking right now. Please try again in a minute.';
  return `Nalan has answered as many questions as it can for now. Please try again in about ${minutes < 90 ? `${minutes} minutes` : `${Math.round(minutes / 60)} hours`}.`;
}

/** Without the half sentence or table row at the end of an answer that was cut off */
const withoutLooseEnd = (text: string) => text.replace(/[^\n.!?।|]*$/, '').trim() || text;

const parse = (text: string): Record<string, unknown> | null => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

export interface Completion {
  /** The answer as the schema describes it; null when the model could only write plain text */
  data: Record<string, unknown> | null;
  text: string;
}

/** One answer that follows `schema`, from the first model that can give it */
export async function complete(
  messages: ChatCompletionMessageParam[],
  { schema, plainNote, lastNote, effort, maxTokens, signal }: { schema: Record<string, unknown>; plainNote: string; lastNote?: string; effort: 'low' | 'medium'; maxTokens: number; signal?: AbortSignal },
): Promise<Completion> {
  let requestTooLong = false;
  let answerTooLong = false;
  let wait = Infinity;
  for (const model of MODELS) {
    // Only the gpt-oss models follow a strict schema reliably; others write the answer as plain text
    const structured = isGptOss(model) && !answerTooLong;
    const note = structured ? JSON_NOTE : `${plainNote}${answerTooLong ? ' Keep it under 300 words.' : ''}`;
    const last = [lastNote, note].filter(Boolean).join('\n\n');
    try {
      const { choices: [choice] } = await getClient().chat.completions.create({
        model,
        messages: [...(structured ? messages.map(inShape) : messages), { role: 'system', content: last }],
        temperature: 0.3,
        max_completion_tokens: maxTokens,
        reasoning_effort: isGptOss(model) ? effort : 'none',
        ...(structured && { response_format: { type: 'json_schema' as const, json_schema: { name: 'answer', strict: true, schema } } }),
      }, { signal, timeout: 20_000 }); // an answer takes about three seconds; a stuck one is given to the next model
      const text = choice?.message?.content?.trim();
      if (!text) continue;
      if (!structured) return { data: null, text: choice.finish_reason === 'length' ? withoutLooseEnd(text) : text };
      const data = parse(text);
      if (data) return { data, text };
      console.error(`Groq ${model} sent broken JSON`);
    } catch (error) {
      if (signal?.aborted || error instanceof ChatProblem) throw error;
      const written = refusedText(error);
      if (written.startsWith(TOO_LONG)) answerTooLong = true;
      // Still a good answer when it is plain text and nothing else
      else if (written && !written.startsWith('{') && !LISTS_FIELDS.test(written)) return { data: null, text: written };
      requestTooLong ||= error instanceof APIError && error.status === 413;
      wait = Math.min(wait, waitOf(error));
      console.error(`Groq ${model} did not answer:`, error instanceof APIError ? `${error.status} ${error.message.slice(0, 300)}` : error);
    }
  }
  if (requestTooLong) throw new RangeError('The request is too long for every model');
  throw new ChatProblem(busyMessage(wait));
}

/** Shows Whisper the vocabulary and the style of writing */
const SPEECH = {
  patient: 'A patient describes symptoms: fever, headache, blood pressure, paracetamol, diabetes, skin rash.',
  doctor: 'A doctor asks a clinical question: differential diagnosis, HbA1c, eGFR, metformin 500 mg twice daily, hypertension, contraindications.',
};

/** Speech to text with Whisper */
export async function transcribe(audio: Buffer, mimeType: string, speaker: keyof typeof SPEECH): Promise<string> {
  const extension = mimeType.split('/')[1]?.replace('x-m4a', 'm4a') || 'webm';
  try {
    const { text } = await getClient().audio.transcriptions.create({
      file: await toFile(audio, `speech.${extension}`, { type: mimeType }),
      model: 'whisper-large-v3-turbo',
      temperature: 0,
      prompt: SPEECH[speaker],
    });
    return text.trim();
  } catch (error) {
    console.error('Whisper did not answer:', error instanceof Error ? error.message : error);
    throw new ChatProblem('Your voice could not be turned into text right now. Please type instead, or try again in a minute.');
  }
}
