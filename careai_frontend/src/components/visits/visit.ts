import { useCallback, useEffect, useState } from 'react';
import { format, isToday, isTomorrow, isYesterday, parseISO } from 'date-fns';
import { toast } from 'sonner';
import { Building, Phone, Video, type IconType } from '@/components/icons';
import { apiFetch } from '@/lib/api';
import { send } from '@/lib/send';

/** Appointment as the API returns it to patients, doctors and admins (each fills a different subset) */
export interface Visit {
  _id: string;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'declined';
  preferredDate: string;
  preferredTime: string;
  consultationType: 'video' | 'in-person' | 'phone';
  symptoms?: string;
  notes?: string;
  declineReason?: string;
  createdAt: string;
  doctor?: { _id?: string; id?: string; name?: string; specialization?: string; avatar?: string; fee?: number; user?: { name?: string; avatar?: string } };
  patient?: { _id?: string; name?: string; email?: string; phone?: string; avatar?: string };
  patientName?: string;
  patientEmail?: string;
  patientPhone?: string;
  patientAge?: number;
  hasRating?: boolean;
  rating?: { rating: number; review?: string } | null;
}

export const VISIT_KIND: Record<string, { label: string; icon: IconType }> = {
  video: { label: 'Video call', icon: Video },
  'in-person': { label: 'Clinic visit', icon: Building },
  phone: { label: 'Phone call', icon: Phone },
};

export const startsAt = (visit: Pick<Visit, 'preferredDate' | 'preferredTime'>) =>
  new Date(`${visit.preferredDate.slice(0, 10)}T${visit.preferredTime || '00:00'}:00`);

export const bySoonest = (a: Visit, b: Visit) => startsAt(a).getTime() - startsAt(b).getTime();
export const byLatest = (a: Visit, b: Visit) => bySoonest(b, a);

/** "Today", "Tomorrow" or "Mon 4 Jan" */
export const dayName = (value: string | Date) => {
  const date = typeof value === 'string' ? parseISO(value) : value;
  if (isToday(date)) return 'Today';
  if (isTomorrow(date)) return 'Tomorrow';
  if (isYesterday(date)) return 'Yesterday';
  return format(date, date.getFullYear() === new Date().getFullYear() ? 'EEE d MMM' : 'd MMM yyyy');
};

export const patientOf = (visit: Visit) => ({
  name: visit.patientName || visit.patient?.name || 'Patient',
  email: visit.patientEmail || visit.patient?.email,
  phone: visit.patientPhone || visit.patient?.phone,
  avatar: visit.patient?.avatar,
  age: visit.patientAge,
});

export const doctorOf = (visit: Visit) => ({
  id: visit.doctor?._id || visit.doctor?.id || '',
  name: visit.doctor?.user?.name || visit.doctor?.name || 'Doctor',
  specialization: visit.doctor?.specialization || '',
  avatar: visit.doctor?.user?.avatar || visit.doctor?.avatar,
  fee: visit.doctor?.fee || 0,
});

/** The signed-in person's appointments; null while loading the first time */
export function useVisits(role: 'patient' | 'doctor') {
  const [visits, setVisits] = useState<Visit[] | null>(null);
  const reload = useCallback(async () => {
    try {
      const data = await apiFetch<{ appointments?: Visit[]; requests?: Visit[] }>(role === 'patient' ? '/api/appointments/me' : '/api/appointments/doctor/requests');
      setVisits(data.appointments ?? data.requests ?? []);
    } catch (error) {
      console.error('Loading appointments failed:', error);
      toast.error('Appointments did not load', { description: 'Check your connection and try again.' });
      setVisits((prev) => prev ?? []);
    }
  }, [role]);
  useEffect(() => void reload(), [reload]);
  return { visits, reload };
}

/** Unread chat messages per appointment, refreshed every 5 s while the tab is open */
export function useUnreadCounts() {
  const [counts, setCounts] = useState<Record<string, number>>({});
  const refresh = useCallback(() => {
    if (document.hidden) return;
    apiFetch<{ unreadCounts: Record<string, number> }>('/api/messages/unread-per-appointment')
      .then(({ unreadCounts }) => setCounts(unreadCounts || {}))
      .catch(() => undefined); // optional badge
  }, []);
  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 5000);
    return () => clearInterval(timer);
  }, [refresh]);
  return { counts, refresh };
}

/** Cancel, accept or decline an appointment; true when it worked */
export const visitAction = (id: string, action: 'cancel' | 'accept' | 'decline', done: string, body?: object) =>
  send('PUT', `/api/appointments/${id}/${action}`, done, body);
