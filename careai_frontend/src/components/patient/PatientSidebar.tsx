import React, { useEffect, useState } from 'react';
import { Home, MessageSquare, Users, Camera, Calendar, Heart, FileText, User } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { apiFetch } from '@/lib/api';
import { isPatientProfileComplete } from '@/lib/profileHelper';
import { usePublicSettings } from '@/hooks/usePublicSettings';
import PortalSidebar from '@/components/PortalSidebar';

const PatientSidebar: React.FC = () => {
  const { user } = useAuth();
  const [pendingRatings, setPendingRatings] = useState(0);
  const [profileComplete, setProfileComplete] = useState(true);
  const ratingsEnabled = usePublicSettings()?.enableAppointmentRating ?? true;

  useEffect(() => {
    const refresh = () => {
      apiFetch<{ appointments: { status: string; hasRating?: boolean }[] }>('/api/appointments/me')
        .then((response) => setPendingRatings(response.appointments.filter((a) => a.status === 'completed' && !a.hasRating).length))
        .catch((error) => console.error('Error fetching pending ratings:', error));
      apiFetch<{ user: unknown }>('/api/auth/me')
        .then((response) => setProfileComplete(isPatientProfileComplete(response.user)))
        .catch((error) => console.error('Error fetching patient profile:', error));
    };
    refresh();
    const interval = setInterval(refresh, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <PortalSidebar
      title="CareAI"
      subtitle="Patient Portal"
      logo={Heart}
      userName={user?.name || ''}
      userDetail={user?.email || ''}
      profileHref="/patient/profile"
      items={[
        { name: 'Dashboard', href: '/patient/dashboard', icon: Home },
        { name: 'Symptom Checker', href: '/patient/symptom-checker', icon: MessageSquare },
        { name: 'Find Doctors', href: '/patient/doctors', icon: Users },
        { name: 'Skin Prediction', href: '/patient/skin-prediction', icon: Camera },
        { name: 'Appointments', href: '/patient/appointments', icon: Calendar, badge: ratingsEnabled ? pendingRatings : 0 },
        { name: 'Health Log', href: '/patient/health-log', icon: Heart },
        { name: 'Medical Documents', href: '/patient/medical-documents', icon: FileText },
        { name: 'Profile', href: '/patient/profile', icon: User, alert: !profileComplete }
      ]}
    />
  );
};

export default PatientSidebar;
