export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5086';
export const ML_SERVICE_URL = `${import.meta.env.VITE_ML_API_URL || 'http://localhost:5000'}/api`;

export function getAuthToken(): string | null {
  const raw = sessionStorage.getItem('careai_token');
  return raw || null;
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  // For file uploads (FormData) the browser must set the multipart Content-Type itself
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(options.headers || {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    credentials: 'include',
  });
  if (!res.ok) {
    let message = 'Request failed';
    try {
      const data = await res.json();
      message = data?.message || data?.error || message;
    } catch {
      // not a JSON body - keep the default message
    }
    
    // 401 on a logged-in request = session expired: clear it and go to login
    if (res.status === 401 && token) {
      sessionStorage.removeItem('careai_token');
      sessionStorage.removeItem('careai_user');
      // Redirect to login if not already there
      if (!window.location.pathname.includes('/login')) {
        window.location.href = '/login';
      }
    }
    
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}


