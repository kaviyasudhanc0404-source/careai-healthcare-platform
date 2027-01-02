import React, { ReactNode, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { openPrivateFile } from '@/lib/files';
import { Copy, RefreshCw } from '@/components/icons';
import { NalanMark } from '@/components/brand/Logo';
import { Button } from '@/components/ui/button';
import FileCard from './FileCard';
import RichText from './RichText';
import type { ChatMessage } from './useAssistant';

/** Reveals text a few words at a time, at a pace that never takes longer than about four seconds */
function useReveal(text: string, active: boolean, onDone: () => void) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(active ? 0 : text.length);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    if (!active) return setShown(text.length);
    if (reduced) return done.current();
    const perTick = Math.max(3, Math.ceil(text.length / 130));
    let position = 0;
    const timer = setInterval(() => {
      position += perTick;
      setShown(position);
      if (position >= text.length) {
        clearInterval(timer);
        done.current();
      }
    }, 30);
    return () => clearInterval(timer);
  }, [active, reduced, text]);

  if (shown >= text.length) return text;
  // Stop at a word boundary; a table grows by whole rows; never show half of a **bold** marker
  let partial = text.slice(0, shown).replace(/\S*$/, '');
  if (/^\s*\|/.test(partial.slice(partial.lastIndexOf('\n') + 1))) partial = partial.slice(0, partial.lastIndexOf('\n') + 1);
  // A heading row alone is not a table yet
  partial = partial.replace(/(^|\n)\|[^\n]*\n?$/, (row, start, at) => (/\|\s*\n?$/.test(partial.slice(0, at)) ? row : start));
  return (partial.match(/\*\*/g)?.length ?? 0) % 2 ? `${partial.trimEnd()}**` : partial;
}

/** Markdown signs mean nothing in another app */
const plain = (text: string) => text.replace(/\*\*|^#{1,6}\s+/gm, '').replace(/<br\s*\/?>/gi, ' ');

interface MessageRowProps<Extras> {
  message: ChatMessage<Extras>;
  /** API path of the files sent in this conversation */
  filesPath?: string;
  onSettled: (id: string) => void;
  onRetry: (message: ChatMessage<Extras>) => void;
  renderExtras: (extras: Extras) => ReactNode;
}

export function MessageRow<Extras>({ message, filesPath, onSettled, onRetry, renderExtras }: MessageRowProps<Extras>) {
  const writing = Boolean(message.fresh);
  const text = useReveal(message.text, writing, () => onSettled(message.id));

  if (message.from === 'user') {
    return (
      <motion.div initial={{ opacity: 0, y: 12, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} className="ml-auto flex w-fit max-w-[85%] origin-bottom-right flex-col items-end gap-2">
        {/* By position: a file gets its final id with the answer, and must not fade in again */}
        {message.files?.map((file, i) => (
          <FileCard key={i} file={file} onOpen={file.hasFile && filesPath ? () => openPrivateFile(`${filesPath}/${file.id}`) : undefined} />
        ))}
        {message.text && <div className="whitespace-pre-wrap break-words rounded-[1.6rem] rounded-br-md bg-primary px-5 py-3 leading-relaxed text-primary-foreground">{message.text}</div>}
        {message.problem ? (
          <div role="alert" className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 text-right text-sm text-destructive">
            {message.problem}
            <Button type="button" variant="outline" size="sm" onClick={() => onRetry(message)}><RefreshCw />Ask again</Button>
          </div>
        ) : <MessageTime at={message.at} />}
      </motion.div>
    );
  }

  const copy = () => navigator.clipboard.writeText(plain(message.text)).then(() => toast.success('Answer copied'), () => toast.error('Could not copy'));

  return (
    <div className="flex gap-3 max-sm:flex-col sm:gap-4">
      <NalanMark state={writing ? 'writing' : 'still'} className="-mt-0.5 h-9 w-9 shrink-0 sm:h-11 sm:w-11" />
      <div className="min-w-0 sm:flex-1" aria-busy={writing}>
        <RichText text={text} writing={writing} />
        {!writing && (
          <div className="animate-fade-up">
            {message.extras && <div className="mt-4 space-y-3 empty:hidden">{renderExtras(message.extras)}</div>}
            <div className="mt-2 flex items-center gap-1">
              <MessageTime at={message.at} />
              <button type="button" onClick={copy} aria-label="Copy answer" title="Copy" className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground">
                <Copy className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const MessageTime: React.FC<{ at: Date; className?: string }> = ({ at, className }) => (
  <time className={cn('text-xs text-muted-foreground', className)}>{format(at, 'h:mm a')}</time>
);

/** Nalan at work, with what it is doing */
export const Thinking: React.FC<{ steps: string[] }> = ({ steps }) => {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setStep((s) => Math.min(s + 1, steps.length - 1)), 2600);
    return () => clearInterval(timer);
  }, [steps.length]);

  return (
    <motion.div role="status" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex items-center gap-3 sm:gap-4">
      <NalanMark state="thinking" className="h-9 w-9 shrink-0 sm:h-11 sm:w-11" />
      <AnimatePresence mode="wait">
        <motion.span key={step} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }} className="shimmer-text font-medium">
          {steps[step]}
        </motion.span>
      </AnimatePresence>
    </motion.div>
  );
};
