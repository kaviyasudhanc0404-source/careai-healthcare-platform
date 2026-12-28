import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api';

/** Reads one API address when the page opens; `data` is null until it arrives, `reload` reads it again */
export function useLoad<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  const reload = useCallback(async () => {
    if (!path) return;
    try {
      setData(await apiFetch<T>(path));
      setFailed(false);
    } catch (error) {
      console.error(`Loading ${path} failed:`, error);
      setFailed(true);
      toast.error('This page did not load fully', { id: 'load-failed', description: error instanceof Error ? error.message : undefined });
    }
  }, [path]);
  useEffect(() => void reload(), [reload]);
  return { data, setData, failed, reload };
}
