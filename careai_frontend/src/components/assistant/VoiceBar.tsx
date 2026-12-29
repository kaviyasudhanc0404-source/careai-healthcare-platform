import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, X } from '@/components/icons';
import { NalanMark } from '@/components/brand/Logo';
import { Button } from '@/components/ui/button';
import { MAX_SECONDS, SPEAKING, type useRecorder } from './useRecorder';

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** Takes the place of the text box while Nalan listens: moving voice bars, the time, cancel and done */
const VoiceBar: React.FC<{ recorder: ReturnType<typeof useRecorder> }> = ({ recorder }) => {
  const { state, level, finish, cancel } = recorder;
  const [seconds, setSeconds] = useState(0);
  const [heard, setHeard] = useState<'waiting' | 'yes' | 'quiet'>('waiting');
  const listening = state === 'listening';

  useEffect(() => {
    if (!listening) return;
    const began = Date.now();
    let spokeAt = 0;
    const timer = setInterval(() => {
      const now = Date.now();
      if (level.current() > SPEAKING) spokeAt = now;
      setSeconds(Math.floor((now - began) / 1000));
      setHeard(now - spokeAt < 1200 ? 'yes' : now - Math.max(spokeAt, began) > 5000 ? 'quiet' : 'waiting');
    }, 200);
    return () => clearInterval(timer);
  }, [listening, level]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const act = { Escape: cancel, Enter: listening && finish }[event.key];
      if (!act) return;
      event.preventDefault();
      act();
    };
    // Before the page's own keys: Escape must not also close the bigger chat
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [cancel, finish, listening]);

  const left = MAX_SECONDS - seconds;
  const status = state === 'starting' ? 'Allow the microphone to start'
    : state === 'writing' ? 'Writing down what you said'
    : left <= 15 ? `${left} seconds left`
    : { waiting: 'Listening, speak now', yes: 'I can hear you', quiet: "I can't hear you. Speak up, or press done" }[heard];

  return (
    <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="flex min-h-11 w-full items-center gap-2 sm:gap-3">
      <Button type="button" variant="ghost" size="icon" onClick={cancel} aria-label="Cancel" title="Cancel (Esc)" className="shrink-0"><X /></Button>
      {state === 'writing' && <NalanMark state="thinking" className="h-8 w-8 shrink-0" />}
      <div className="flex min-w-0 flex-1 flex-col justify-center sm:flex-row sm:items-center sm:justify-start sm:gap-4">
        <span role="status" className={state === 'writing' || state === 'starting' ? 'shimmer-text truncate text-sm font-medium' : 'truncate text-sm font-medium sm:w-44 sm:shrink-0 sm:whitespace-normal sm:leading-tight'}>{status}</span>
        {listening && <Bars level={level} />}
      </div>
      {listening && (
        <>
          <time className="flex shrink-0 items-center gap-1.5 text-sm tabular-nums text-muted-foreground"><span aria-hidden="true" className="h-2 w-2 animate-pulse rounded-full bg-ruby-500" />{clock(seconds)}</time>
          <Button type="button" size="icon" onClick={finish} aria-label="Done speaking" title="Done (Enter)" className="shrink-0"><Check /></Button>
        </>
      )}
    </motion.div>
  );
};

const BAR = 3;
const GAP = 3;

/** The voice as bars that run from right to left, in the three brand lights */
const Bars: React.FC<{ level: React.MutableRefObject<() => number> }> = ({ level }) => {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvas.current!;
    const pen = el.getContext('2d')!;
    const lights = ['--glow-1', '--glow-2', '--glow-3'].map((name) => `hsl(${getComputedStyle(el).getPropertyValue(name)})`);
    let history: number[] = [];
    let smooth = 0;
    let last = 0;
    let frame = 0;

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      const { clientWidth: width, clientHeight: height } = el;
      if (now - last < 45 || !width) return;
      last = now;
      const ratio = window.devicePixelRatio || 1;
      if (el.width !== Math.round(width * ratio)) Object.assign(el, { width: Math.round(width * ratio), height: Math.round(height * ratio) });
      const count = Math.floor(width / (BAR + GAP));
      smooth = Math.max(level.current(), smooth * 0.72);
      history = [...history, smooth].slice(-count);

      const colour = pen.createLinearGradient(0, 0, width, 0);
      lights.forEach((light, i) => colour.addColorStop(i / 2, light));
      pen.setTransform(ratio, 0, 0, ratio, 0, 0);
      pen.clearRect(0, 0, width, height);
      pen.fillStyle = colour;
      for (let i = 0; i < count; i++) {
        const value = history[history.length - count + i] ?? 0;
        // A small ripple keeps the line alive in silence
        const rest = 0.08 + 0.05 * Math.sin(now / 260 + i * 0.55);
        const tall = Math.max(BAR, Math.min(1, Math.max(rest, value ** 0.75)) * height);
        pen.globalAlpha = value > SPEAKING ? 1 : 0.45;
        pen.beginPath();
        pen.roundRect(i * (BAR + GAP), (height - tall) / 2, BAR, tall, BAR / 2);
        pen.fill();
      }
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [level]);

  return <canvas ref={canvas} aria-hidden="true" className="h-7 w-full min-w-0 sm:h-9 sm:flex-1" />;
};

export default VoiceBar;
