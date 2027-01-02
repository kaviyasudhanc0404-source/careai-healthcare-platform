import { useCallback, useEffect, useLayoutEffect, useState } from 'react';

const KEY = 'nalvia_big_chat';

/** Lower screens, like a phone held sideways, have no room for the bars and the conversation */
const startBig = () => (localStorage.getItem(KEY) ?? (window.matchMedia('(max-height: 30rem)').matches ? '1' : '0')) === '1';

/** The chat as one rounded panel over the window, without the top bar and the dock (`.big-chat` in index.css). The browser remembers the choice. `before` is called while the old size still stands. */
export function useBigChat(before: () => void) {
  const [big, setBig] = useState(startBig);

  useLayoutEffect(() => {
    document.documentElement.classList.toggle('big-chat', big);
    return () => document.documentElement.classList.remove('big-chat');
  }, [big]);

  const choose = useCallback((next: boolean) => {
    before();
    localStorage.setItem(KEY, next ? '1' : '0');
    setBig(next);
  }, [before]);

  useEffect(() => {
    if (!big) return;
    const onKey = (event: KeyboardEvent) => {
      // Already used: it closed a panel or ended a recording
      if (event.key === 'Escape' && !event.defaultPrevented) choose(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [big, choose]);

  return { big, toggle: () => choose(!big) };
}
