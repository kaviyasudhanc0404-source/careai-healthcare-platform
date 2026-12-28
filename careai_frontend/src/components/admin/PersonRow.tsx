import React, { ReactNode } from 'react';
import { ChevronRight } from '@/components/icons';
import { PersonAvatar, StatusPill } from '@/components/kit';

/** One account in an admin list; opens its details */
const PersonRow: React.FC<{ name: string; avatar?: string | null; line?: ReactNode; aside?: ReactNode; status: string; onOpen: () => void }> = ({ name, avatar, line, aside, status, onOpen }) => (
  <button type="button" onClick={onOpen} className="group flex w-full items-center gap-4 border-b p-4 text-left transition-colors last:border-0 hover:bg-mist-50 sm:px-5">
    <PersonAvatar name={name} src={avatar} />
    <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{name}</span><span className="block truncate text-sm text-muted-foreground">{line}</span></span>
    <span className="w-44 shrink-0 text-sm text-muted-foreground max-lg:hidden">{aside}</span>
    <span className="shrink-0 sm:w-40"><StatusPill status={status} className="max-sm:max-w-28 max-sm:whitespace-normal max-sm:rounded-xl" /></span>
    <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 max-sm:hidden" />
  </button>
);

export default PersonRow;
