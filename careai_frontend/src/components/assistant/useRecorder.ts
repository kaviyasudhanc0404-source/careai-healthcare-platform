import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api';

export type RecorderState = 'off' | 'starting' | 'listening' | 'writing';

/** Longest recording, in seconds. It is turned into text then, never thrown away. */
export const MAX_SECONDS = 120;
/** Louder than this (0 to 1) counts as speaking */
export const SPEAKING = 0.06;
const FORMATS = ['audio/webm', 'audio/mp4', 'audio/ogg'];

const problemText = (error: unknown) => {
  const name = (error as DOMException)?.name;
  if (name === 'NotAllowedError') return ['The microphone is blocked', 'Allow it in the site settings next to the address bar, then try again.'];
  if (name === 'NotFoundError') return ['No microphone was found', 'Connect one, or type your question.'];
  if (name === 'NotReadableError') return ['The microphone is in use', 'Close the other app that uses it, then try again.'];
  return ['The microphone did not start', 'Try again, or type your question.'];
};

/**
 * Records speech until the person says it is done, and turns it into text on the server.
 * The browser's own recogniser is not used: it stops by itself at every pause and is missing in some browsers.
 */
export function useRecorder(onText: (text: string) => void) {
  const [state, setState] = useState<RecorderState>('off');
  const callback = useRef(onText);
  callback.current = onText;
  /** Loudness right now, 0 to 1; read by the moving bars */
  const level = useRef<() => number>(() => 0);
  /** Everything that must be closed for the running recording */
  const session = useRef<{ recorder: MediaRecorder; close: () => void } | null>(null);
  const attempt = useRef(0);

  const cancel = useCallback(() => {
    attempt.current++;
    session.current?.close();
    session.current = null;
    setState('off');
  }, []);
  useEffect(() => cancel, [cancel]);

  const start = async () => {
    const current = ++attempt.current;
    setState('starting');
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch (error) {
      if (current !== attempt.current) return;
      const [title, description] = problemText(error);
      toast.error(title, { description });
      return setState('off');
    }
    if (current !== attempt.current) return stream.getTracks().forEach((track) => track.stop());

    const audio = new AudioContext();
    const analyser = audio.createAnalyser();
    analyser.fftSize = 1024;
    audio.createMediaStreamSource(stream).connect(analyser);
    const wave = new Uint8Array(analyser.fftSize);
    let loudest = 0;
    const measure = () => {
      analyser.getByteTimeDomainData(wave);
      const loudness = Math.sqrt(wave.reduce((sum, value) => sum + ((value - 128) / 128) ** 2, 0) / wave.length);
      const now = Math.min(1, loudness * 5);
      loudest = Math.max(loudest, now);
      return now;
    };
    level.current = measure;
    // Keeps listening for speech even when the page is not drawn
    const listener = setInterval(measure, 100);

    const recorder = new MediaRecorder(stream, { mimeType: FORMATS.find((format) => MediaRecorder.isTypeSupported(format)) });
    const parts: Blob[] = [];
    recorder.ondataavailable = ({ data }) => { if (data.size) parts.push(data); };
    const close = () => {
      clearInterval(listener);
      clearTimeout(limit);
      level.current = () => 0;
      if (recorder.state !== 'inactive') recorder.stop();
      stream.getTracks().forEach((track) => track.stop());
      void audio.close();
    };
    recorder.onstop = async () => {
      if (current !== attempt.current) return; // cancelled
      close();
      session.current = null;
      if (loudest < SPEAKING) {
        toast.error("I didn't hear anything", { description: 'Check that the right microphone is on, then try again.' });
        return setState('off');
      }
      setState('writing');
      const type = recorder.mimeType.split(';')[0] || FORMATS[0];
      try {
        const body = new FormData();
        body.append('file', new File(parts, `speech.${type.split('/')[1]}`, { type }));
        const { text } = await apiFetch<{ text: string }>('/api/rag/transcribe', { method: 'POST', body });
        if (current !== attempt.current) return;
        if (text) callback.current(text);
        else toast.error('No words were recognised', { description: 'Speak a little closer to the microphone.' });
      } catch (error) {
        if (current !== attempt.current) return;
        toast.error('Your voice was not turned into text', { description: (error as Error).message });
      }
      setState('off');
    };
    // Unplugged, or taken away in the browser settings: keep what was said so far
    stream.getAudioTracks()[0].onended = () => { if (recorder.state !== 'inactive') recorder.stop(); };
    const limit = setTimeout(() => { if (recorder.state !== 'inactive') recorder.stop(); }, MAX_SECONDS * 1000);
    session.current = { recorder, close };
    recorder.start(1000);
    setState('listening');
  };

  const finish = () => {
    const recorder = session.current?.recorder;
    if (recorder && recorder.state !== 'inactive') recorder.stop();
  };

  const supported = typeof MediaRecorder !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);
  return { supported, state, level, start, finish, cancel };
}
