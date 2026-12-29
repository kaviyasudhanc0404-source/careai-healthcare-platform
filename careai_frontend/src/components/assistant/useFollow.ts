import { useCallback, useEffect, useRef, useState } from 'react';

const bottomOf = () => document.documentElement.scrollHeight - window.innerHeight;

/**
 * Keeps the newest message in view while it is written, until the question reaches the top of the screen:
 * a long answer is then read from its beginning. Scrolling up stops it.
 */
export function useFollow() {
  /** The chat's own bar */
  const bar = useRef<HTMLDivElement>(null);
  /** Height that the top bar and the chat's bar cover while scrolling, and a little air */
  const space = () => (bar.current ? parseFloat(getComputedStyle(bar.current).top) + bar.current.offsetHeight + 20 : 0);
  const list = useRef<HTMLDivElement>(null);
  const following = useRef(false);
  /** More of the conversation is below the screen */
  const [below, setBelow] = useState(false);
  /** Something has moved under the chat's bar */
  const [scrolled, setScrolled] = useState(false);

  const jump = useCallback((behavior: ScrollBehavior = 'smooth') => window.scrollTo({ top: bottomOf(), behavior }), []);
  const follow = useCallback(() => { following.current = true; }, []);

  /** Before the chat changes its size: remembers what stands at the top of the screen, or that this is the end */
  const held = useRef<{ row: Element; top: number } | 'end' | null>(null);
  const hold = useCallback(() => {
    const row = [...(list.current?.children ?? [])].find((child) => child.getBoundingClientRect().bottom > space());
    held.current = bottomOf() - window.scrollY < 40 ? 'end' : row ? { row, top: row.getBoundingClientRect().top - space() } : null;
  }, []);
  /** And after it: scrolls back to that */
  const settleView = useCallback(() => {
    if (held.current === 'end') jump('instant');
    else if (held.current) window.scrollBy({ top: held.current.row.getBoundingClientRect().top - space() - held.current.top, behavior: 'instant' });
    held.current = null;
  }, [jump]);

  useEffect(() => {
    let last = window.scrollY;
    const look = () => {
      setBelow(bottomOf() - window.scrollY > 160);
      setScrolled(window.scrollY > 4);
    };
    const onScroll = () => {
      if (window.scrollY < last - 2) following.current = false;
      last = window.scrollY;
      look();
    };
    const grown = new ResizeObserver(() => {
      look();
      if (!following.current) return;
      const questions = list.current?.querySelectorAll('[data-question]');
      const question = questions?.[questions.length - 1];
      const limit = question ? question.getBoundingClientRect().top + window.scrollY - space() : Infinity;
      const target = Math.min(bottomOf(), limit);
      if (target > window.scrollY) window.scrollTo({ top: target, behavior: 'instant' });
    });
    grown.observe(document.body);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      grown.disconnect();
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  return { list, bar, below, scrolled, jump, follow, hold, settleView };
}
