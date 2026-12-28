import React, { useState } from 'react';
import { format } from 'date-fns';
import { useSeen } from '@/hooks/useAdminPage';
import { useLoad } from '@/hooks/useLoad';
import { ageFrom } from '@/lib/person';
import { send } from '@/lib/send';
import AccountControls from '@/components/admin/AccountControls';
import PersonRow from '@/components/admin/PersonRow';
import ReasonDialog from '@/components/admin/ReasonDialog';
import { BrandLoader } from '@/components/brand/Logo';
import { doctorName, rupees, type DaySchedule } from '@/components/doctors/doctor';
import { RatingLabel } from '@/components/doctors/DoctorCard';
import { Check, Stethoscope } from '@/components/icons';
import { EmptyState, Facts, PageHeader, Paged, PersonAvatar, StatusPill } from '@/components/kit';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { VISIT_KIND } from '@/components/visits/visit';
import VisitFilters from '@/components/visits/VisitFilters';

interface AdminDoctor {
  _id: string; id?: string; name: string; email: string; avatar?: string; specialization?: string; experience?: number; fee?: number;
  rating?: number; totalReviews?: number; isApproved?: boolean; isBlocked?: boolean; profileCompleted?: boolean; createdAt?: string;
  phone?: string; address?: string; bio?: string; education?: string; certifications?: string[]; languages?: string[];
  consultationTypes?: string[]; availability?: DaySchedule[]; dateOfBirth?: string; gender?: string; upiId?: string;
}
type Tab = 'all' | 'review' | 'approved' | 'blocked';

const statusOf = (doctor: AdminDoctor) =>
  doctor.isBlocked ? 'blocked' : doctor.isApproved ? 'approved' : doctor.profileCompleted ? 'review' : 'incomplete';

const DoctorManagement: React.FC = () => {
  useSeen('doctors');
  const { data, reload, failed } = useLoad<{ doctors: AdminDoctor[] }>('/api/admin/doctors');
  const [tab, setTab] = useState<Tab>('all');
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<AdminDoctor | null>(null);

  const doctors = (data?.doctors ?? []).map((doctor) => ({ ...doctor, _id: doctor.id || doctor._id }));
  const count = (name: Tab) => doctors.filter((doctor) => name === 'all' || statusOf(doctor) === name).length;
  const shown = doctors.filter((doctor) =>
    (tab === 'all' || statusOf(doctor) === tab) && `${doctor.name} ${doctor.email} ${doctor.specialization}`.toLowerCase().includes(search.trim().toLowerCase()));
  const done = () => {
    setOpen(null);
    reload();
  };

  return (
    <>
      <PageHeader title="Doctors" description="Approve new doctors and manage accounts." />
      <VisitFilters<Tab>
        tabs={[
          { value: 'all', label: 'All', count: count('all') },
          { value: 'review', label: 'To review', count: count('review') },
          { value: 'approved', label: 'Approved', count: count('approved') },
          { value: 'blocked', label: 'Blocked', count: count('blocked') },
        ]}
        tab={tab} onTab={setTab} search={search} onSearch={setSearch} placeholder="Search name, email, specialty"
      />
      {!data && !failed ? <BrandLoader label="Loading doctors" /> : !shown.length ? (
        <EmptyState icon={Stethoscope} title={doctors.length ? 'No doctor matches' : 'No doctors yet'} />
      ) : (
        <div className="overflow-hidden rounded-panel border bg-card">
          <Paged items={shown}>
            {(doctor) => (
              <PersonRow
                key={doctor._id} name={doctorName(doctor.name)} avatar={doctor.avatar} status={statusOf(doctor)} onOpen={() => setOpen(doctor)}
                line={`${doctor.specialization || 'No specialty yet'}, ${doctor.email}`}
                aside={<RatingLabel rating={doctor.rating ?? 0} count={doctor.totalReviews ?? 0} />}
              />
            )}
          </Paged>
        </div>
      )}
      {open && <DoctorSheet doctor={open} onClose={() => setOpen(null)} onDone={done} />}
    </>
  );
};

const DoctorSheet: React.FC<{ doctor: AdminDoctor; onClose: () => void; onDone: () => void }> = ({ doctor, onClose, onDone }) => {
  const [refusing, setRefusing] = useState(false);
  const status = statusOf(doctor);
  const title = doctorName(doctor.name);
  const age = ageFrom(doctor.dateOfBirth);

  const decide = async (approved: boolean, reason = '') => {
    const ok = await send('PUT', `/api/admin/doctors/${doctor._id}/approve`, approved ? `${title} is approved and has been told` : `${title} has been told what to change`, { approved, reason });
    if (ok) onDone();
    return ok;
  };

  return (
    <Sheet open onOpenChange={(next) => !next && onClose()} title="Doctor" className="max-w-xl">
      <div className="space-y-6 p-5">
        <div className="flex items-center gap-4">
          <PersonAvatar name={doctor.name} src={doctor.avatar} className="h-20 w-20 text-2xl" />
          <div className="min-w-0"><h2 className="text-2xl font-bold">{title}</h2><p className="text-muted-foreground">{doctor.specialization || 'No specialty yet'}</p><StatusPill status={status} className="mt-2" /></div>
        </div>
        {status === 'review' && (
          <div className="flex flex-wrap items-center gap-2 rounded-tile bg-honey-100 p-4">
            <p className="flex-1 basis-40 font-semibold">Check the certificates and details below.</p>
            <Button onClick={() => decide(true)}><Check />Approve</Button>
            <Button variant="outline" onClick={() => setRefusing(true)}>Not yet</Button>
          </div>
        )}
        {doctor.bio && <p className="whitespace-pre-line text-pretty">{doctor.bio}</p>}
        <Facts
          items={[
            ['Certificates', doctor.certifications?.join('\n')],
            ['Education', doctor.education],
            ['Experience', doctor.experience !== undefined && `${doctor.experience} years`],
            ['Fee per visit', doctor.fee !== undefined && rupees(doctor.fee)],
            ['Email', doctor.email],
            ['Phone', doctor.phone],
            ['Clinic address', doctor.address],
            ['Languages', doctor.languages?.join(', ')],
            ['Kinds of visit', doctor.consultationTypes?.map((kind) => VISIT_KIND[kind]?.label ?? kind).join(', ')],
            ['Working hours', doctor.availability?.filter(({ enabled }) => enabled).map(({ day, start, end }) => `${day[0].toUpperCase()}${day.slice(1, 3)} ${start} to ${end}`).join('\n')],
            ['Rating', <RatingLabel key="rating" rating={doctor.rating ?? 0} count={doctor.totalReviews ?? 0} />],
            ['UPI ID', doctor.upiId],
            ['Age', age && `${age} years`],
            ['Joined', doctor.createdAt && format(new Date(doctor.createdAt), 'd MMM yyyy')],
          ]}
        />
        <div className="border-t pt-5"><AccountControls kind="doctor" person={{ ...doctor, name: title }} onDone={onDone} /></div>
      </div>
      {refusing && (
        <ReasonDialog title="Ask for changes" text="Say what is missing or wrong, so the doctor can fix it." action="Send to doctor" email={doctor.email} onConfirm={(reason) => decide(false, reason)} onClose={() => setRefusing(false)} />
      )}
    </Sheet>
  );
};

export default DoctorManagement;
