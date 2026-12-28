import React from 'react';
import { SplitBar } from '@/components/kit/charts';

export interface AdminStats {
  overview: { totalUsers: number; activeDoctors: number; totalPatients: number; todayAppointments: number; totalAppointments: number };
  trends: { doctorTrend: number; patientTrend: number; activeDoctorTrend: number };
  appointments: { total: number; completed: number; cancelled: number; pending: number };
  specialties: { specialty: string; count: number; percentage: number }[];
}

/** How all appointments ended up; "Other" is confirmed for later or was declined */
const VisitSplit: React.FC<{ counts: AdminStats['appointments'] }> = ({ counts: { total, completed, pending, cancelled } }) => (
  <SplitBar
    parts={[
      { label: 'Finished', value: completed, color: 'bg-cobalt-500' },
      { label: 'Other', value: Math.max(0, total - completed - pending - cancelled), color: 'bg-aqua-400 dark:bg-[hsl(191_86%_41%)]' },
      { label: 'Waiting', value: pending, color: 'bg-honey-400 dark:bg-[hsl(39_84%_43%)]' },
      { label: 'Cancelled', value: cancelled, color: 'bg-ruby-500' },
    ]}
  />
);

export default VisitSplit;
