import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  BarChart3, Bell, Calendar, CalendarClock, Camera, FileText, Heart, LayoutDashboard, MessageSquare,
  Settings, Shield, Star, Stethoscope, User, UserCheck, Users, type IconType,
} from '@/components/icons';
import { ASSISTANT } from '@/components/brand/Logo';
import { useAuth } from '@/contexts/AuthContext';
import { usePublicSettings } from '@/hooks/usePublicSettings';
import { apiFetch } from '@/lib/api';
import { isPatientProfileComplete } from '@/lib/profileHelper';

export interface NavItem {
  name: string;
  /** Label under the dock icon */
  short: string;
  href: string;
  icon: IconType;
  /** Nalan's own icon is drawn instead of `icon` */
  assistant?: boolean;
  /** Stays in the dock on phones; the rest move to the menu sheet */
  core?: boolean;
  /** Count shown on the icon (hidden when 0) */
  badge?: number;
  /** Something needs the user's attention */
  alert?: boolean;
}

export interface PortalNav {
  portal: string;
  items: NavItem[];
  userName: string;
  profileHref: string;
}

const REFRESH_MS = 30_000;

/** Loads on every page change and every 30 s, and ignores failures (badges are optional) */
function usePolled<T>(load: () => Promise<T>, initial: T): T {
  const [value, setValue] = useState(initial);
  const { pathname } = useLocation();
  useEffect(() => {
    let active = true;
    const refresh = () => {
      if (document.hidden) return;
      load().then((next) => active && setValue(next)).catch(() => undefined);
    };
    refresh();
    const timer = setInterval(refresh, REFRESH_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
    // `load` is always a module-level function
  }, [pathname, load]);
  return value;
}

/* ---- patient ---- */
const loadUnrated = async () => {
  const { appointments } = await apiFetch<{ appointments: { status: string; hasRating?: boolean }[] }>('/api/appointments/me');
  return appointments.filter((a) => a.status === 'completed' && !a.hasRating).length;
};
const loadPatientProfileState = async () => isPatientProfileComplete((await apiFetch<{ user: Parameters<typeof isPatientProfileComplete>[0] }>('/api/auth/me')).user);

export function usePatientNav(): PortalNav {
  const { user } = useAuth();
  const unrated = usePolled(loadUnrated, 0);
  const profileComplete = usePolled(loadPatientProfileState, true);
  const ratingsEnabled = usePublicSettings()?.enableAppointmentRating ?? true;
  return {
    portal: 'Patient',
    userName: user?.name || '',
    profileHref: '/patient/profile',
    items: [
      { name: 'Dashboard', short: 'Today', href: '/patient/dashboard', icon: LayoutDashboard, core: true },
      { name: `Ask ${ASSISTANT}`, short: ASSISTANT, href: '/patient/symptom-checker', icon: MessageSquare, assistant: true, core: true },
      { name: 'Find doctors', short: 'Doctors', href: '/patient/doctors', icon: Stethoscope, core: true },
      { name: 'Appointments', short: 'Visits', href: '/patient/appointments', icon: Calendar, core: true, badge: ratingsEnabled ? unrated : 0 },
      { name: 'Skin scan', short: 'Skin scan', href: '/patient/skin-prediction', icon: Camera },
      { name: 'Health log', short: 'Log', href: '/patient/health-log', icon: Heart },
      { name: 'Medical documents', short: 'Records', href: '/patient/medical-documents', icon: FileText },
      { name: 'Profile', short: 'Profile', href: '/patient/profile', icon: User, alert: !profileComplete },
    ],
  };
}

/* ---- doctor ---- */
interface DoctorStatus {
  profileCompleted?: boolean;
  availability?: unknown[];
}
const loadDoctorStatus = async () => (await apiFetch<{ doctor: DoctorStatus | null }>('/api/doctors/profile')).doctor;
const loadPendingRequests = async () => {
  const { requests } = await apiFetch<{ requests: { status: string }[] }>('/api/appointments/doctor/requests');
  return requests.filter((r) => r.status === 'pending').length;
};

export function useDoctorNav(): PortalNav {
  const { user } = useAuth();
  const doctor = usePolled<DoctorStatus | null>(loadDoctorStatus, null);
  const pending = usePolled(loadPendingRequests, 0);
  return {
    portal: 'Doctor',
    userName: `Dr. ${user?.name || ''}`,
    profileHref: '/doctor/profile',
    items: [
      { name: 'Today', short: 'Today', href: '/doctor/dashboard', icon: LayoutDashboard, core: true },
      { name: `${ASSISTANT} clinical assistant`, short: ASSISTANT, href: '/doctor/symptom-checker', icon: MessageSquare, assistant: true, core: true },
      { name: 'Patient requests', short: 'Requests', href: '/doctor/patients', icon: UserCheck, core: true, badge: pending },
      { name: 'Appointments', short: 'Visits', href: '/doctor/appointments', icon: Calendar, core: true },
      { name: 'Consultation logs', short: 'Logs', href: '/doctor/consultation-logs', icon: FileText },
      { name: 'Availability', short: 'Hours', href: '/doctor/availability', icon: CalendarClock, alert: !!doctor && !doctor.availability?.length },
      { name: 'Profile', short: 'Profile', href: '/doctor/profile', icon: User, alert: !!doctor && !doctor.profileCompleted },
    ],
  };
}

/* ---- admin ---- */
interface AdminBadges {
  pendingDoctors: number;
  newPatients: number;
  todayAppointments: number;
  newRatings: number;
}
/** Each admin page saves when it was last opened (admin_lastViewed_<page>) so badges only count new items */
const lastViewed = (page: string) => localStorage.getItem(`admin_lastViewed_${page}`) || new Date(0).toISOString();
const loadAdminBadges = () =>
  apiFetch<AdminBadges | null>(`/api/admin/sidebar-badges?${new URLSearchParams({
    lastViewedDoctors: lastViewed('doctors'),
    lastViewedPatients: lastViewed('patients'),
    lastViewedAppointments: lastViewed('appointments'),
    lastViewedRatings: lastViewed('ratings'),
  })}`);

export function useAdminNav(): PortalNav {
  const { user } = useAuth();
  const counts = usePolled<AdminBadges | null>(loadAdminBadges, null);
  return {
    portal: 'Admin',
    userName: user?.name || 'Admin',
    profileHref: '/admin/profile',
    items: [
      { name: 'Overview', short: 'Overview', href: '/admin/dashboard', icon: LayoutDashboard, core: true },
      { name: 'Doctors', short: 'Doctors', href: '/admin/doctors', icon: Stethoscope, core: true, badge: counts?.pendingDoctors },
      { name: 'Patients', short: 'Patients', href: '/admin/patients', icon: Users, core: true, badge: counts?.newPatients },
      { name: 'Appointments', short: 'Visits', href: '/admin/appointments', icon: Calendar, core: true, badge: counts?.todayAppointments },
      { name: 'Ratings and reviews', short: 'Ratings', href: '/admin/ratings', icon: Star, badge: counts?.newRatings },
      { name: 'Notifications', short: 'Notices', href: '/admin/notifications', icon: Bell },
      { name: 'Reports', short: 'Reports', href: '/admin/reports', icon: BarChart3 },
      ...(user?.superAdmin ? [{ name: 'Admin users', short: 'Admins', href: '/admin/create-admin', icon: Shield }] : []),
      { name: 'Settings', short: 'Settings', href: '/admin/settings', icon: Settings },
      { name: 'Profile', short: 'Profile', href: '/admin/profile', icon: User },
    ],
  };
}
