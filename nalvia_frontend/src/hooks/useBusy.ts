import { useState } from 'react';
import { toast } from 'sonner';

/** Runs one task at a time: `busy` while it works, and a message when it fails */
export function useBusy() {
  const [busy, setBusy] = useState(false);
  const run = async (task: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await task();
    } catch (error) {
      toast.error((error as Error).message || 'That did not work. Please try again.');
    } finally {
      setBusy(false);
    }
  };
  return { busy, run };
}
