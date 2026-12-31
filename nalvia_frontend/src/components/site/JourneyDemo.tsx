import React, { useEffect, useRef, useState } from 'react';
import { motion, useInView, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { Check, Video } from '@/components/icons';
import { ASSISTANT, NalanMark, type NalanState } from '@/components/brand/Logo';
import { PersonAvatar } from '@/components/kit';

/** ms spent on each scene: question, thinking, answer, doctor, booked */
const SCENES = [1800, 1800, 3200, 1600, 4000];
/** The card each scene plays on, and the scene each card starts with */
const CARD = [0, 1, 1, 2, 2];
const START = [0, 1, 3];
/** What Nalan does in each scene */
const NALAN: NalanState[] = ['idle', 'thinking', 'writing', 'idle', 'idle'];
const ANSWER = 'A fever with a sore throat is often a viral infection. Drink plenty and rest. See a doctor if it passes 39\u00a0°C.'.split(' ');

/** One step of the story: quiet until its turn comes, lit while it is the current one */
const Step: React.FC<{ on: boolean; current: boolean; label: string; children: React.ReactNode }> = ({ on, current, label, children }) => (
  <div className="flex">
    <div className={cn('flex w-full flex-col transition-[opacity,transform] duration-700 ease-smooth', on ? 'opacity-100' : 'translate-y-2 opacity-50 max-lg:opacity-75')}>
      <p className="mb-2.5 text-sm font-medium text-ink-foreground/85 max-lg:text-center">{label}</p>
      <div className={cn('flex min-h-[7rem] flex-1 flex-col justify-center rounded-3xl bg-ink/60 p-5 ring-1 max-lg:bg-ink/90 lg:min-h-[8.75rem] lg:p-4 xl:px-5 transition-shadow duration-700', current ? 'shadow-[0_0_44px_-6px_hsl(var(--glow-2)/0.75)] ring-glow-2/70' : 'ring-ink-foreground/15')}>{children}</div>
    </div>
  </div>
);

/** Line of light between two steps */
const Wire: React.FC<{ on: boolean }> = ({ on }) => (
  <span className="relative mt-8 h-0.5 w-6 self-center overflow-hidden rounded-full bg-ink-foreground/20 max-lg:hidden xl:w-14">
    <motion.span className="absolute inset-0 origin-top-left rounded-full bg-spark" initial={false} animate={{ scale: on ? 1 : 0 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }} />
  </span>
);

/**
 * The product in one loop: a question, Nalan's answer, a booked visit. It waits while off screen.
 * Below laptops the cards are a deck that turns along with the story; after a touch, the card in the middle plays instead.
 * On phones Nalan stands above the deck and acts out the scene.
 */
const JourneyDemo: React.FC<{ className?: string }> = ({ className }) => {
  const box = useRef<HTMLDivElement>(null);
  const seen = useInView(box, { amount: 0.2 });
  const still = useReducedMotion();
  const [scene, setScene] = useState(0);
  const [touched, setTouched] = useState(false);
  const at = still ? SCENES.length - 1 : scene;
  const card = CARD[at];
  /** How far the row is scrolled when each card is at the start; between the cards are wires */
  const stops = () => {
    const cards = [...box.current!.children].filter((_, i) => i % 2 === 0) as HTMLElement[];
    return cards.map((el) => el.offsetLeft - cards[0].offsetLeft);
  };

  useEffect(() => {
    if (still || !seen || (touched && CARD[scene + 1] !== CARD[scene])) return;
    const timer = setTimeout(() => setScene((s) => (s + 1) % SCENES.length), SCENES[scene]);
    return () => clearTimeout(timer);
  }, [scene, seen, still, touched]);

  useEffect(() => {
    if (!still && !touched) box.current?.scrollTo({ left: stops()[card], behavior: 'smooth' });
  }, [card, still, touched]);

  const follow = () => {
    if (still || !touched) return;
    const away = stops().map((left) => Math.abs(left - box.current!.scrollLeft));
    const next = away.indexOf(Math.min(...away));
    if (next !== card) setScene(START[next]);
  };

  return (
    <div className={cn('dark text-ink-foreground', className)}>
      <div aria-hidden="true" className="relative mx-auto mb-3 flex aspect-square h-[clamp(5.5rem,17svh,9rem)] items-center justify-center md:hidden">
        {!still && [0, 1, 2].map((i) => <span key={i} className="absolute inset-0 animate-ripple rounded-full border-2 border-glow-2/60" style={{ animationDelay: `${i * -1.2}s` }} />)}
        <NalanMark state={NALAN[at]} className="h-[78%] w-[78%] drop-shadow-[0_0_36px_hsl(var(--glow-2)/0.55)]" />
      </div>
      <div
        ref={box}
        onTouchStart={() => setTouched(true)}
        onScroll={follow}
        role="img"
        aria-label={`Example: a patient tells ${ASSISTANT} about a fever, gets an answer and books a doctor`}
        className="no-scrollbar relative max-lg:swipe-row max-lg:swipe-deck max-lg:-my-10 max-lg:py-10 lg:grid lg:grid-cols-[1fr_auto_1.2fr_auto_1fr] lg:gap-3 xl:grid-cols-[1fr_auto_1.35fr_auto_1fr]"
      >
        <Step on current={at === 0} label="You say it">
          <p className="text-balance font-display text-lg font-semibold leading-snug">“Fever and a sore throat since Monday”</p>
          <Voice live={at === 0} className="mt-3" />
        </Step>
        <Wire on={at >= 1} />
        <Step on={at >= 1} current={at === 1 || at === 2} label={`${ASSISTANT} answers`}>
          <div className="flex gap-3.5">
            <NalanMark state={at === 1 || at === 2 ? NALAN[at] : 'still'} className="mt-0.5 h-10 w-10 shrink-0 max-md:hidden" />
            <p className="relative text-[15px] leading-relaxed">
              {at === 1 && <span className="shimmer-text absolute left-0 top-2.5 whitespace-nowrap font-medium">Reading your question</span>}
              {ANSWER.map((word, i) => (
                <span key={i} className={cn('transition-[opacity,filter]', at < 2 ? 'opacity-0 blur-[3px] duration-200' : 'duration-500')} style={{ transitionDelay: at === 2 ? `${i * 65}ms` : '0ms' }}>{word} </span>
              ))}
            </p>
          </div>
        </Step>
        <Wire on={at >= 3} />
        <Step on={at >= 3} current={at >= 3} label="A doctor sees you">
          <div className="flex items-center gap-3">
            <PersonAvatar name="Meena Ravi" className="h-12 w-12 text-base" />
            <p className="min-w-0"><span className="block font-display text-lg font-semibold leading-tight">Dr. Meena Ravi</span><span className="text-sm text-ink-foreground/75">General medicine</span></p>
          </div>
          <span className={cn('mt-3 inline-flex h-9 w-fit items-center gap-2 whitespace-nowrap rounded-full px-4 text-sm font-semibold transition-colors duration-500', at === 4 ? 'bg-spark text-spark-foreground' : 'bg-ink-foreground/15')}>
            {at === 4 ? <Check className="h-4 w-4" /> : <Video className="h-4 w-4" />}{at === 4 ? 'Confirmed, today 5:30' : 'Request a video visit'}
          </span>
        </Step>
      </div>
      {!still && (
        <div aria-hidden="true" className="relative mt-4 flex justify-center gap-1.5 lg:hidden">
          {START.map((_, i) => <span key={i} className={cn('h-1.5 rounded-full transition-all duration-500 ease-smooth', i === card ? 'w-7 bg-spark' : 'w-1.5 bg-ink-foreground/30')} />)}
        </div>
      )}
    </div>
  );
};

const BARS = [8, 16, 24, 14, 28, 18, 10, 22, 30, 16, 24, 12, 18, 8];

/** Speech drawn as capsules */
export const Voice: React.FC<{ live?: boolean; className?: string }> = ({ live, className }) => (
  <span aria-hidden="true" className={cn('flex h-8 items-center gap-1', className)}>
    {BARS.map((height, i) => (
      <span key={i} className={cn('w-1 rounded-full', ['bg-spark', 'bg-glow-2', 'bg-cobalt-400 dark:bg-glow-1'][i % 3], live && 'animate-voice')} style={{ height, animationDelay: `${i * -110}ms` }} />
    ))}
  </span>
);

export default JourneyDemo;
