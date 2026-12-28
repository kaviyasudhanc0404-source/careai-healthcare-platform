import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import NotificationBell from '@/components/notifications/NotificationBell';
import { useAuth } from '@/contexts/AuthContext';
import { apiFetch } from '@/lib/api';
import { isPatientProfileComplete } from '@/lib/profileHelper';

type Role = 'patient' | 'doctor';
const REMINDER: Record<Role, string> = {
  doctor: 'Fill in your details and hours so an admin can approve you.',
  patient: 'Add your phone, date of birth, gender and address.',
};

/** Is the signed-in doctor's or patient's profile still incomplete? */
async function isProfileIncomplete(role: Role): Promise<boolean> {
  if (role === 'doctor') {
    const { doctor } = await apiFetch<{ doctor?: { profileCompleted?: boolean } }>('/api/doctors/profile');
    return !!doctor && !doctor.profileCompleted;
  }
  const { user } = await apiFetch<{ user?: Parameters<typeof isPatientProfileComplete>[0] }>('/api/auth/me');
  return !!user && !isPatientProfileComplete(user);
}

/** Notification bell for patients and doctors */
const NotificationDropdown: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const role = user?.role === 'doctor' || user?.role === 'patient' ? user.role : null;
  const [incomplete, setIncomplete] = useState(false);

  useEffect(() => {
    if (role) isProfileIncomplete(role).then(setIncomplete).catch(() => setIncomplete(false));
  }, [role]);

  return <NotificationBell task={role && incomplete ? { title: 'Finish your profile', text: REMINDER[role], onOpen: () => navigate(`/${role}/profile`) } : undefined} />;
};

export default NotificationDropdown;
