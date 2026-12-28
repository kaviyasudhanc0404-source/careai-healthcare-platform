import React from 'react';
import { cn } from '@/lib/utils';

const LIGHTS = [
  { place: '-left-[18%] -top-[30%] h-[85%] w-[65%]', glow: '--glow-1' },
  { place: '-right-[16%] -top-[12%] h-[75%] w-[55%] [animation-delay:-9s] [animation-direction:reverse]', glow: '--glow-2' },
  { place: 'bottom-[-38%] left-[24%] h-[80%] w-[60%] [animation-delay:-17s]', glow: '--glow-3' },
];

/** The brand's three lights drifting behind a page, under a fine grid of dots */
const Lights: React.FC<{ className?: string }> = ({ className }) => (
  <div aria-hidden="true" className={cn('pointer-events-none absolute inset-0 overflow-hidden', className)}>
    {LIGHTS.map(({ place, glow }) => (
      <span key={glow} className={cn('absolute animate-drift rounded-full', place)} style={{ background: `radial-gradient(closest-side, hsl(var(${glow}) / var(--glow-strength)), transparent)` }} />
    ))}
    <span className="absolute inset-0 bg-[radial-gradient(hsl(var(--foreground)/0.13)_1px,transparent_1.2px)] [background-size:26px_26px] [mask-image:linear-gradient(#000,transparent_75%)]" />
  </div>
);

export default Lights;
