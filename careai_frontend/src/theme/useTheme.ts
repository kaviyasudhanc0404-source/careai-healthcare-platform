import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';

const KEY = 'nalvia_theme';
type Theme = 'light' | 'dark';

const read = (): Theme => (document.documentElement.classList.contains('dark') ? 'dark' : 'light');
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

const apply = (next: Theme) => {
  document.documentElement.classList.toggle('dark', next === 'dark');
  localStorage.setItem(KEY, next);
  listeners.forEach((listener) => listener());
};

/** The class itself is set before first paint by the small script in index.html */
export function useTheme() {
  const theme = useSyncExternalStore(subscribe, read);
  /** With a click position the new theme spreads from there as a circle, where the browser can do it */
  const toggle = (from?: { x: number; y: number }) => {
    const next: Theme = read() === 'dark' ? 'light' : 'dark';
    if (!from || !document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return apply(next);
    const reach = Math.hypot(Math.max(from.x, innerWidth - from.x), Math.max(from.y, innerHeight - from.y));
    document.startViewTransition(() => flushSync(() => apply(next))).ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0 at ${from.x}px ${from.y}px)`, `circle(${reach}px at ${from.x}px ${from.y}px)`] },
        { duration: 550, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement: '::view-transition-new(root)' },
      );
    }).catch(() => undefined);
  };
  return { theme, toggle };
}
