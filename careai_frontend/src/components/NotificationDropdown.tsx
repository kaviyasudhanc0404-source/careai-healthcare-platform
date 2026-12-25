import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, User } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import NotificationBell from '@/components/notifications/NotificationBell';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { isPatientProfileComplete } from '@/lib/profileHelper';

/** "Complete your profile" reminder per role */
const PROFILE_REMINDER = {
  doctor: {
    title: 'Complete Your Profile and Availability',
    text: 'Your profile is incomplete. Please fill in all required information including specialization, experience, consultation fee, bio, phone, address, education, certifications, languages, and set your availability schedule to submit your profile for admin approval.',
    path: '/doctor/profile',
    Icon: AlertTriangle,
  },
  patient: {
    title: 'Complete Your Profile',
    text: 'Welcome! Please complete your profile by adding your phone number, date of birth, gender, and address to get the best healthcare experience.',
    path: '/patient/profile',
    Icon: User,
  },
} as const;

type ReminderRole = keyof typeof PROFILE_REMINDER;

/** Is the logged-in doctor's or patient's profile still incomplete? */
async function isProfileIncomplete(role: ReminderRole): Promise<boolean> {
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
  const [profileIncomplete, setProfileIncomplete] = useState(false);

  useEffect(() => {
    if (!role) return;
    isProfileIncomplete(role).then(setProfileIncomplete).catch(() => setProfileIncomplete(false));
  }, [role]);

  const reminder = role && profileIncomplete ? PROFILE_REMINDER[role] : null;

  return (
    <NotificationBell
      attention={!!reminder}
      pinned={(close) => {
        if (!reminder) return null;
        const open = () => {
          navigate(reminder.path);
          close();
        };
        return (
          <div
            className="cursor-pointer border-l-4 border-orange-500 bg-orange-50/50 p-4 transition-colors hover:bg-muted/50 dark:bg-orange-900/10"
            onClick={open}
          >
            <div className="flex items-start gap-3">
              <div className="mt-1 rounded-full bg-orange-100 p-2 dark:bg-orange-900/30">
                <reminder.Icon className="h-5 w-5 text-orange-600" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex items-start justify-between gap-2">
                  <h4 className="text-sm font-semibold text-orange-900 dark:text-orange-300">{reminder.title}</h4>
                  <Badge variant="outline" className="border-orange-500 text-xs text-orange-600">Action Required</Badge>
                </div>
                <p className="mb-2 text-xs leading-relaxed text-orange-700 dark:text-orange-400">{reminder.text}</p>
                <Button
                  size="sm"
                  className="mt-2 bg-orange-600 text-xs text-white hover:bg-orange-700"
                  onClick={(e) => {
                    e.stopPropagation();
                    open();
                  }}
                >
                  Complete Now →
                </Button>
              </div>
            </div>
          </div>
        );
      }}
    />
  );
};

export default NotificationDropdown;
