import React, { ReactNode, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { Paperclip, Send, Stop, Voice } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { ACCEPT, MAX_FILES, prepareFiles } from './chatFiles';
import { takeDraft } from './draft';
import FileCard from './FileCard';
import { useRecorder } from './useRecorder';
import VoiceBar from './VoiceBar';

const MAX_TEXT = 4000;

interface ComposerProps {
  onSend: (text: string, files: File[]) => void;
  onStop: () => void;
  /** An answer is being written */
  busy: boolean;
  /** Nothing can be sent yet */
  blocked: boolean;
  placeholder: string;
  disclaimer: string;
  /** The chat is in its bigger size, with larger letters */
  big: boolean;
  className?: string;
  /** Files chosen here or dropped anywhere on the chat */
  files: File[];
  /** Floats over the right end of the box */
  above?: ReactNode;
  onFiles: (change: (files: File[]) => File[]) => void;
}

/** Message box: text, files and voice */
const Composer: React.FC<ComposerProps> = ({ onSend, onStop, busy, blocked, placeholder, disclaimer, big, className, files, onFiles, above }) => {
  const [text, setText] = useState(takeDraft);
  const field = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const recorder = useRecorder((heard) => {
    setText((prev) => (prev.trim() ? `${prev.trimEnd()} ${heard}` : heard).slice(0, MAX_TEXT));
    requestAnimationFrame(() => field.current?.focus());
  });
  const speaking = recorder.state !== 'off';
  const ready = Boolean(text.trim() || files.length) && !blocked;

  // Grow with the text, up to about six lines
  useLayoutEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [text, speaking, big]);

  const cards = useMemo(() => files.map((file, i) => ({ id: `${i}-${file.name}-${file.lastModified}`, fileName: file.name, mimeType: file.type, size: file.size, file })), [files]);

  const add = async (chosen: File[]) => {
    const good = await prepareFiles(chosen, files.length);
    if (good.length) onFiles((prev) => [...prev, ...good].slice(0, MAX_FILES));
    field.current?.focus();
  };

  const paste = (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const pasted = [...event.clipboardData.files];
    const written = event.clipboardData.getData('text');
    // A long report becomes a file, because the box would cut it off
    if (!pasted.length && text.length + written.length > MAX_TEXT) pasted.push(new File([written], 'pasted-text.txt', { type: 'text/plain' }));
    if (!pasted.length) return;
    event.preventDefault();
    add(pasted);
  };

  const submit = () => {
    if (!ready || busy) return;
    onSend(text, files);
    setText('');
    onFiles(() => []);
  };

  return (
    <div className={cn('sticky bottom-[--chat-bottom] z-20 pt-6', className)}>
      <span aria-hidden="true" className="soft-backdrop pointer-events-none absolute -inset-x-4 bottom-[calc(var(--chat-bottom)*-1)] top-0 -z-10 bg-background sm:-inset-x-20" />
      {above && <div className="absolute -top-7 right-2">{above}</div>}
      <div className={cn('rounded-[1.9rem] border bg-card p-2 shadow-[0_18px_44px_-24px_hsl(var(--glow-1)/0.6)] transition-[border-color,box-shadow] focus-within:border-cobalt-400', (busy || speaking) && 'edge-light')}>
        {cards.length > 0 && !speaking && (
          <div className="flex flex-wrap gap-3 px-2 pb-3 pt-2">
            {cards.map((card, i) => <FileCard key={card.id} file={card} onRemove={() => onFiles((prev) => prev.filter((_, at) => at !== i))} />)}
          </div>
        )}
        {speaking ? <VoiceBar recorder={recorder} /> : (
          <div className="flex items-end gap-1">
            <input ref={picker} type="file" multiple accept={ACCEPT} className="hidden" aria-label="Choose files" onChange={(e) => { add([...(e.target.files ?? [])]); e.target.value = ''; }} />
            <Button type="button" variant="ghost" size="icon" onClick={() => picker.current?.click()} aria-label="Add a photo or document" title="Add a photo or document" className="shrink-0"><Paperclip /></Button>
            <textarea
              ref={field}
              rows={1}
              value={text}
              maxLength={MAX_TEXT}
              onChange={(e) => setText(e.target.value)}
              onPaste={paste}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  submit();
                }
              }}
              aria-label={placeholder}
              placeholder={files.length ? 'Ask something about it, or just send it' : placeholder}
              className="max-h-40 min-h-11 min-w-0 flex-1 resize-none bg-transparent px-1 py-2.5 leading-normal outline-none focus-visible:outline-none placeholder:truncate placeholder:text-muted-foreground"
            />
            {recorder.supported && (
              <Button type="button" variant="ghost" size="icon" onClick={recorder.start} aria-label="Speak instead of typing" title="Speak instead of typing" className="shrink-0 text-aqua-700 hover:bg-aqua-100"><Voice /></Button>
            )}
            {busy
              ? <Button type="button" size="icon" onClick={onStop} aria-label="Stop" title="Stop" className="shrink-0"><Stop /></Button>
              : <Button type="button" size="icon" onClick={submit} disabled={!ready} aria-label="Send" title="Send" className="shrink-0"><Send /></Button>}
          </div>
        )}
      </div>
      <p className="text-balance px-4 pb-2 pt-2 text-center text-xs text-muted-foreground">{disclaimer}</p>
    </div>
  );
};

export default Composer;
