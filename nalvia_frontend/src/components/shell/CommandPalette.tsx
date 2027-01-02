import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Home, LogOut, Moon, Search, Sun, type IconType } from '@/components/icons';
import Scroller from '@/components/kit/Scroller';
import { NalanMark } from '@/components/brand/Logo';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/theme/useTheme';
import type { NavItem } from './navigation';

interface Command {
  label: string;
  group: 'Go to' | 'Do';
  icon: IconType;
  assistant?: boolean;
  run: () => void;
}

/** Ctrl/Cmd + K: jump to any page or run a quick action from the keyboard */
const CommandPalette: React.FC<{ items: NavItem[]; open: boolean; onOpenChange: (open: boolean) => void }> = ({ items, open, onOpenChange }) => {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const { theme, toggle } = useTheme();
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (open) setQuery('');
  }, [open]);
  useEffect(() => setIndex(0), [query, open]);

  const matches = useMemo(() => {
    const commands: Command[] = [
      { label: 'Home page', group: 'Go to', icon: Home, run: () => navigate('/') },
      ...items.map((item) => ({ label: item.name, group: 'Go to' as const, icon: item.icon, assistant: item.assistant, run: () => navigate(item.href) })),
      { label: `Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`, group: 'Do', icon: theme === 'dark' ? Sun : Moon, run: () => toggle() },
      { label: 'Sign out', group: 'Do', icon: LogOut, run: logout },
    ];
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return commands.filter(({ label }) => words.every((word) => label.toLowerCase().includes(word)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, query, theme]);

  const run = (command?: Command) => {
    if (!command) return;
    onOpenChange(false);
    command.run();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') return run(matches[index]);
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!step || !matches.length) return;
    e.preventDefault();
    setIndex((index + step + matches.length) % matches.length);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent bare aria-describedby={undefined} className="top-[12%] max-w-xl translate-y-0 sm:top-[18%]" onKeyDown={onKeyDown}>
        <DialogTitle className="sr-only">Search and commands</DialogTitle>
        <div className="flex items-center gap-3 border-b px-5 pr-14">
          <Search className="h-5 w-5 shrink-0 text-muted-foreground" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Where do you want to go?"
            aria-label="Search pages and actions"
            className="h-16 w-full bg-transparent text-lg outline-none placeholder:text-muted-foreground"
          />
        </div>
        <Scroller down className="max-h-[55vh] p-2" role="listbox" aria-label="Results">
          {matches.map((command, i) => (
            <React.Fragment key={command.label}>
              {matches[i - 1]?.group !== command.group && <p className="px-3 pb-1 pt-3 text-xs font-semibold text-muted-foreground">{command.group}</p>}
              <button
                type="button"
                role="option"
                aria-selected={i === index}
                onMouseMove={() => setIndex(i)}
                onClick={() => run(command)}
                className={cn('flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left font-medium', i === index && 'bg-accent text-accent-foreground')}
              >
                {command.assistant ? <NalanMark state="still" className="h-5 w-5" /> : <command.icon className="h-5 w-5 text-muted-foreground" />}
                <span className="flex-1">{command.label}</span>
                {i === index && <kbd className="text-xs text-muted-foreground">Enter</kbd>}
              </button>
            </React.Fragment>
          ))}
          {!matches.length && <p className="p-8 text-center text-sm text-muted-foreground">Nothing matches "{query}".</p>}
        </Scroller>
      </DialogContent>
    </Dialog>
  );
};

export default CommandPalette;
