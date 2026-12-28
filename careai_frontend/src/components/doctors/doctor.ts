import { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';

export interface DaySchedule {
  day: string;
  enabled: boolean;
  start: string;
  end: string;
}

export interface Doctor {
  id: string;
  name: string;
  specialization: string;
  avatar?: string;
  rating: number;
  ratingCount: number;
  patientCount: number;
  experience: number;
  fee: number;
  address?: string;
  availability: DaySchedule[];
  consultationTypes: string[];
}

export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const rupees = (amount = 0) => `₹${amount.toLocaleString('en-IN')}`;

export const worksOn = (schedule: DaySchedule[] | undefined, dayIndex: number) =>
  !!schedule?.some((slot) => slot.enabled && slot.day.toLowerCase() === DAYS[dayIndex].toLowerCase());

/** "Dr. Anbu" once, whether or not the saved name already has the title */
export const doctorName = (name = '') => (/^dr\b/i.test(name) ? name : `Dr. ${name}`);

/** Approved doctors, or null while loading */
export function useDoctors() {
  const [doctors, setDoctors] = useState<Doctor[] | null>(null);
  const [failed, setFailed] = useState(false);
  const load = () => {
    setFailed(false);
    apiFetch<{ doctors: (Partial<Doctor> & { id: string })[] }>('/api/doctors')
      .then(({ doctors }) =>
        setDoctors(doctors.map((d) => ({
          ...d,
          name: d.name || 'Doctor',
          specialization: d.specialization || 'General Medicine',
          rating: d.rating || 0,
          ratingCount: d.ratingCount || 0,
          patientCount: d.patientCount || 0,
          experience: d.experience || 0,
          fee: d.fee || 0,
          availability: d.availability || [],
          consultationTypes: d.consultationTypes || [],
        }))))
      .catch(() => setFailed(true));
  };
  useEffect(load, []);
  return { doctors, failed, reload: load };
}
