import React, { useId } from 'react';
import { cn } from '@/lib/utils';
import { ASSISTANT, BRAND } from '@/lib/brand';

export { ASSISTANT, BRAND };

const box: React.CSSProperties = { transformBox: 'fill-box' };

/**
 * Nalvia mark: three capsules woven into an N. The first is the patient, the last the doctor,
 * and the one between them is the way ("via"): it runs over the first and under the last.
 */
export const LogoMark: React.FC<{ className?: string; animated?: boolean }> = ({ className, animated }) => {
  const id = useId();
  const grow = animated && 'animate-capsule';
  return (
    <svg viewBox="0 0 48 48" className={cn('h-9 w-9', className)} aria-hidden="true">
      {/* The gaps where one capsule passes the other are cut out, so the mark works on any background */}
      <mask id={`${id}a`} maskUnits="userSpaceOnUse" x="0" y="0" width="48" height="48"><path fill="#fff" d="M0 0h48v48H0z" /><path d="M10.5 11.5 37.5 36.5" stroke="#000" strokeWidth="16.5" strokeLinecap="round" /></mask>
      <mask id={`${id}b`} maskUnits="userSpaceOnUse" x="0" y="0" width="48" height="48"><path fill="#fff" d="M0 0h48v48H0z" /><rect x="28.75" y="1.75" width="17.5" height="44.5" rx="8.75" /></mask>
      <g mask={`url(#${id}a)`}><rect x="4" y="4" width="13" height="40" rx="6.5" className={cn('origin-bottom fill-glow-1', grow)} style={box} /></g>
      <g mask={`url(#${id}b)`}><path d="M10.5 11.5 37.5 36.5" strokeWidth="13" strokeLinecap="round" className={cn('origin-center stroke-glow-2', grow, animated && '[animation-delay:160ms]')} style={box} /></g>
      <rect x="31" y="4" width="13" height="40" rx="6.5" className={cn('origin-top fill-glow-3', grow, animated && '[animation-delay:320ms]')} style={box} />
    </svg>
  );
};

/** Mark + wordmark */
export const Logo: React.FC<{ className?: string; markClassName?: string }> = ({ className, markClassName }) => (
  <span className={cn('inline-flex items-center gap-2.5 font-display text-[1.35rem] font-bold lowercase tracking-[-0.05em]', className)}>
    <LogoMark className={markClassName} />
    {BRAND}
  </span>
);

export type NalanState = 'idle' | 'thinking' | 'writing' | 'still';

const DROPS = ['fill-glow-1', 'fill-glow-2', 'fill-glow-3'];
const VOICE = [{ x: 15.6, h: 8 }, { x: 22.1, h: 14 }, { x: 28.6, h: 8 }];
const DROP_MOVES: Record<NalanState, string> = { idle: 'animate-drop-idle', thinking: 'animate-drop-orbit', writing: 'animate-drop-speak', still: '' };

/**
 * Nalan's icon: three drops of light that flow into one, with a voice in the middle.
 * thinking = the drops part and circle each other; writing = the voice speaks.
 */
export const NalanMark: React.FC<{ state?: NalanState; className?: string }> = ({ state = 'idle', className }) => {
  const id = useId();
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className={cn('h-8 w-8 overflow-visible', className)}>
      {/* Blur, then sharpen the edge: drops that come close melt together */}
      <filter id={id} x="-25%" y="-25%" width="150%" height="150%" colorInterpolationFilters="sRGB">
        <feGaussianBlur stdDeviation="3" />
        <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" />
      </filter>
      <g filter={`url(#${id})`}>
        <g className={cn('origin-center', { idle: 'animate-[spin_18s_linear_infinite]', thinking: 'animate-[spin_1.8s_cubic-bezier(0.5,0.1,0.5,0.9)_infinite]', writing: 'animate-[spin_7s_linear_infinite]', still: '' }[state])}>
          {DROPS.map((fill, i) => (
            <g key={fill} transform={`rotate(${i * 120 - 40} 24 24)`}>
              <circle cx="24" cy="15.5" r="12.5" className={cn('origin-center', fill, DROP_MOVES[state])} style={{ ...box, animationDelay: state === 'thinking' ? undefined : `${i * -0.7}s` }} />
            </g>
          ))}
        </g>
      </g>
      <g className={cn('origin-center fill-[#fff] transition-[transform,opacity] duration-300', state === 'thinking' && 'scale-0 opacity-0')}>
        {VOICE.map(({ x, h }, i) => (
          <rect key={x} x={x} y={24 - h / 2} width="3.8" height={h} rx="1.9" className={cn('origin-center', state === 'writing' && 'animate-voice')} style={{ ...box, animationDelay: `${i * 130}ms` }} />
        ))}
      </g>
    </svg>
  );
};

/** Branded loading state: `full` covers the page while code or data loads */
export const BrandLoader: React.FC<{ label?: string; full?: boolean; className?: string }> = ({ label = 'Loading', full, className }) => (
  <div
    role="status"
    className={cn('flex flex-col items-center justify-center gap-5', full ? 'min-h-[100dvh]' : 'py-20', className)}
  >
    <LogoMark animated className={full ? 'h-20 w-20' : 'h-12 w-12'} />
    <span className="shimmer-text text-sm font-medium">{label}</span>
  </div>
);
