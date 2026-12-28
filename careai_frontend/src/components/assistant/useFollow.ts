import { useCallback, useEffect, useRef, useState } from 'react';

/** Space the top bar and the chat's own bar take, above a question that is scrolled to the top */
const TOP_SPACE = 150;
const bottomOf = () => document.documentElement.scrollHeight - window.innerHeight;

/**
 * Keeps the newest message in view while it is written, until the question reaches the top of the screen:
 * a long answer is then read from its beginning. Scrolling up stops it.
 */
export function useFollow() {
  const list = useRef<HTMLDivElement>(null);
  const following = useRef(false);
  /** More of the conversation is below the screen */
  const [below, setBelow] = useState(false);
  /** Something has moved under the chat's bar */
  const [scrolled, setScrolled] = useState(false);

  const jump = useCallback((behavior: ScrollBehavior = 'smooth') => window.scrollTo({ top: bottomOf(), behavior }), []);
  const follow = useCallback(() => { following.current = true; }, []);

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
      const limit = question ? question.getBoundingClientRect().top + window.scrollY - TOP_SPACE : Infinity;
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

  return { list, below, scrolled, jump, follow };
}
