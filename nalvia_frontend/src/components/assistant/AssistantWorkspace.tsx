import React, { ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { ChevronDown, History, Maximize2, Minimize2, Plus, Upload } from '@/components/icons';
import { BrandLoader } from '@/components/brand/Logo';
import { PersonAvatar } from '@/components/kit';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { MAX_FILES, prepareFiles } from './chatFiles';
import Composer from './Composer';
import { MessageRow, Thinking } from './Message';
import SessionList from './SessionList';
import type { useAssistant } from './useAssistant';
import { useBigChat } from './useBigChat';
import { useFollow } from './useFollow';
import { Chips } from './Welcome';

interface AssistantWorkspaceProps<Extras> {
  assistant: ReturnType<typeof useAssistant<Extras>>;
  /** The screen before the first question; `ask` sends an example */
  welcome: (ask: (text: string) => void) => ReactNode;
  /** Shown one after another while waiting for the answer */
  thinkingSteps: string[];
  placeholder: string;
  disclaimer: string;
  /** Whom the conversation is about; `note` takes the place of the conversation's title */
  person?: { name: string; avatar?: string; note?: string } | null;
  /** Extra controls in the chat's bar; `begin` clears the screen for a new conversation */
  tools?: (begin: () => void) => ReactNode;
  renderExtras: (extras: Extras) => ReactNode;
}

/** The full chat screen, shared by the patient and doctor assistants */
export function AssistantWorkspace<Extras>({
  assistant, welcome, thinkingSteps, placeholder, disclaimer, person, tools, renderExtras,
}: AssistantWorkspaceProps<Extras>) {
  const { messages, thinking, opening, sessions, sessionId, filesPath, refreshSessions, send, stop, retry, startNew, openSession, settle } = assistant;
  const [historyOpen, setHistoryOpen] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  /** Counts the conversations on this screen: another one starts with an empty message box */
  const [box, setBox] = useState(0);
  const [dragging, setDragging] = useState(false);
  const { list, bar, below, scrolled, jump, follow, hold, settleView } = useFollow();
  const { big, toggle } = useBigChat(hold);
  // Lines break elsewhere in the other size: what was being read stays where it was
  useLayoutEffect(settleView, [big, settleView]);

  // An opened conversation starts at its end
  const wasOpening = useRef(opening);
  useEffect(() => {
    if (wasOpening.current && !opening) jump('instant');
    wasOpening.current = opening;
  }, [opening, jump]);

  const ask = (text: string, sent: File[] = []) => {
    follow();
    send(text, sent);
  };
  const leave = () => {
    setFiles([]);
    setBox((count) => count + 1);
    setHistoryOpen(false);
  };
  const begin = () => {
    leave();
    startNew();
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const drop = async (event: React.DragEvent) => {
    event.preventDefault();
    setDragging(false);
    const good = await prepareFiles([...event.dataTransfer.files], files.length);
    if (good.length) setFiles((prev) => [...prev, ...good].slice(0, MAX_FILES));
  };
  const dragOver = (event: React.DragEvent) => {
    if (!event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    setDragging(true);
  };
  const dragLeave = (event: React.DragEvent) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
  };

  const title = opening ? '' : sessions.find((s) => s._id === sessionId)?.title ?? 'New conversation';
  const empty = !messages.length && !opening;
  // While another conversation opens, the bar does not show the person of the last one
  const about = opening ? null : person;
  const last = messages[messages.length - 1];
  // Lines stay short enough to read easily, however wide the window is
  const column = cn('mx-auto w-full', big ? 'max-w-[52rem]' : 'max-w-5xl');
  const steps = messages.filter(({ from }) => from === 'user').at(-1)?.files?.length ? ['Opening your file', 'Reading what it says', ...thinkingSteps.slice(2)] : thinkingSteps;

  return (
    <div className={cn('relative flex flex-col', big ? 'min-h-[100dvh] sm:text-lg' : '-mb-[2.6rem] min-h-[calc(100dvh-12.2rem)] lg:-mb-[2.4rem]')} onDragOver={dragOver} onDragLeave={dragLeave} onDrop={drop}>
      {/* Always in view, so History and New are one click away: a floating bar on the page, the top edge of the window in the big size */}
      <div ref={bar} className={cn('sticky top-[--chat-top] z-20', big ? '-mx-4 px-3 py-2 sm:-mx-6 sm:px-5 lg:-mx-8' : cn(column, 'pt-2'), big && !empty && 'border-b bg-background/85 backdrop-blur-xl')}>
        {!big && <span aria-hidden="true" className={cn('soft-backdrop pointer-events-none absolute -inset-x-4 -bottom-8 top-0 -z-10 rotate-180 bg-background transition-opacity sm:-inset-x-20', !scrolled && 'opacity-0')} />}
        <div className={cn('relative flex items-center justify-end gap-2', !empty && !big && cn('rounded-full border bg-card/90 p-1.5 shadow-lg backdrop-blur-xl', !about && 'pl-5'))}>
          {!empty && (
            <>
              {about && <PersonAvatar name={about.name} src={about.avatar} className="h-9 w-9 rounded-full text-xs max-[400px]:hidden" />}
              <div className="mr-auto min-w-0 leading-tight">
                <p className="truncate font-display text-base font-semibold">{about?.name ?? title}</p>
                {about && <p className="truncate text-xs text-muted-foreground">{about.note ?? title}</p>}
              </div>
            </>
          )}
          {!opening && tools?.(begin)}
          <Button variant="outline" size="sm" onClick={() => { refreshSessions(); setHistoryOpen(true); }} aria-label="History" className="shrink-0 max-sm:w-9 max-sm:px-0"><History /><span className="max-sm:hidden">History</span></Button>
          <Button variant="outline" size="sm" onClick={toggle} aria-label={big ? 'Leave full screen' : 'Full screen'} title={big ? 'Leave full screen (Esc)' : 'Full screen'} className="w-9 shrink-0 px-0">{big ? <Minimize2 /> : <Maximize2 />}</Button>
          {!empty && <Button size="sm" onClick={begin} aria-label="New conversation" className="shrink-0 max-sm:w-9 max-sm:px-0"><Plus /><span className="max-sm:hidden">New</span></Button>}
        </div>
      </div>

      <div className={cn(column, 'flex flex-1 flex-col', empty ? 'py-2' : 'py-8')}>
        {opening ? <BrandLoader label="Opening your conversation" className="m-auto" /> : empty ? welcome(ask) : (
          <div ref={list} className="space-y-8" role="log" aria-label="Conversation">
            {messages.map((message) => (
              <div key={message.id} data-question={message.from === 'user' ? '' : undefined}>
                <MessageRow message={message} filesPath={filesPath} onSettled={settle} onRetry={(failed) => { follow(); retry(failed); }} renderExtras={renderExtras} />
              </div>
            ))}
            <AnimatePresence>{thinking && <Thinking steps={steps} />}</AnimatePresence>
            {!thinking && last?.from === 'assistant' && !last.fresh && !!last.followUps?.length && (
              <Chips items={last.followUps} onPick={ask} className="animate-fade-up sm:pl-[3.75rem]" />
            )}
          </div>
        )}
      </div>

      <Composer
        key={box}
        above={below && !empty && !opening && <Button variant="outline" size="icon" onClick={() => jump()} aria-label="Go to the newest message" title="Newest message" className="h-10 w-10 animate-fade-up shadow-lg"><ChevronDown /></Button>}
        onSend={ask} onStop={stop} busy={thinking} blocked={opening} placeholder={placeholder} disclaimer={disclaimer} big={big} className={column} files={files} onFiles={setFiles}
      />

      {dragging && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-ink/60 backdrop-blur-sm">
          <div className="aurora flex flex-col items-center gap-3 rounded-panel px-12 py-10 text-ink-foreground"><Upload className="h-9 w-9" /><p className="font-display text-xl font-semibold">Drop it for Nalan to read</p></div>
        </div>
      )}

      <Sheet open={historyOpen} onOpenChange={setHistoryOpen} title="Your conversations" actions={<Button size="sm" onClick={begin}><Plus />New</Button>}>
        <SessionList assistant={assistant} onOpen={(id) => { leave(); openSession(id); }} />
      </Sheet>
    </div>
  );
}
