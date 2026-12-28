import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { saveDraft } from '@/components/assistant/draft';
import { ASSISTANT, NalanMark } from '@/components/brand/Logo';
import { ArrowRight } from '@/components/icons';
import { Button } from '@/components/ui/button';

interface AskBoxProps {
  /** Common questions under the box; choosing one fills it in */
  ideas?: string[];
  /** For narrow cards: the button is only an arrow */
  compact?: boolean;
  className?: string;
}

/** Type a question before signing in; it is waiting in the chat afterwards */
const AskBox: React.FC<AskBoxProps> = ({ ideas, compact, className }) => {
  const [text, setText] = useState('');
  const { user } = useAuth();
  const navigate = useNavigate();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (text.trim()) saveDraft(text.trim());
    navigate(user ? (user.role === 'admin' ? '/admin/dashboard' : `/${user.role}/symptom-checker`) : '/signup');
  };

  return (
    <div className={className}>
      <form onSubmit={submit} className="edge-light flex items-center gap-2 rounded-full bg-card p-1.5 pl-4 text-foreground shadow-[0_24px_60px_-28px_hsl(var(--glow-1)/0.7)]">
        <NalanMark state={text ? 'writing' : 'idle'} className="h-8 w-8 shrink-0" />
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={500} aria-label={`Ask ${ASSISTANT} a health question`} placeholder="How do you feel?" className="h-11 min-w-0 flex-1 bg-transparent px-1 text-base outline-none placeholder:text-muted-foreground focus-visible:outline-none" />
        <Button type="submit" className={cn('h-12', compact ? 'w-12 px-0' : 'px-6 max-sm:w-12 max-sm:px-0')} aria-label={`Ask ${ASSISTANT}`}>
          {!compact && <span className="max-sm:hidden">Ask {ASSISTANT}</span>}<ArrowRight />
        </Button>
      </form>
      {ideas && (
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          {ideas.map((idea) => (
            <button key={idea} type="button" onClick={() => setText(idea)} className={cn('rounded-full border bg-card/60 px-3.5 py-2 text-[13px] font-medium transition hover:-translate-y-0.5 hover:border-cobalt-300 hover:bg-card', idea === text && 'border-cobalt-400 bg-card')}>{idea}</button>
          ))}
        </div>
      )}
    </div>
  );
};

export default AskBox;
