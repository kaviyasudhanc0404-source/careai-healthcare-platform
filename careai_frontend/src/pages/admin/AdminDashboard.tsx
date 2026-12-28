import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useLoad } from '@/hooks/useLoad';
import { greeting } from '@/lib/person';
import VisitSplit, { type AdminStats } from '@/components/admin/VisitSplit';
import { ArrowRight, BarChart3, Calendar, Megaphone, Settings, Star, Stethoscope, Users } from '@/components/icons';
import { EmptyState, LaunchTile, MoreLink, PageHeader, Panel, PersonAvatar, StatStrip } from '@/components/kit';
import { doctorName } from '@/components/doctors/doctor';
import { Button } from '@/components/ui/button';

interface DoctorRow { id?: string; _id?: string; name: string; specialization?: string; avatar?: string; isApproved: boolean; isBlocked?: boolean; profileCompleted?: boolean }

const AdminDashboard: React.FC = () => {
  const { user } = useAuth();
  const { data: stats } = useLoad<AdminStats>('/api/admin/stats');
  const { data: doctors } = useLoad<{ doctors: DoctorRow[] }>('/api/admin/doctors');
  const waiting = doctors?.doctors.filter((doctor) => !doctor.isApproved && !doctor.isBlocked && doctor.profileCompleted) ?? [];

  return (
    <>
      <PageHeader title={greeting(user?.name?.split(' ')[0])} />
      <StatStrip
        loading={!stats}
        stats={[
          { label: 'Visits today', value: stats?.overview.todayAppointments, icon: Calendar },
          { label: 'Approved doctors', value: stats?.overview.activeDoctors, icon: Stethoscope, tone: 'good' },
          { label: 'Patients', value: stats?.overview.totalPatients.toLocaleString('en-IN'), icon: Users, tone: 'ai', hint: stats && `${stats.trends.patientTrend}% joined in the last 30 days` },
          { label: 'Waiting for approval', value: doctors ? waiting.length : 0, icon: Star, tone: 'wait' },
        ]}
      />

      <div className="grid gap-4 sm:gap-5 lg:grid-cols-12">
        <section className="flex flex-col gap-6 aurora rounded-panel p-7 text-ink-foreground sm:p-10 lg:col-span-5">
          <h2 className="text-3xl font-bold">{waiting.length ? 'Doctors to review' : 'No doctors to review'}</h2>
          {waiting.length > 0 ? (
            <ul className="space-y-4">
              {waiting.slice(0, 3).map((doctor) => (
                <li key={doctor.id ?? doctor._id} className="flex items-center gap-3">
                  <PersonAvatar name={doctor.name} src={doctor.avatar} />
                  <p className="min-w-0"><span className="block truncate font-semibold">{doctorName(doctor.name)}</span><span className="block truncate text-sm text-ink-foreground/75">{doctor.specialization}</span></p>
                </li>
              ))}
            </ul>
          ) : <p className="text-ink-foreground/75">Doctors appear here once they finish their profile.</p>}
          <Button asChild variant="spark" className="mt-auto self-start"><Link to="/admin/doctors">{waiting.length ? `Review ${waiting.length}` : 'All doctors'}<ArrowRight /></Link></Button>
        </section>
        <Panel title="All appointments" action={<MoreLink to="/admin/reports">Reports</MoreLink>} className="flex flex-col justify-between lg:col-span-7">
          {stats?.appointments.total ? (
            <>
              <p className="mb-6"><span className="font-display text-6xl font-bold tabular-nums tracking-tight">{stats.appointments.total.toLocaleString('en-IN')}</span><span className="ml-2 text-muted-foreground">booked so far</span></p>
              <VisitSplit counts={stats.appointments} />
            </>
          ) : <EmptyState icon={Calendar} title={stats ? 'No bookings yet' : 'Counting'} />}
        </Panel>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4 sm:mt-5 sm:gap-5 lg:grid-cols-4">
        <LaunchTile to="/admin/patients" icon={Users} title="Patients" text="Accounts and access" tone="ai" />
        <LaunchTile to="/admin/notifications" icon={Megaphone} title="Send a notice" text="To patients, doctors or both" tone="wait" />
        <LaunchTile to="/admin/reports" icon={BarChart3} title="Reports" text="Figures to download" tone="good" />
        <LaunchTile to="/admin/settings" icon={Settings} title="Settings" text="Sign-up, booking and email" />
      </div>
    </>
  );
};

export default AdminDashboard;
