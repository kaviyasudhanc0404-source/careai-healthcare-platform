import React from 'react';
import { cn } from '@/lib/utils';
import { NalanMark } from '@/components/brand/Logo';
import Scroller from '@/components/kit/Scroller';

/** Nalan's icon with rings of sound around it */
export const LivelyMark: React.FC<{ className?: string }> = ({ className }) => (
  <div className={cn('relative shrink-0', className)}>
    {[0, 1.2, 2.4].map((delay) => <span key={delay} aria-hidden="true" className="absolute inset-0 animate-ripple rounded-full border border-aqua-400" style={{ animationDelay: `${delay}s` }} />)}
    <NalanMark className="relative h-full w-full" />
  </div>
);

/** Questions that one tap sends */
export const Chips: React.FC<{ items: string[]; onPick: (text: string) => void; className?: string }> = ({ items, onPick, className }) => (
  <div className={cn('flex flex-wrap gap-2', className)}>
    {items.map((item) => (
      <button key={item} type="button" onClick={() => onPick(item)} className="rounded-full border bg-card px-4 py-2 text-left text-sm font-medium transition-colors hover:border-cobalt-300 hover:bg-accent">{item}</button>
    ))}
  </div>
);

/** The patient's screen before the first question. On low screens everything is a little smaller and phones swipe through the examples, so none is hidden behind the message box. */
export const Welcome: React.FC<{ greeting: string; intro: string; starters: string[]; onPick: (text: string) => void }> = ({ greeting, intro, starters, onPick }) => (
  <div className="m-auto w-full animate-fade-up py-4 text-center [@media(max-height:820px)]:py-0">
    <LivelyMark className="mx-auto h-28 w-28 sm:h-36 sm:w-36 [@media(max-height:820px)]:h-14 [@media(max-height:820px)]:w-14" />
    <h1 className="mt-6 text-3xl font-bold sm:text-[2.75rem] sm:leading-tight [@media(max-height:820px)]:mt-3 [@media(max-height:820px)]:text-3xl">{greeting}</h1>
    <p className="mx-auto mt-3 max-w-xl text-pretty text-muted-foreground sm:text-lg [@media(max-height:820px)]:mt-1 [@media(max-height:820px)]:max-w-3xl [@media(max-height:820px)]:text-[15px]">{intro}</p>
    <Scroller wrapClassName="mt-7 [@media(max-height:820px)]:mt-4" className="gap-2.5 max-sm:swipe-row sm:grid sm:grid-cols-2 [@media(max-height:820px)]:gap-2">
      {starters.map((starter) => (
        <button
          key={starter}
          type="button"
          onClick={() => onPick(starter)}
          className="max-sm:swipe-card rounded-tile border bg-card px-5 py-4 text-left text-[15px] font-medium leading-snug transition duration-200 hover:-translate-y-0.5 hover:border-cobalt-300 hover:shadow-lg [@media(max-height:820px)]:px-4 [@media(max-height:820px)]:py-2.5 [@media(max-height:820px)]:text-sm"
        >
          {starter}
        </button>
      ))}
    </Scroller>
  </div>
);
