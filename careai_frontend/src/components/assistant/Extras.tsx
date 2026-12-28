import React, { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Activity } from '@/components/icons';
import { toneClass, type Tone } from '@/components/kit';

/** Box under an answer: heading plus content */
export const ExtraCard: React.FC<{ title: string; children: ReactNode }> = ({ title, children }) => (
  <section className="rounded-3xl border bg-card p-4 sm:p-5">
    <h3 className="mb-3 font-semibold">{title}</h3>
    {children}
  </section>
);

const URGENCY: Record<string, { tone: Tone; text: string }> = {
  low: { tone: 'good', text: 'Low urgency' },
  medium: { tone: 'wait', text: 'See a doctor soon' },
  high: { tone: 'bad', text: 'High urgency: get medical care now' },
};

/** How soon a patient should see a doctor */
export const UrgencyPill: React.FC<{ level?: string }> = ({ level }) => {
  const urgency = level && URGENCY[level];
  if (!urgency) return null;
  return (
    <span className={cn('inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold', toneClass[urgency.tone])}>
      <Activity className="h-4 w-4" />{urgency.text}
    </span>
  );
};
