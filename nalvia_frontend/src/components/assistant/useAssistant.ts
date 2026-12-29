import { useCallback, useEffect, useRef, useState } from 'react';
import { format, isToday, isYesterday } from 'date-fns';
import { toast } from 'sonner';
import { useLoad } from '@/hooks/useLoad';
import { useWakeMlService } from '@/hooks/useWakeMlService';
import { ApiError, apiFetch } from '@/lib/api';

export interface ChatSession {
  _id: string;
  title: string;
  updatedAt: string;
  /** Doctors: the patient it is about; missing in a general conversation */
  patient?: { id: string; name: string; avatar?: string };
}

/** When the last question was asked; two conversations of today differ by the time */
export const lastUsed = ({ updatedAt }: ChatSession) => {
  const date = new Date(updatedAt);
  return isToday(date) ? `Today, ${format(date, 'h:mm a')}` : isYesterday(date) ? 'Yesterday' : format(date, 'd MMM yyyy');
};

/** A file in the chat: chosen on this device just now (`file`), or saved with an earlier message */
export interface ChatFile {
  id: string;
  fileName: string;
  mimeType: string;
  size: number;
  hasFile?: boolean;
  file?: File;
}

/** `Extras` is what each portal shows under an answer (doctors, documents used...) */
export interface ChatMessage<Extras> {
  id: string;
  from: 'user' | 'assistant';
  text: string;
  at: Date;
  files?: ChatFile[];
  extras?: Extras;
  /** Questions to ask next */
  followUps?: string[];
  /** Why this question has no answer; it can be sent again */
  problem?: string;
  /** Just arrived: revealed word by word */
  fresh?: boolean;
}

interface SavedMessage { role: string; content: string; timestamp: string; attachments?: ChatFile[]; followUps?: string[] }

export interface AssistantConfig<Extras> {
  /** API prefix, e.g. /api/rag */
  api: string;
  /** Where the last open conversation is noted: localStorage keeps it, sessionStorage forgets it with the tab */
  storage: Storage;
  storageKey: string;
  /** Picks the extras out of a saved message */
  // Each assistant saves its own fields, so the reader decides what it expects
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  readExtras: (message: any) => Extras;
  /** More fields for a question, e.g. the patient a new conversation is about */
  requestBody?: () => Record<string, unknown>;
  onOpen?: (session: ChatSession) => void;
  onReset?: () => void;
}

let counter = 0;
const newId = () => `m${Date.now()}-${counter++}`;

/** Sessions, messages and sending for one assistant */
export function useAssistant<Extras>(config: AssistantConfig<Extras>) {
  const configRef = useRef(config);
  configRef.current = config;
  const { api, storage, storageKey } = config;
  useWakeMlService();

  const { data: history, setData: setHistory, failed: historyFailed, reload: refreshSessions } = useLoad<{ sessions: ChatSession[] }>(`${api}/sessions`);
  /** The conversation on the screen; null until its first answer is saved */
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage<Extras>[]>([]);
  const [thinking, setThinking] = useState(false);
  // A link such as ?chat=<id> opens that conversation, otherwise the last one opens again
  const [wanted] = useState(() => new URLSearchParams(window.location.search).get('chat') || storage.getItem(storageKey));
  const [opening, setOpening] = useState(Boolean(wanted));
  const request = useRef<AbortController | null>(null);
  /** An answer that arrives after the person moved to another chat is saved there, but not shown here */
  const conversation = useRef(0);

  const remember = useCallback((id: string | null) => {
    setSessionId(id);
    if (id) storage.setItem(storageKey, id);
    else storage.removeItem(storageKey);
  }, [storage, storageKey]);

  const read = useCallback((raw: SavedMessage): ChatMessage<Extras> => ({
    id: newId(),
    from: raw.role === 'user' ? 'user' : 'assistant',
    text: raw.content,
    at: new Date(raw.timestamp),
    files: raw.attachments,
    followUps: raw.followUps,
    extras: configRef.current.readExtras(raw),
  }), []);

  const startNew = useCallback(() => {
    conversation.current++;
    setMessages([]);
    setThinking(false);
    setOpening(false);
    remember(null);
    configRef.current.onReset?.();
  }, [remember]);

  const openSession = useCallback(async (id: string) => {
    const current = ++conversation.current;
    setOpening(true);
    setThinking(false);
    try {
      const { session } = await apiFetch<{ session: ChatSession & { messages: SavedMessage[] } }>(`${api}/sessions/${id}`);
      if (current !== conversation.current) return;
      setMessages(session.messages.map(read));
      remember(id);
      configRef.current.onOpen?.(session);
    } catch (error) {
      // e.g. the chat was deleted on another device
      console.error('Could not open chat:', error);
      if (current !== conversation.current) return;
      if (error instanceof ApiError && error.status === 404) return startNew();
      toast.error('This conversation did not open', { description: (error as Error).message });
    } finally {
      if (current === conversation.current) setOpening(false);
    }
  }, [api, read, remember, startNew]);

  useEffect(() => {
    if (!wanted) return;
    // The link counts once: after a reload the last conversation opens
    window.history.replaceState(window.history.state, '', window.location.pathname);
    openSession(wanted);
  }, [wanted, openSession]);

  const send = async (text: string, files: File[] = []) => {
    const question = text.trim();
    if ((!question && !files.length) || thinking || opening) return;
    const current = conversation.current;
    const asked = newId();
    const here = () => current === conversation.current;
    const update = (change: (message: ChatMessage<Extras>) => Partial<ChatMessage<Extras>>) =>
      setMessages((prev) => prev.map((message) => (message.id === asked ? { ...message, ...change(message) } : message)));

    setMessages((prev) => [...prev.map((message) => (message.fresh ? { ...message, fresh: false } : message)), {
      id: asked, from: 'user', text: question, at: new Date(),
      files: files.map((file) => ({ id: newId(), fileName: file.name, mimeType: file.type, size: file.size, file })),
    }]);
    setThinking(true);
    const controller = new AbortController();
    request.current = controller;
    try {
      const fields = { message: question, sessionId, ...configRef.current.requestBody?.() };
      let body: string | FormData = JSON.stringify(fields);
      if (files.length) {
        body = new FormData();
        for (const [name, value] of Object.entries(fields)) if (value) body.append(name, String(value));
        for (const file of files) body.append('files', file);
      }
      const answer = await apiFetch<{ sessionId: string; files: ChatFile[]; reply: SavedMessage }>(`${api}/chat`, { method: 'POST', body, signal: controller.signal });
      refreshSessions();
      if (!here()) return;
      // From now on the files open from storage
      update((message) => ({ files: message.files?.map((file, i) => ({ ...file, ...answer.files[i] })) }));
      setMessages((prev) => [...prev, { ...read(answer.reply), fresh: true }]);
      remember(answer.sessionId);
    } catch (error) {
      if (!here()) return;
      console.error('Assistant request failed:', error);
      const problem = controller.signal.aborted ? 'You stopped this question.' : (error as Error).message;
      // Deleted on another device: asking again starts a new conversation
      if (error instanceof ApiError && error.status === 404) remember(null);
      update(() => ({ problem }));
    } finally {
      if (here()) setThinking(false);
    }
  };

  /** Stops waiting for the answer */
  const stop = () => request.current?.abort();

  /** Sends a question again that got no answer */
  const retry = (message: ChatMessage<Extras>) => {
    setMessages((prev) => prev.filter(({ id }) => id !== message.id));
    send(message.text, message.files?.flatMap(({ file }) => file ?? []));
  };

  const changeHistory = (change: (sessions: ChatSession[]) => ChatSession[]) => setHistory((prev) => prev && { sessions: change(prev.sessions) });

  const rename = async (id: string, title: string) => {
    const next = title.trim();
    if (!next) return;
    try {
      await apiFetch(`${api}/sessions/${id}`, { method: 'PATCH', body: JSON.stringify({ title: next }) });
      changeHistory((prev) => prev.map((s) => (s._id === id ? { ...s, title: next } : s)));
    } catch (error) {
      toast.error((error as Error).message || 'Could not rename this chat');
    }
  };

  const remove = async (id: string) => {
    try {
      await apiFetch(`${api}/sessions/${id}`, { method: 'DELETE' });
      changeHistory((prev) => prev.filter((s) => s._id !== id));
      if (sessionId === id) startNew();
    } catch (error) {
      toast.error((error as Error).message || 'Could not delete this chat');
    }
  };

  /** A message finished its reveal animation */
  const settle = useCallback((id: string) => setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, fresh: false } : m))), []);

  return {
    sessions: history?.sessions ?? [], historyFailed, refreshSessions,
    sessionId, messages, thinking, opening,
    /** API path of the files sent in this conversation */
    filesPath: sessionId ? `${api}/sessions/${sessionId}/files` : undefined,
    send, stop, retry, startNew, openSession, rename, remove, settle,
  };
}
