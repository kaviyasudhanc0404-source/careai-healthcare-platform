import { ChangeEvent, useCallback, useState } from 'react';

/** Form values next to the last saved ones, so a page can offer "save" and "undo" only when something changed */
export function useDraft<T extends object>(initial: T) {
  const [saved, setSaved] = useState(initial);
  const [values, setValues] = useState(initial);
  const set = useCallback(<K extends keyof T>(field: K, value: T[K]) => setValues((prev) => ({ ...prev, [field]: value })), []);
  /** Props for a text control */
  const bind = (field: keyof T) => ({
    value: (values[field] ?? '') as string | number,
    onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(field, e.target.value as T[keyof T]),
  });
  /** Take these values as the saved state */
  const commit = useCallback((next: T) => {
    setSaved(next);
    setValues(next);
  }, []);
  return { values, set, bind, commit, reset: () => setValues(saved), dirty: JSON.stringify(saved) !== JSON.stringify(values) };
}
