import React, { useCallback, useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { ChevronRight } from '@/components/icons';

/** Less than this is not worth an arrow */
const SLACK = 8;

interface ScrollerProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Scrolls downwards instead of sideways */
  down?: boolean;
  /** May be higher than the screen: its arrows stay in view */
  tall?: boolean;
  /** For the frame around it; `className` is for the part that scrolls */
  wrapClassName?: string;
}

/** A row or list that may not fit. Wherever more is hidden, the edge fades and an arrow points there; a click on it goes on. */
const Scroller: React.FC<ScrollerProps> = ({ down = false, tall, wrapClassName, className, children, ...rest }) => {
  const box = useRef<HTMLDivElement>(null);
  const [hidden, setHidden] = useState({ before: false, after: false });

  const look = useCallback(() => {
    const el = box.current;
    if (!el) return;
    const [at, seen, all] = down ? [el.scrollTop, el.clientHeight, el.scrollHeight] : [el.scrollLeft, el.clientWidth, el.scrollWidth];
    const before = at > SLACK;
    const after = all - seen - at > SLACK;
    setHidden((prev) => (prev.before === before && prev.after === after ? prev : { before, after }));
  }, [down]);

  // Looks again when the box or anything in it changes its size, also when the content is replaced
  useEffect(() => {
    const el = box.current!;
    const sizes = new ResizeObserver(look);
    const watch = () => {
      sizes.disconnect();
      [el, ...el.children].forEach((part) => sizes.observe(part));
    };
    const changes = new MutationObserver(watch);
    changes.observe(el, { childList: true });
    watch();
    return () => {
      sizes.disconnect();
      changes.disconnect();
    };
  }, [look]);

  const go = (way: 1 | -1) => {
    const { clientWidth, clientHeight } = box.current!;
    box.current!.scrollBy(down ? { top: way * clientHeight * 0.7 } : { left: way * clientWidth * 0.7 });
  };

  // Only a hint for the eye and the mouse: the keyboard reaches everything inside without it
  const arrow = (way: 1 | -1) => (
    <span className={cn('pointer-events-none absolute z-10 flex items-center justify-center', down ? 'inset-x-0 bottom-1.5' : cn('inset-y-0', way === 1 ? 'right-1' : 'left-1'))}>
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        data-more
        onClick={() => go(way)}
        className={cn(
          'pointer-events-auto flex h-9 w-9 animate-in items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-colors fade-in hover:bg-primary-hover',
          tall && 'sticky bottom-48 top-36',
        )}
      >
        <span className={down ? 'rotate-90' : way === 1 ? '' : 'rotate-180'}><ChevronRight className="h-[18px] w-[18px] animate-nudge" /></span>
      </button>
    </span>
  );

  return (
    <div className={cn('relative min-w-0', down && 'flex min-h-0 flex-col', wrapClassName)}>
      <div
        ref={box}
        onScroll={look}
        {...rest}
        className={cn('relative scroll-smooth motion-reduce:scroll-auto', down ? 'fade-down min-h-0 flex-auto overflow-y-auto' : 'fade-sides no-scrollbar overflow-x-auto', className)}
        style={{ '--before': hidden.before ? '3rem' : '0rem', '--after': hidden.after ? '3rem' : '0rem' } as React.CSSProperties}
      >
        {children}
      </div>
      {!down && hidden.before && arrow(-1)}
      {hidden.after && arrow(1)}
    </div>
  );
};

export default Scroller;
