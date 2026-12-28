import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight } from '@/components/icons';
import { ASSISTANT, BRAND, NalanMark } from '@/components/brand/Logo';
import { Reveal } from '@/components/kit';
import { Button } from '@/components/ui/button';

const PROMISES = [
  { title: 'A doctor decides', text: `${ASSISTANT} and the skin scan help you prepare. They never replace the person who examines you, and they say so.` },
  { title: 'Checked before listed', text: 'A doctor appears in the directory only after our team has reviewed and approved the profile.' },
  { title: 'Your records stay yours', text: 'Reports are kept in private storage. Only you can open the files; doctors you book can ask about the details read from them.' },
  { title: 'Plain words', text: 'If a sentence needs a medical dictionary, we rewrite it.' },
];

const About: React.FC = () => (
  <div className="container-page py-10 sm:py-16">
    <div className="grid items-center gap-12 lg:grid-cols-[1.2fr_1fr]">
      <div className="animate-fade-up">
        <h1 className="text-5xl font-bold leading-[0.96] tracking-[-0.038em] sm:text-7xl">Getting care should feel like <span className="text-aurora">a clear road.</span></h1>
        <p className="mt-6 max-w-xl text-lg text-muted-foreground sm:text-xl">
          Most people start with a worry and a search engine. {BRAND} gives them somewhere better to start, and a real doctor at the end of it.
        </p>
      </div>
      <NameArt />
    </div>

    <section className="mt-24 grid gap-10 lg:grid-cols-[1fr_1.6fr]">
      <Reveal><h2 className="text-4xl font-bold sm:text-5xl">What we hold to</h2></Reveal>
      <ul className="divide-y border-y">
        {PROMISES.map(({ title, text }) => (
          <li key={title}><Reveal className="grid gap-1 py-7 sm:grid-cols-[14rem_1fr] sm:gap-6"><h3 className="text-xl font-semibold">{title}</h3><p className="text-muted-foreground">{text}</p></Reveal></li>
        ))}
      </ul>
    </section>

    <Reveal className="mt-24 grid items-center gap-8 rounded-panel bg-aqua-100 p-8 sm:grid-cols-[auto_1fr] sm:p-14">
      <NalanMark className="h-28 w-28 sm:h-40 sm:w-40" />
      <div>
        <h2 className="text-3xl font-bold sm:text-4xl">Meet {ASSISTANT}</h2>
        <p className="mt-3 max-w-xl text-lg text-muted-foreground">Nalan means well-being in Tamil. Three drops of light flow into one: what you feel, what medicine knows and the doctor you meet. They circle while it thinks and speak while it answers.</p>
        <Button asChild variant="secondary" size="lg" className="mt-6"><Link to="/signup">Say hello<ArrowRight /></Link></Button>
      </div>
    </Reveal>
  </div>
);

const CAPSULES = [
  { word: 'nal', meaning: 'good, in Tamil', look: 'bg-cobalt-600 text-[#fff]' },
  { word: 'via', meaning: 'a way through', look: 'mt-14 bg-spark text-spark-foreground' },
];

/** The logo's capsules, each with the half of the name it stands for */
const NameArt: React.FC = () => (
  <div className="mx-auto flex h-[24rem] w-full max-w-sm gap-4 sm:h-[28rem]">
    {CAPSULES.map(({ word, meaning, look }, i) => (
      <motion.div
        key={word} style={{ originY: i ? 0 : 1 }}
        initial={{ scaleY: 0.4, opacity: 0 }} animate={{ scaleY: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 80, damping: 15, delay: i * 0.15 }}
        className={`flex flex-1 flex-col items-center justify-end rounded-full pb-16 text-center ${look}`}
      >
        <span className="font-display text-6xl font-bold tracking-tighter">{word}</span><span className="mt-1">{meaning}</span>
      </motion.div>
    ))}
  </div>
);

export default About;
