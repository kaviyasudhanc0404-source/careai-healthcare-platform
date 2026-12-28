import { useEffect } from 'react';

/** Remembers when an admin list was last opened, so its badge only counts what is new since then */
export function useSeen(page: 'doctors' | 'patients' | 'appointments' | 'ratings') {
  useEffect(() => localStorage.setItem(`admin_lastViewed_${page}`, new Date().toISOString()), [page]);
}
