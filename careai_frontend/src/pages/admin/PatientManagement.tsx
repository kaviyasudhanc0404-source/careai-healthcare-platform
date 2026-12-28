import React, { useState } from 'react';
import { format } from 'date-fns';
import { useSeen } from '@/hooks/useAdminPage';
import { useLoad } from '@/hooks/useLoad';
import { ageFrom } from '@/lib/person';
import AccountControls from '@/components/admin/AccountControls';
import PersonRow from '@/components/admin/PersonRow';
import { BrandLoader } from '@/components/brand/Logo';
import { Users } from '@/components/icons';
import { EmptyState, Facts, PageHeader, Paged, PersonAvatar, StatusPill } from '@/components/kit';
import { Sheet } from '@/components/ui/sheet';
import VisitFilters from '@/components/visits/VisitFilters';

interface AdminPatient { _id: string; name: string; email: string; phone?: string; avatar?: string; dateOfBirth?: string; address?: string; isBlocked?: boolean; createdAt: string }
type Tab = 'all' | 'active' | 'blocked';

const statusOf = (patient: AdminPatient) => (patient.isBlocked ? 'blocked' : 'active');

const PatientManagement: React.FC = () => {
  useSeen('patients');
  const { data, reload, failed } = useLoad<{ users: AdminPatient[] }>('/api/admin/patients');
  const [tab, setTab] = useState<Tab>('all');
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<AdminPatient | null>(null);

  const patients = data?.users ?? [];
  const inTab = (patient: AdminPatient, name: Tab) => name === 'all' || statusOf(patient) === name;
  const tabs = ([['all', 'All'], ['active', 'Active'], ['blocked', 'Blocked']] as [Tab, string][]).map(([value, label]) => ({ value, label, count: patients.filter((patient) => inTab(patient, value)).length }));
  const shown = patients.filter((patient) => inTab(patient, tab) && `${patient.name} ${patient.email} ${patient.phone}`.toLowerCase().includes(search.trim().toLowerCase()));
  const age = ageFrom(open?.dateOfBirth);

  return (
    <>
      <PageHeader title="Patients" description="Contact details and access. Health data is not shown here." />
      <VisitFilters<Tab> tabs={tabs} tab={tab} onTab={setTab} search={search} onSearch={setSearch} placeholder="Search name, email, phone" />
      {!data && !failed ? <BrandLoader label="Loading patients" /> : !shown.length ? (
        <EmptyState icon={Users} title={patients.length ? 'No patient matches' : 'No patients yet'} />
      ) : (
        <div className="overflow-hidden rounded-panel border bg-card">
          <Paged items={shown}>
            {(patient) => (
              <PersonRow key={patient._id} name={patient.name} avatar={patient.avatar} line={patient.email} aside={`Joined ${format(new Date(patient.createdAt), 'd MMM yyyy')}`} status={statusOf(patient)} onOpen={() => setOpen(patient)} />
            )}
          </Paged>
        </div>
      )}
      {open && (
        <Sheet open onOpenChange={(next) => !next && setOpen(null)} title="Patient" className="max-w-lg">
          <div className="space-y-6 p-5">
            <div className="flex items-center gap-4">
              <PersonAvatar name={open.name} src={open.avatar} className="h-20 w-20 text-2xl" />
              <div className="min-w-0"><h2 className="break-words text-2xl font-bold">{open.name}</h2><StatusPill status={statusOf(open)} className="mt-2" /></div>
            </div>
            <Facts items={[['Email', open.email], ['Phone', open.phone], ['Address', open.address], ['Age', age && `${age} years`], ['Joined', format(new Date(open.createdAt), 'd MMM yyyy')]]} />
            <div className="border-t pt-5"><AccountControls kind="patient" person={open} onDone={() => { setOpen(null); reload(); }} /></div>
          </div>
        </Sheet>
      )}
    </>
  );
};

export default PatientManagement;
