import React, { ReactNode, useState } from 'react';
import { cn } from '@/lib/utils';
import { Check, Edit2, History, Trash2 } from '@/components/icons';
import { ASSISTANT } from '@/components/brand/Logo';
import { confirmAction } from '@/components/kit/confirm';
import { EmptyState, SearchField } from '@/components/kit';
import { Button } from '@/components/ui/button';
import { lastUsed, type ChatSession, type useAssistant } from './useAssistant';

/** A search box is only worth its space in a longer list */
const SEARCH_FROM = 8;

/** Earlier conversations: find, open, rename, delete */
function SessionList<Extras>({ assistant, onOpen }: { assistant: ReturnType<typeof useAssistant<Extras>>; onOpen: (id: string) => void }) {
  const { sessions, historyFailed, refreshSessions, sessionId, rename, remove } = assistant;
  const [editing, setEditing] = useState<{ id: string; title: string } | null>(null);
  const [search, setSearch] = useState('');

  if (!sessions.length) {
    return historyFailed
      ? <EmptyState icon={History} title="Your conversations did not load" action={<Button onClick={refreshSessions}>Try again</Button>} />
      : <EmptyState icon={History} title="No conversations yet" text={`What you ask ${ASSISTANT} is saved here so you can come back to it.`} />;
  }

  const save = () => {
    if (editing) rename(editing.id, editing.title);
    setEditing(null);
  };
  const askRemove = async (session: ChatSession) => {
    if (await confirmAction({ title: `Delete "${session.title}"?`, action: 'Delete' })) remove(session._id);
  };
  const shown = sessions.filter(({ title, patient }) => `${title} ${patient?.name ?? ''}`.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <>
      {sessions.length >= SEARCH_FROM && (
        <div className="sticky top-0 z-10 bg-popover p-3 pb-1"><SearchField value={search} onChange={setSearch} placeholder={sessions.some(({ patient }) => patient) ? 'Search subject or patient' : 'Search your conversations'} /></div>
      )}
      {!shown.length && <EmptyState icon={History} title="Nothing matches" />}
      <ul className="space-y-1 p-3">
        {shown.map((session) => (
          <li key={session._id} className={cn('flex items-center gap-1 rounded-2xl pr-1.5', session._id === sessionId ? 'bg-cobalt-100' : 'hover:bg-muted')}>
            {editing?.id === session._id ? (
              <form className="flex flex-1 items-center gap-1 p-2" onSubmit={(e) => { e.preventDefault(); save(); }}>
                <input
                  autoFocus value={editing.title} maxLength={100} aria-label="Conversation name"
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setEditing(null); } }}
                  className="min-w-0 flex-1 rounded-xl border bg-card px-3 py-2 text-sm"
                />
                <RowButton label="Save name" onClick={save}><Check /></RowButton>
              </form>
            ) : (
              <>
                <button type="button" onClick={() => onOpen(session._id)} className="min-w-0 flex-1 rounded-2xl px-3.5 py-3 text-left">
                  <span className="block truncate text-sm font-semibold">{session.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">{[session.patient?.name, lastUsed(session)].filter(Boolean).join(', ')}</span>
                </button>
                <RowButton label="Rename" onClick={() => setEditing({ id: session._id, title: session.title })}><Edit2 /></RowButton>
                <RowButton label="Delete" onClick={() => askRemove(session)}><Trash2 /></RowButton>
              </>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

const RowButton: React.FC<{ label: string; onClick: () => void; children: ReactNode }> = ({ label, onClick, children }) => (
  <button type="button" aria-label={label} title={label} onClick={onClick} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-card hover:text-foreground [&_svg]:h-4 [&_svg]:w-4">
    {children}
  </button>
);

export default SessionList;
