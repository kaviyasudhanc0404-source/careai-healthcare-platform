import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useInView, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { ArrowRight, FileText, Heart, Video } from '@/components/icons';
import { ASSISTANT, NalanMark, type NalanState } from '@/components/brand/Logo';
import { IconTile, Notched, Reveal, cornerClass } from '@/components/kit';
import Scroller from '@/components/kit/Scroller';
import Hero from '@/components/site/Hero';
import Reviews from '@/components/site/Reviews';
import SkinScanDialog from '@/components/site/SkinScanDialog';
import { Button } from '@/components/ui/button';

const Landing: React.FC = () => (
  <>
    <Hero />
    <Tools />
    <Way />
    <ForDoctors />
    <Reviews />
  </>
);

const NALAN_STATES: { state: NalanState; label: string }[] = [
  { state: 'idle', label: 'Listening' },
  { state: 'thinking', label: 'Thinking' },
  { state: 'writing', label: 'Answering' },
];

/** Uneven grid of cards that open at the corner */
const Tools: React.FC = () => {
  const [mood, setMood] = useState(1);
  return (
    <section className="container-page py-16 sm:py-20">
      <Reveal><h2 className="max-w-xl text-3xl font-bold leading-[1.05] sm:text-[2.6rem]">Everything between a symptom and <span className="text-aurora">feeling better.</span></h2></Reveal>
      <div className="mt-8 grid gap-4 sm:gap-5 md:grid-cols-6">
        <Reveal className="md:col-span-6 lg:col-span-4">
          <Notched wrapClassName="h-full" className="bg-card p-6 sm:p-9" corner={<Link to="/signup" aria-label={`Ask ${ASSISTANT}`} className={cn(cornerClass, 'bg-primary text-primary-foreground hover:scale-105 [&_svg]:-rotate-45')}><ArrowRight /></Link>}>
            <div className="grid h-full items-center gap-8 sm:grid-cols-[1fr_auto]">
              <div>
                <h3 className="pr-14 text-2xl font-bold sm:pr-0 sm:text-3xl">{ASSISTANT} reads before answering</h3>
                <p className="mt-3 max-w-md text-pretty text-muted-foreground sm:text-[17px]">Answers draw on a medical library and the reports you upload. When you need a doctor, you get names, not just advice.</p>
                <div className="mt-6 flex w-fit gap-1 rounded-full bg-muted p-1" role="group" aria-label={`See ${ASSISTANT}'s states`}>
                  {NALAN_STATES.map(({ label }, i) => (
                    <button key={label} type="button" aria-pressed={i === mood} onClick={() => setMood(i)} className="relative rounded-full px-1.5 py-2.5 text-[13px] font-semibold min-[360px]:px-3.5 min-[360px]:text-sm sm:px-4">
                      {i === mood && <motion.span layoutId="mood" className="absolute inset-0 rounded-full bg-card shadow" transition={{ type: 'spring', bounce: 0.2, duration: 0.5 }} />}
                      <span className="relative">{label}</span>
                    </button>
                  ))}
                </div>
              </div>
              <NalanMark state={NALAN_STATES[mood].state} className="mx-auto h-40 w-40 sm:mr-6 sm:mt-6 sm:h-48 sm:w-48" />
            </div>
          </Notched>
        </Reveal>
        <Reveal delay={0.08} className="md:col-span-6 lg:col-span-2">
          <SkinScanDialog>
            <button type="button" className="block h-full w-full text-left">
              <Notched wrapClassName="h-full" className="flex min-h-[20rem] flex-col justify-end bg-ink p-6 md:max-lg:min-h-[17rem] md:max-lg:pr-[52%] text-ink-foreground">
                <SkinArt />
                <h3 className="relative text-2xl font-bold">Scan a spot on your skin</h3>
                <p className="relative mt-2 text-ink-foreground/80">A photo is compared with 23 conditions in seconds. No account needed.</p>
              </Notched>
            </button>
          </SkinScanDialog>
        </Reveal>
        {/* On phones one row to swipe, where the next card peeks in; three columns from tablets up */}
        <Reveal className="md:col-span-6">
          <Scroller className="gap-4 max-md:swipe-row max-md:-my-2 max-md:py-2 sm:gap-5 md:grid md:grid-cols-3">
          {[
            { icon: Video, to: '/doctors', title: 'See a doctor from home', text: 'Pick a free slot, then meet by video. A summary of the call waits in your account.', tone: 'brand' as const },
            { icon: FileText, to: '/features', title: 'One home for reports', text: 'Photograph a report once. Its medicines, results and allergies are read out for you.', tone: 'ai' as const },
            { icon: Heart, to: '/features', title: 'A log you will keep', text: 'Visits, questions and documents sit on one timeline you can search and download.', tone: 'wait' as const },
          ].map(({ icon, to, title, text, tone }) => (
            <Link key={title} to={to} className="block rounded-panel transition-transform duration-300 hover:-translate-y-1 max-md:swipe-card">
              <Notched wrapClassName="h-full" className="bg-card p-6">
                <IconTile icon={icon} tone={tone} size="lg" />
                <h3 className="mt-7 text-xl font-semibold">{title}</h3>
                <p className="mt-2 text-muted-foreground">{text}</p>
              </Notched>
            </Link>
          ))}
          </Scroller>
        </Reveal>
      </div>
    </section>
  );
};

/** What the scan looks at: a field of dots that swell and warm up around one spot */
const DOTS = Array.from({ length: 13 * 11 }, (_, i) => {
  const x = (i % 13) * 28 + 12, y = Math.floor(i / 13) * 28 + 12;
  const heat = Math.max(0, 1 - Math.hypot(x - 205, y - 130) / 105);
  return { x, y, r: 2 + heat * 10, tone: heat > 0.62 ? 'fill-glow-3' : heat > 0.28 ? 'fill-glow-2' : 'fill-glow-1' };
});
const SkinArt: React.FC = () => (
  <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[62%] overflow-hidden [mask-image:linear-gradient(#000_70%,transparent)] md:max-lg:left-1/2 md:max-lg:h-full md:max-lg:[mask-image:linear-gradient(90deg,transparent,#000_30%)]">
    <svg viewBox="0 0 360 310" preserveAspectRatio="xMidYMid slice" className="h-full w-full">{DOTS.map((dot) => <circle key={`${dot.x}-${dot.y}`} cx={dot.x} cy={dot.y} r={dot.r} className={dot.tone} />)}</svg>
    <span className="absolute inset-x-0 h-0.5 animate-scan bg-ink-foreground shadow-[0_0_30px_8px_hsl(var(--glow-2)/0.7)]" />
  </div>
);

const STEPS = [
  { title: 'Ask', text: `Tell ${ASSISTANT} what is wrong. It asks for what is missing and says how urgent it sounds.`, look: 'bg-cobalt-600 text-[#fff]' },
  { title: 'Choose', text: 'Compare fees, ratings and working days, then take a slot that suits you.', look: 'bg-glow-2 text-ink dark:text-background' },
  { title: 'Meet', text: 'Join by video or walk in. The doctor has already read your symptoms.', look: 'bg-spark text-spark-foreground' },
  { title: 'Follow up', text: 'Message the doctor, rate the visit, and find it all in your health log.', look: 'bg-ink text-ink-foreground' },
];

/** Four capsules, like the ones in the logo; the open one tells its step, and they take turns until touched */
const Way: React.FC = () => {
  const [open, setOpen] = useState(0);
  const [touched, setTouched] = useState(false);
  const ref = useRef<HTMLOListElement>(null);
  const visible = useInView(ref, { amount: 0.4 });
  const still = useReducedMotion();
  useEffect(() => {
    if (touched || still || !visible) return;
    const timer = setInterval(() => setOpen((i) => (i + 1) % STEPS.length), 3600);
    return () => clearInterval(timer);
  }, [touched, still, visible]);
  const choose = (i: number) => { setOpen(i); setTouched(true); };

  return (
    <section className="container-page">
      <Reveal><h2 className="text-3xl font-bold sm:text-[2.6rem]">Four steps, one way through.</h2></Reveal>
      <ol ref={ref} className="mt-8 flex flex-col gap-3 lg:h-[20rem] lg:flex-row">
        {STEPS.map(({ title, text, look }, i) => {
          const active = i === open;
          return (
            <li key={title} className={cn('min-w-0 transition-[flex-grow] duration-700 ease-smooth lg:basis-0', active ? 'lg:grow-[4.2]' : 'lg:grow')}>
              <button
                type="button" aria-expanded={active} onClick={() => choose(i)} onPointerEnter={(e) => e.pointerType === 'mouse' && choose(i)}
                className={cn('relative flex h-full w-full overflow-hidden rounded-[2.2rem] p-5 text-left lg:rounded-[3rem] lg:p-7', look)}
              >
                <span className="flex w-full flex-col justify-between gap-1">
                  <span className="flex items-center gap-4 lg:block">
                    <span className="font-display text-4xl font-bold leading-none tracking-tighter lg:text-5xl">{i + 1}</span>
                    <span className={cn('font-display text-xl font-semibold lg:hidden')}>{title}</span>
                  </span>
                  <span className={cn('grid transition-[grid-template-rows,opacity] duration-500 lg:absolute lg:bottom-7 lg:left-7 lg:w-[26rem] lg:max-w-[calc(100%-4.5rem)] lg:grid-rows-[1fr]', active ? 'grid-rows-[1fr] opacity-100 lg:delay-200' : 'grid-rows-[0fr] opacity-0 lg:duration-150')}>
                    <span className="min-h-0 overflow-hidden">
                      <span className="hidden font-display text-4xl font-bold tracking-tight lg:block">{title}</span>
                      <span className="block pt-2 lg:text-lg">{text}</span>
                    </span>
                  </span>
                  <span className={cn('absolute bottom-7 left-1/2 hidden -translate-x-1/2 rotate-180 whitespace-nowrap font-display text-xl font-semibold transition-opacity duration-300 [writing-mode:vertical-rl] lg:block', active ? 'opacity-0' : 'opacity-100 delay-300')} aria-hidden="true">{title}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
};

const ForDoctors: React.FC = () => (
  <section className="container-page pt-16 sm:pt-20">
    <Reveal>
      <Notched
        className="aurora p-7 text-ink-foreground sm:p-10 lg:p-14"
        corner={<Link to="/signup?role=doctor" aria-label="Join as a doctor" className={cn(cornerClass, 'bg-spark text-spark-foreground hover:scale-105 [&_svg]:-rotate-45')}><ArrowRight /></Link>}
      >
        <h2 className="max-w-3xl pr-12 text-4xl font-bold leading-none sm:text-5xl">Are you a doctor?</h2>
        <p className="mt-4 max-w-xl text-ink-foreground/85 sm:text-lg">Set your hours and fee, take video calls in the browser, and let {ASSISTANT} bring up a patient's history while you listen.</p>
        <Button asChild size="lg" variant="spark" className="mt-7"><Link to="/signup?role=doctor">Join as a doctor<ArrowRight /></Link></Button>
      </Notched>
    </Reveal>
  </section>
);

export default Landing;
