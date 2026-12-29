import { toast } from 'sonner';
import { apiFetch } from '@/lib/api';

/** Changes something on the server and says how it went; true when it worked */
export async function send(method: 'POST' | 'PUT' | 'DELETE', path: string, done: string, body?: object) {
  try {
    await apiFetch(path, { method, ...(body && { body: JSON.stringify(body) }) });
    toast.success(done);
    return true;
  } catch (error) {
    toast.error('That did not work', { description: error instanceof Error ? error.message : 'Please try again.' });
    return false;
  }
}
