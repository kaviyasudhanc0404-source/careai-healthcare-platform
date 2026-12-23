import React, { useEffect, useState } from 'react';
import { LayoutDashboard, User, UserCheck, Calendar, CalendarClock, FileText, Stethoscope, Bot } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { apiFetch } from '@/lib/api';
import PortalSidebar from '@/components/PortalSidebar';

interface DoctorStatus {
  profileCompleted?: boolean;
  availability?: unknown[];
}

const DoctorSidebar: React.FC = () => {
  const { user } = useAuth();
  const [profile, setProfile] = useState<DoctorStatus | null>(null);
  const [pendingRequests, setPendingRequests] = useState(0);

  useEffect(() => {
    apiFetch<{ doctor: DoctorStatus }>('/api/doctors/profile')
      .then((response) => setProfile(response.doctor))
      .catch((error) => console.error('Error fetching doctor profile:', error));

    const fetchPendingRequests = () =>
      apiFetch<{ requests: { status: string }[] }>('/api/appointments/doctor/requests')
        .then((response) => setPendingRequests(response.requests.filter((r) => r.status === 'pending').length))
        .catch((error) => console.error('Error fetching pending requests:', error));
    fetchPendingRequests();
    const interval = setInterval(fetchPendingRequests, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <PortalSidebar
      title="CareAI"
      subtitle="Doctor Portal"
      logo={Stethoscope}
      userName={`Dr. ${user?.name || ''}`}
      userDetail={user?.email || ''}
      profileHref="/doctor/profile"
      items={[
        { name: 'Dashboard', href: '/doctor/dashboard', icon: LayoutDashboard },
        { name: 'Clinical AI Assistant', href: '/doctor/symptom-checker', icon: Bot },
        { name: 'Patient Requests', href: '/doctor/patients', icon: UserCheck, badge: pendingRequests },
        { name: 'Appointments', href: '/doctor/appointments', icon: Calendar },
        { name: 'Consultation Logs', href: '/doctor/consultation-logs', icon: FileText },
        { name: 'Availability', href: '/doctor/availability', icon: CalendarClock, alert: !!profile && !profile.availability?.length },
        { name: 'Profile', href: '/doctor/profile', icon: User, alert: !!profile && !profile.profileCompleted }
      ]}
    />
  );
};

export default DoctorSidebar;
