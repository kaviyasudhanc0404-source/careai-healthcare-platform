import React, { useEffect, useState } from 'react';
import { LayoutDashboard, Users, UserCheck, Calendar, Bell, BarChart3, Settings, Shield, User, Star } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { apiFetch } from '@/lib/api';
import PortalSidebar from '@/components/PortalSidebar';

interface BadgeCounts {
  pendingDoctors: number;
  newPatients: number;
  todayAppointments: number;
  newRatings: number;
}

/** Each admin page saves when it was last opened (admin_lastViewed_<page>) so badges only count new items */
const lastViewed = (page: string) => localStorage.getItem(`admin_lastViewed_${page}`) || new Date(0).toISOString();

const AdminSidebar: React.FC = () => {
  const { user } = useAuth();
  const [counts, setCounts] = useState<BadgeCounts | null>(null);

  useEffect(() => {
    const fetchBadgeCounts = () => {
      const params = new URLSearchParams({
        lastViewedDoctors: lastViewed('doctors'),
        lastViewedPatients: lastViewed('patients'),
        lastViewedAppointments: lastViewed('appointments'),
        lastViewedRatings: lastViewed('ratings')
      });
      apiFetch<BadgeCounts>(`/api/admin/sidebar-badges?${params}`)
        .then(setCounts)
        .catch((error) => console.error('Failed to fetch badge counts:', error));
    };
    fetchBadgeCounts();
    const interval = setInterval(fetchBadgeCounts, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <PortalSidebar
      title="Admin Panel"
      subtitle="Healthcare Management"
      logo={Shield}
      userName={user?.name || 'Admin'}
      userDetail="Administrator"
      profileHref="/admin/profile"
      items={[
        { name: 'Overview', href: '/admin/dashboard', icon: LayoutDashboard },
        { name: 'Doctors', href: '/admin/doctors', icon: Users, badge: counts?.pendingDoctors },
        { name: 'Patients', href: '/admin/patients', icon: UserCheck, badge: counts?.newPatients },
        { name: 'Appointments', href: '/admin/appointments', icon: Calendar, badge: counts?.todayAppointments },
        { name: 'Ratings & Reviews', href: '/admin/ratings', icon: Star, badge: counts?.newRatings },
        ...(user?.superAdmin ? [{ name: 'Admin Users', href: '/admin/create-admin', icon: Shield }] : []),
        { name: 'Notifications', href: '/admin/notifications', icon: Bell },
        { name: 'Reports', href: '/admin/reports', icon: BarChart3 },
        { name: 'Profile', href: '/admin/profile', icon: User },
        { name: 'Settings', href: '/admin/settings', icon: Settings }
      ]}
    />
  );
};

export default AdminSidebar;
