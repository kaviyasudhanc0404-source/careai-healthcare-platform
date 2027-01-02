import React, { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { ArrowRight, Search, X, type IconType } from '@/components/icons';
import { Input } from '@/components/ui/input';
import Scroller from './Scroller';

/** Colour roles used by tiles, stats and pills. `ai` is reserved for anything Nalan produced. */
export type Tone = 'brand' | 'good' | 'ai' | 'wait' | 'bad' | 'plain';

export const toneClass: Record<Tone, string> = {
  brand: 'bg-cobalt-100 text-cobalt-700',
  good: 'bg-mint-100 text-mint-700',
  ai: 'bg-aqua-100 text-aqua-700',
  wait: 'bg-honey-100 text-honey-700',
  bad: 'bg-ruby-100 text-ruby-700',
  plain: 'bg-mist-100 text-mist-700',
};

/** Icon on a soft tile */
export const IconTile: React.FC<{ icon: IconType; tone?: Tone; size?: 'sm' | 'md' | 'lg'; className?: string }> = ({
  icon: Icon, tone = 'brand', size = 'md', className,
}) => (
  <span className={cn('tile', toneClass[tone], { sm: 'h-9 w-9', md: 'h-11 w-11', lg: 'h-14 w-14' }[size], className)}>
    <Icon className={{ sm: 'h-[18px] w-[18px]', md: 'h-5 w-5', lg: 'h-7 w-7' }[size]} />
  </span>
);

/** Title block at the top of every portal page */
export const PageHeader: React.FC<{ title: ReactNode; description?: ReactNode; actions?: ReactNode; className?: string }> = ({
  title, description, actions, className,
}) => (
  <header className={cn('mb-6 flex animate-fade-up flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between', className)}>
    <div className="min-w-0">
      <h1 className="text-[1.75rem] font-bold leading-tight sm:text-4xl">{title}</h1>
      {description && <p className="mt-1.5 max-w-2xl text-pretty text-muted-foreground">{description}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </header>
);

export interface Stat {
  label: string;
  value: ReactNode;
  icon: IconType;
  tone?: Tone;
  hint?: ReactNode;
}

/** One joined strip of figures: a single surface with dividers, instead of a row of separate cards */
export const StatStrip: React.FC<{ stats: Stat[]; loading?: boolean; className?: string }> = ({ stats, loading, className }) => (
  <dl
    className={cn('mb-6 grid animate-fade-up gap-px overflow-hidden rounded-panel border bg-border [animation-delay:60ms] max-sm:[&>:last-child:nth-child(odd)]:col-span-2 sm:mb-8', className)}
    style={{ gridTemplateColumns: `repeat(auto-fit, minmax(min(9.5rem, 50% - 1px), 1fr))` }}
  >
    {stats.map(({ label, value, icon, tone, hint }) => (
      <div key={label} className="flex flex-col justify-between gap-4 bg-card p-4 transition-colors hover:bg-mist-50 sm:p-5">
        <dt className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
          {label}
          <IconTile icon={icon} tone={tone} size="sm" />
        </dt>
        <dd>
          <span className="font-display text-3xl font-bold tabular-nums tracking-tight sm:text-4xl">
            {loading ? <span className="inline-block h-8 w-14 animate-pulse rounded-lg bg-muted" /> : value}
          </span>
          {hint && <span className="mt-1 block text-xs text-muted-foreground">{hint}</span>}
        </dd>
      </div>
    ))}
  </dl>
);

/** White surface with an optional heading row */
export const Panel: React.FC<{
  title?: ReactNode; description?: ReactNode; action?: ReactNode; className?: string; children: ReactNode;
}> = ({ title, description, action, className, children }) => (
  <section className={cn('rounded-3xl border bg-card p-5 sm:p-6', className)}>
    {title && (
      <div className="mb-5 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold sm:text-xl">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
        </div>
        {action}
      </div>
    )}
    {children}
  </section>
);

/** Small "see everything" link used in panel headers */
export const MoreLink: React.FC<{ to: string; children: ReactNode }> = ({ to, children }) => (
  <Link to={to} className="group inline-flex shrink-0 items-center gap-1.5 rounded-full py-1 text-sm font-semibold text-primary">
    {children}
    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
  </Link>
);

export const EmptyState: React.FC<{ icon: IconType; title: string; text?: ReactNode; action?: ReactNode; className?: string }> = ({
  icon, title, text, action, className,
}) => (
  <div className={cn('flex flex-col items-center px-4 py-12 text-center', className)}>
    <IconTile icon={icon} size="lg" className="mb-4" />
    <h3 className="text-lg font-semibold">{title}</h3>
    {text && <p className="mt-1 max-w-sm text-pretty text-sm text-muted-foreground">{text}</p>}
    {action && <div className="mt-5">{action}</div>}
  </div>
);

/** Search box with a clear button */
export const SearchField: React.FC<{ value: string; onChange: (value: string) => void; placeholder: string; className?: string }> = ({
  value, onChange, placeholder, className,
}) => (
  <div className={cn('relative', className)}>
    <Search className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground" />
    <Input
      type="text"
      role="searchbox"
      aria-label={placeholder}
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn('text-ellipsis pl-11', value ? 'pr-10' : 'pr-4')}
    />
    {value && (
      <button
        type="button"
        aria-label="Clear search"
        onClick={() => onChange('')}
        className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <X className="h-4 w-4" />
      </button>
    )}
  </div>
);

export interface Segment<T extends string> {
  value: T;
  label: string;
  icon?: IconType;
  count?: number;
}

/** Tab row with a pill that slides to the chosen option; scrolls sideways on small screens, with the chosen one in view */
export function Segmented<T extends string>({ options, value, onChange, label, className }: {
  options: Segment<T>[]; value: T; onChange: (value: T) => void; label: string; className?: string;
}) {
  const id = React.useId();
  const chosen = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => {
    const row = chosen.current?.parentElement;
    if (row) row.scrollTo({ left: chosen.current!.offsetLeft - (row.clientWidth - chosen.current!.offsetWidth) / 2 });
  }, [value]);

  return (
    <Scroller role="radiogroup" aria-label={label} className="flex gap-1 rounded-full" wrapClassName={cn('max-w-full rounded-full border bg-card p-1', className)}>
      {options.map(({ value: option, label: text, icon: Icon, count }) => {
        const active = option === value;
        return (
          <button
            key={option}
            ref={active ? chosen : undefined}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option)}
            className={cn(
              'relative flex h-10 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-sm font-semibold transition-colors',
              active ? 'text-ink-foreground' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {active && <motion.span layoutId={id} className="absolute inset-0 rounded-full bg-ink dark:bg-primary" transition={{ type: 'spring', bounce: 0.18, duration: 0.45 }} />}
            {Icon && <Icon className="relative h-4 w-4" />}
            <span className="relative">{text}</span>
            {count !== undefined && (
              <span className={cn('relative rounded-full px-1.5 text-xs tabular-nums', active ? 'bg-spark text-spark-foreground' : 'bg-muted')}>{count}</span>
            )}
          </button>
        );
      })}
    </Scroller>
  );
}

const initialsOf = (name: string) =>
  name.replace(/^Dr\.?\s+/i, '').split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || '?';

/** Photo of a person, or their initials, in the brand shape */
export const PersonAvatar: React.FC<{ name?: string; src?: string | null; className?: string }> = ({ name = '', src, className }) => {
  const [broken, setBroken] = React.useState(false);
  // Accounts without a photo carry a generated cartoon; initials look calmer
  const photo = src && !src.includes('dicebear.com') && !broken ? src : null;
  return (
    <span className={cn('tile h-11 w-11 overflow-hidden rounded-[34%] bg-cobalt-200 font-display text-sm font-bold text-cobalt-800', className)}>
      {photo
        ? <img src={photo} alt={name} onError={() => setBroken(true)} className="h-full w-full object-cover" />
        : initialsOf(name)}
    </span>
  );
};

const STATUS: Record<string, { tone: Tone; text?: string }> = {
  pending: { tone: 'wait', text: 'Waiting' },
  confirmed: { tone: 'brand' },
  upcoming: { tone: 'brand' },
  completed: { tone: 'good', text: 'Finished' },
  cancelled: { tone: 'bad' },
  declined: { tone: 'bad' },
  active: { tone: 'good' },
  approved: { tone: 'good' },
  blocked: { tone: 'bad' },
  review: { tone: 'wait', text: 'Waiting for review' },
  incomplete: { tone: 'plain', text: 'Profile not finished' },
  published: { tone: 'good' },
  hidden: { tone: 'plain' },
  'no-show': { tone: 'bad', text: 'Did not join' },
};

export const StatusPill: React.FC<{ status: string; className?: string }> = ({ status, className }) => {
  const { tone, text } = STATUS[status] ?? { tone: 'plain' as Tone };
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold', toneClass[tone], className)}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      <span className="inline-block first-letter:uppercase">{text ?? status.replace(/_/g, ' ')}</span>
    </span>
  );
};

/** Labelled values in two columns; empty ones are skipped */
export const Facts: React.FC<{ items: [string, ReactNode][]; className?: string }> = ({ items, className }) => (
  <dl className={cn('grid gap-x-8 gap-y-3.5 sm:grid-cols-2', className)}>
    {items.filter(([, value]) => value).map(([label, value]) => (
      <div key={label} className="min-w-0"><dt className="text-sm text-muted-foreground">{label}</dt><dd className="mt-0.5 whitespace-pre-line break-words font-medium">{value}</dd></div>
    ))}
  </dl>
);

/** Shows a long list a part at a time */
export function Paged<T>({ items, size = 25, children }: { items: T[]; size?: number; children: (item: T) => ReactNode }) {
  const [shown, setShown] = React.useState(size);
  return (
    <>
      {items.slice(0, shown).map(children)}
      {items.length > shown && (
        <button type="button" onClick={() => setShown(shown + size)} className="mx-auto mt-4 block rounded-full border bg-card px-5 py-2.5 text-sm font-semibold hover:border-cobalt-300">Show more ({items.length - shown} left)</button>
      )}
    </>
  );
}

/**
 * The brand shape: a card that opens at the top right around a round button.
 * `corner` fills the opening; without it the opening shows an arrow, for cards that are links.
 */
export const Notched: React.FC<{ corner?: ReactNode; className?: string; wrapClassName?: string; children: ReactNode }> = ({ corner, className, wrapClassName, children }) => (
  <div className={cn('group relative', wrapClassName)}>
    <div className={cn('notch lit relative h-full overflow-hidden rounded-panel', className)} onPointerMove={follow}>{children}</div>
    <div className="absolute right-0 top-0">{corner ?? <CornerArrow />}</div>
  </div>
);

/** Moves the light of a `.lit` surface with the pointer */
const follow = (e: React.PointerEvent<HTMLElement>) => {
  const { left, top } = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--x', `${e.clientX - left}px`);
  e.currentTarget.style.setProperty('--y', `${e.clientY - top}px`);
};

export const cornerClass = 'flex h-[3.35rem] w-[3.35rem] items-center justify-center rounded-full transition duration-300 [&_svg]:h-5 [&_svg]:w-5 [&_svg]:transition-transform [&_svg]:duration-300';

const CornerArrow: React.FC = () => (
  <span aria-hidden="true" className={cn(cornerClass, 'bg-card text-foreground group-hover:bg-primary group-hover:text-primary-foreground [&_svg]:-rotate-45 group-hover:[&_svg]:rotate-0')}><ArrowRight /></span>
);

/** Large link tile used on dashboards */
export const LaunchTile: React.FC<{ to: string; icon: IconType; title: string; text: string; tone?: Tone; className?: string }> = ({
  to, icon, title, text, tone, className,
}) => (
  <Link to={to} className={cn('block rounded-panel transition-transform duration-300 hover:-translate-y-1', className)}>
    <Notched wrapClassName="h-full" className="flex flex-col justify-between gap-7 bg-card p-5">
      <IconTile icon={icon} tone={tone} />
      <span>
        <span className="block font-display text-lg font-semibold">{title}</span>
        <span className="mt-0.5 block text-sm text-muted-foreground">{text}</span>
      </span>
    </Notched>
  </Link>
);

/** Fades its children up once they scroll into view */
export const Reveal: React.FC<{ delay?: number; className?: string; children: ReactNode }> = ({ delay = 0, className, children }) => (
  <motion.div
    initial={{ opacity: 0, y: 24 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, margin: '-60px' }}
    transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}
    className={className}
  >
    {children}
  </motion.div>
);
