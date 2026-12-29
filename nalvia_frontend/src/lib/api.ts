import { toast } from 'sonner';
import { clearSession, getToken } from '@/lib/session';

/** Address of a service without a "/" at the end; paths begin with one */
const address = (value: string | undefined, local: string) => (value || local).replace(/\/+$/, '');
const API_URL = address(import.meta.env.VITE_API_URL, 'http://localhost:5086');
const ML_URL = address(import.meta.env.VITE_ML_API_URL, 'http://localhost:5000');

/** A request the server refused; the message is ready to be shown */
export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

async function request<T>(url: string, options: RequestInit): Promise<T> {
  const res = await fetch(url, options).catch((error: Error) => {
    if (error.name === 'AbortError') throw error; // the person pressed stop
    throw new Error('No connection. Check your internet and try again.');
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(data?.message || data?.error || 'The server is not available right now. Please try again in a minute.', res.status);
  return data as T;
}

const WAKING = 'server-waking';
let answered = false;
/** On free hosting the server sleeps after a quiet time. Until its first answer, a long wait is explained. */
async function explainWait<T>(work: Promise<T>): Promise<T> {
  if (answered) return work;
  const timer = setTimeout(() => {
    if (!answered) toast.loading('The server is waking up', { id: WAKING, description: 'After a quiet time this can take up to a minute.' });
  }, 5_000);
  try {
    return await work;
  } finally {
    answered = true;
    clearTimeout(timer);
    toast.dismiss(WAKING);
  }
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  try {
    return await explainWait(request<T>(`${API_URL}${path}`, {
      ...options,
      headers: {
        // For file uploads (FormData) the browser must set the multipart Content-Type itself
        ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
        ...options.headers,
        ...(token && { Authorization: `Bearer ${token}` }),
      },
    }));
  } catch (error) {
    // 401 on a signed-in request = session expired
    if (error instanceof ApiError && error.status === 401 && token) {
      clearSession();
      if (!window.location.pathname.includes('/login')) window.location.href = '/login';
    }
    throw error;
  }
}

/** The ML service, which checks skin photos for everybody */
export const mlFetch = <T>(path: string, options: RequestInit = {}) => request<T>(`${ML_URL}${path}`, options);
