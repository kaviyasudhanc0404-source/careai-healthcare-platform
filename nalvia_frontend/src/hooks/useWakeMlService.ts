import { useEffect } from 'react';
import { mlFetch } from '@/lib/api';

/**
 * For screens that will need the ML service soon. It sleeps when nobody uses it, and wakes up while the person
 * is still choosing a photo or writing a question.
 */
export function useWakeMlService() {
  useEffect(() => {
    mlFetch('/api/health').catch(() => undefined); // the real request reports what is wrong
  }, []);
}
