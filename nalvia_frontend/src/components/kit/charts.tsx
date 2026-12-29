import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

const grow = { initial: { scaleX: 0 }, animate: { scaleX: 1 }, transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1] as const } };

/** Ranked amounts in one colour; every bar carries its own label and value */
export const BarList: React.FC<{ items: { label: string; value: number }[]; className?: string }> = ({ items, className }) => {
  const top = Math.max(1, ...items.map(({ value }) => value));
  return (
    <ul className={cn('space-y-3.5', className)}>
      {items.map(({ label, value }) => (
        <li key={label}>
          <p className="mb-1.5 flex justify-between gap-3 text-sm"><span className="truncate">{label}</span><span className="font-semibold tabular-nums">{value}</span></p>
          <motion.span {...grow} style={{ width: `${(value / top) * 100}%`, originX: 0 }} className="block h-2.5 rounded-r-[4px] bg-cobalt-500" />
        </li>
      ))}
    </ul>
  );
};

export interface Part { label: string; value: number; color: string }

/** Shares of one whole, with a labelled key that states every number */
export const SplitBar: React.FC<{ parts: Part[]; className?: string }> = ({ parts, className }) => {
  const total = parts.reduce((sum, { value }) => sum + value, 0);
  const share = (value: number) => (total ? Math.round((value / total) * 100) : 0);
  return (
    <div className={className}>
      <motion.div {...grow} style={{ originX: 0 }} className="flex h-5 gap-0.5 overflow-hidden rounded-[4px] bg-card" aria-hidden="true">
        {total ? parts.filter(({ value }) => value).map(({ label, value, color }) => (
          <span key={label} title={`${label}: ${value} (${share(value)}%)`} className={color} style={{ flex: value }} />
        )) : <span className="flex-1 bg-muted" />}
      </motion.div>
      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
        {parts.map(({ label, value, color }) => (
          <div key={label} className="flex flex-col justify-between">
            <dt className="flex items-center gap-2 text-sm text-muted-foreground"><span className={cn('h-2.5 w-2.5 shrink-0 rounded-[3px]', color)} />{label}</dt>
            <dd className="mt-0.5 font-display text-2xl font-bold tabular-nums">{value}<span className="ml-1.5 font-sans text-sm font-normal text-muted-foreground">{share(value)}%</span></dd>
          </div>
        ))}
      </dl>
    </div>
  );
};
