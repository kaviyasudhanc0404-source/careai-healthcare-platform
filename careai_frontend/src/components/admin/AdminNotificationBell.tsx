import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Star, Stethoscope, UserPlus } from '@/components/icons';
import NotificationBell, { type NotificationLook } from '@/components/notifications/NotificationBell';
import type { AppNotification } from '@/hooks/useNotifications';

type AdminEvent = NonNullable<NonNullable<AppNotification['metadata']>['type']>;

/** Admin alerts: their own icon and the page they open */
const EVENTS: Record<AdminEvent, NotificationLook & { path: string }> = {
  doctor_registration: { icon: Stethoscope, tone: 'brand', path: '/admin/doctors' },
  patient_registration: { icon: UserPlus, tone: 'good', path: '/admin/patients' },
  appointment: { icon: Calendar, tone: 'ai', path: '/admin/appointments' },
  rating: { icon: Star, tone: 'wait', path: '/admin/ratings' },
};
const eventOf = ({ metadata }: AppNotification) => (metadata?.type ? EVENTS[metadata.type] : undefined);

const AdminNotificationBell: React.FC = () => {
  const navigate = useNavigate();
  return (
    <NotificationBell
      lookOf={eventOf}
      onSelect={(notification, close) => {
        const event = eventOf(notification);
        if (!event) return;
        navigate(event.path);
        close();
      }}
    />
  );
};

export default AdminNotificationBell;
