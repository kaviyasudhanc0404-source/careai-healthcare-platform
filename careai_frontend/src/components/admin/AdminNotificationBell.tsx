import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Star, Stethoscope, UserPlus } from 'lucide-react';
import NotificationBell, { NotificationIcon } from '@/components/notifications/NotificationBell';
import { AppNotification } from '@/hooks/useNotifications';

type AdminEvent = NonNullable<NonNullable<AppNotification['metadata']>['type']>;

/** Admin alerts: their own icon and the page they open */
const ADMIN_EVENTS: Record<AdminEvent, NotificationIcon & { path: string }> = {
  doctor_registration: { icon: <Stethoscope className="h-5 w-5 text-blue-600" />, bg: 'bg-blue-100 dark:bg-blue-900/30', path: '/admin/doctors' },
  patient_registration: { icon: <UserPlus className="h-5 w-5 text-green-600" />, bg: 'bg-green-100 dark:bg-green-900/30', path: '/admin/patients' },
  appointment: { icon: <Calendar className="h-5 w-5 text-purple-600" />, bg: 'bg-purple-100 dark:bg-purple-900/30', path: '/admin/appointments' },
  rating: { icon: <Star className="h-5 w-5 text-yellow-600" />, bg: 'bg-yellow-100 dark:bg-yellow-900/30', path: '/admin/ratings' },
};

const eventOf = (n: AppNotification) => (n.metadata?.type ? ADMIN_EVENTS[n.metadata.type] : undefined);

const AdminNotificationBell: React.FC = () => {
  const navigate = useNavigate();
  return (
    <NotificationBell
      getIcon={(n) => eventOf(n) ?? null}
      onSelect={(n, close) => {
        const event = eventOf(n);
        if (!event) return;
        navigate(event.path);
        close();
      }}
    />
  );
};

export default AdminNotificationBell;
