import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { ArrowRight, Calendar, Check } from '@/components/icons';
import { ASSISTANT } from '@/components/brand/Logo';
import Lights from '@/components/brand/Lights';
import { Notched, cornerClass } from '@/components/kit';
import AskBox from './AskBox';
import JourneyDemo, { Voice } from './JourneyDemo';

const EASE = [0.22, 1, 0.36, 1] as const;

/** A word group of the headline that slides up from behind its line */
const Rise: React.FC<{ delay: number; children: React.ReactNode }> = ({ delay, children }) => (
  <span className="inline-flex overflow-hidden px-[0.05em] pb-[0.16em] pt-[0.04em] align-bottom">
    <motion.span className="inline-flex items-center gap-[0.22em]" initial={{ y: '110%' }} animate={{ y: 0 }} transition={{ duration: 0.9, delay, ease: EASE }}>{children}</motion.span>
  </span>
);

/** Small living picture set inside the headline */
const Pill: React.FC<{ className?: string; children: React.ReactNode }> = ({ className, children }) => (
  <span className={cn('inline-flex h-[0.78em] w-[1.75em] translate-y-[0.05em] items-center justify-center overflow-hidden rounded-full', className)}>{children}</span>
);

/** Calendar that ticks itself off, inside the headline */
const Booking: React.FC = () => (
  <motion.span className="flex flex-col text-[0.4em]" animate={{ y: ['25%', '25%', '-25%', '-25%', '25%'] }} transition={{ duration: 4.5, times: [0, 0.4, 0.5, 0.92, 1], repeat: Infinity, ease: 'easeInOut' }}>
    <Calendar className="h-[1.6em] w-[1.6em]" /><Check className="h-[1.6em] w-[1.6em]" strokeWidth={2.4} />
  </motion.span>
);

/**
 * Opening of the home page: the promise, a box to start from, and the whole journey in one strip.
 * On phones Nalan stands in the middle of a lit stage, and the question box sits across its lower edge.
 */
const Hero: React.FC = () => (
  <section className="relative isolate -mt-[4.75rem] pt-[4.75rem]">
    <Lights className="-z-10 max-md:bottom-20 max-md:aurora-stage max-md:rounded-b-[2.75rem] md:[--glow-strength:0.36] md:dark:[--glow-strength:0.46] md:[mask-image:linear-gradient(#000_65%,transparent)]" />
    <div className="container-page pt-5 text-center max-md:flex max-md:flex-col md:pt-7">
      <h1 className="font-display text-[min(9.1vw,clamp(2.25rem,1.4rem+3vw,4.25rem))] font-bold leading-none tracking-[-0.04em] max-md:text-ink-foreground">
        <span className="sr-only">Say how you feel. See who can help.</span>
        <span aria-hidden="true" className="flex flex-col items-center">
          <span className="flex flex-wrap justify-center gap-x-[0.14em]">
            <Rise delay={0}>Say <Pill className="bg-ink-foreground md:bg-ink md:dark:bg-cobalt-200"><Voice live className="scale-[0.38] sm:scale-50 lg:scale-[0.65]" /></Pill></Rise>
            <Rise delay={0.08}>how you feel.</Rise>
          </span>
          <span className="flex flex-wrap justify-center gap-x-[0.14em]">
            <Rise delay={0.18}>See who</Rise>
            <Rise delay={0.26}><Pill className="bg-spark text-spark-foreground"><Booking /></Pill> can help.</Rise>
          </span>
        </span>
      </h1>
      <p className="mx-auto mt-3 max-w-lg animate-fade-up text-balance text-base text-muted-foreground [animation-delay:350ms] max-md:text-ink-foreground/80 sm:text-lg">
        Ask {ASSISTANT}, our health assistant, in your own words. Then book a doctor by video or at the clinic.
      </p>
      <AskBox className="mt-6 animate-fade-up max-md:order-last md:mx-auto md:max-w-[38rem] [animation-delay:450ms]" ideas={['Fever for two days', 'Headache every evening', 'My knee hurts on stairs']} />

      <motion.div initial={{ opacity: 0, y: 60 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.55, ease: EASE }} className="mt-4 text-left md:mt-9">
        <Notched
          className="text-ink-foreground max-md:overflow-visible max-md:[mask:none] md:aurora-stage md:p-7"
          corner={<Link to="/doctors" aria-label="See the doctors" title="See the doctors" className={cn(cornerClass, 'bg-spark text-spark-foreground max-md:hidden hover:scale-105 [&_svg]:-rotate-45 hover:[&_svg]:rotate-0')}><ArrowRight /></Link>}
        >
          <Lights className="max-md:hidden" />
          <JourneyDemo className="relative md:max-lg:pt-10" />
        </Notched>
      </motion.div>
    </div>
  </section>
);

export default Hero;
