import React from 'react';
import { useLoad } from '@/hooks/useLoad';
import { downloadCsv } from '@/lib/download';
import VisitSplit, { type AdminStats } from '@/components/admin/VisitSplit';
import { BrandLoader } from '@/components/brand/Logo';
import { Calendar, Download, RefreshCw, Stethoscope, Users } from '@/components/icons';
import { EmptyState, PageHeader, Panel, StatStrip } from '@/components/kit';
import { BarList } from '@/components/kit/charts';
import { Button } from '@/components/ui/button';

const ReportsAnalytics: React.FC = () => {
  const { data: stats, failed, reload } = useLoad<AdminStats>('/api/admin/stats');
  if (!stats) return failed ? <EmptyState icon={Calendar} title="The figures did not load" action={<Button onClick={reload}>Try again</Button>} className="py-24" /> : <BrandLoader label="Counting" />;

  const { overview, trends, appointments, specialties } = stats;
  const doctors = overview.totalUsers - overview.totalPatients;
  const rate = (part: number) => (appointments.total ? Math.round((part / appointments.total) * 100) : 0);

  const download = () =>
    downloadCsv('report', [
      ['Patients', overview.totalPatients], ['Doctors', doctors], ['Approved doctors', overview.activeDoctors], ['Visits today', overview.todayAppointments],
      ['Appointments', appointments.total], ['Finished', appointments.completed], ['Waiting', appointments.pending], ['Cancelled', appointments.cancelled],
      ...specialties.map(({ specialty, count }) => [`Approved doctors in ${specialty}`, count]),
    ].map(([Figure, Value]) => ({ Figure, Value })));

  return (
    <>
      <PageHeader title="Reports" actions={<><Button variant="ghost" onClick={reload}><RefreshCw />Refresh</Button><Button onClick={download}><Download />Download</Button></>} />
      <StatStrip
        stats={[
          { label: 'Patients', value: overview.totalPatients.toLocaleString('en-IN'), icon: Users, tone: 'ai', hint: `${trends.patientTrend}% joined in the last 30 days` },
          { label: 'Doctors', value: doctors, icon: Stethoscope, tone: 'good', hint: `${overview.activeDoctors} approved, ${trends.doctorTrend}% joined in the last 30 days` },
          { label: 'Appointments', value: appointments.total.toLocaleString('en-IN'), icon: Calendar, hint: `${overview.todayAppointments} today` },
        ]}
      />
      <div className="grid items-start gap-4 sm:gap-5 lg:grid-cols-12">
        <Panel title={appointments.total ? `${rate(appointments.completed)}% of appointments were finished` : 'Appointments'} description={appointments.total ? `${rate(appointments.cancelled)}% were cancelled.` : undefined} className="lg:col-span-7">
          {appointments.total ? <VisitSplit counts={appointments} /> : <EmptyState icon={Calendar} title="No bookings yet" />}
        </Panel>
        <Panel title="Approved doctors by specialty" className="lg:col-span-5">
          {specialties.length ? <BarList items={specialties.map(({ specialty, count }) => ({ label: specialty, value: count }))} /> : <EmptyState icon={Stethoscope} title="No approved doctors yet" />}
        </Panel>
      </div>
    </>
  );
};

export default ReportsAnalytics;
