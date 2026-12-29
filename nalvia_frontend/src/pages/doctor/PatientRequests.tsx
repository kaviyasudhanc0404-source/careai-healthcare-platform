import React, { useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { BrandLoader } from '@/components/brand/Logo';
import { Check, UserCheck } from '@/components/icons';
import { EmptyState, PageHeader } from '@/components/kit';
import { Field } from '@/components/kit/form';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import VisitCard from '@/components/visits/VisitCard';
import VisitFilters from '@/components/visits/VisitFilters';
import { byLatest, bySoonest, patientOf, useVisits, visitAction, type Visit } from '@/components/visits/visit';

type Tab = 'pending' | 'declined';
const REASONS = ['I am not available at this time', 'This is outside my specialty', 'Please visit a hospital for this'];

const PatientRequests: React.FC = () => {
  const { visits, reload } = useVisits('doctor');
  const [tab, setTab] = useState<Tab>('pending');
  const [search, setSearch] = useState('');
  const [declining, setDeclining] = useState<Visit | null>(null);
  const [busy, setBusy] = useState('');

  const all = visits ?? [];
  const count = (status: Tab) => all.filter((visit) => visit.status === status).length;
  const shown = all
    .filter((visit) => visit.status === tab && `${patientOf(visit).name} ${visit.symptoms}`.toLowerCase().includes(search.trim().toLowerCase()))
    .sort(tab === 'pending' ? bySoonest : byLatest);

  const accept = async (visit: Visit) => {
    setBusy(visit._id);
    if (await visitAction(visit._id, 'accept', `Confirmed. ${patientOf(visit).name} has been told.`)) await reload();
    setBusy('');
  };

  return (
    <>
      <PageHeader title="Patient requests" description="Accept a request to put it in your appointments." />
      <VisitFilters<Tab>
        tabs={[{ value: 'pending', label: 'Waiting for you', count: count('pending') }, { value: 'declined', label: 'Declined', count: count('declined') }]}
        tab={tab} onTab={setTab} search={search} onSearch={setSearch} placeholder="Search name or symptom"
      />
      {!visits ? <BrandLoader label="Loading requests" /> : !shown.length ? (
        <EmptyState icon={UserCheck} title={search ? 'Nothing matches' : tab === 'pending' ? 'You have answered everyone' : 'No declined requests'} text={tab === 'pending' && !search ? 'New requests show up here as patients send them.' : undefined} />
      ) : (
        <div className="space-y-3">
          {shown.map((visit) => {
            const patient = patientOf(visit);
            return (
              <VisitCard
                key={visit._id}
                visit={visit}
                person={{ name: patient.name, avatar: patient.avatar, line: [patient.age && `${patient.age} years`, `asked ${formatDistanceToNow(new Date(visit.createdAt), { addSuffix: true })}`].filter(Boolean).join(', ') }}
                facts={[
                  { label: 'Symptoms', value: visit.symptoms },
                  { label: 'Notes', value: visit.notes },
                  { label: 'Phone', value: patient.phone && <a href={`tel:${patient.phone}`} className="hover:underline">{patient.phone}</a> },
                  { label: 'Email', value: patient.email && <a href={`mailto:${patient.email}`} className="hover:underline">{patient.email}</a> },
                  { label: 'Why you declined', value: visit.declineReason },
                ]}
                actions={tab === 'pending' && (
                  <>
                    <Button size="sm" disabled={busy === visit._id} onClick={() => accept(visit)}><Check />Accept</Button>
                    <Button size="sm" variant="outline" onClick={() => setDeclining(visit)}>Decline</Button>
                  </>
                )}
              />
            );
          })}
        </div>
      )}
      {declining && <DeclineDialog visit={declining} onClose={() => setDeclining(null)} onDone={reload} />}
    </>
  );
};

const DeclineDialog: React.FC<{ visit: Visit; onClose: () => void; onDone: () => void }> = ({ visit, onClose, onDone }) => {
  const [reason, setReason] = useState('');
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!(await visitAction(visit._id, 'decline', 'Request declined', { reason: reason.trim() }))) return;
    onDone();
    onClose();
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogTitle>Decline this request?</DialogTitle>
        <DialogDescription>{patientOf(visit).name} will read your reason.</DialogDescription>
        <form onSubmit={submit} className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {REASONS.map((text) => <Button key={text} type="button" size="sm" variant="outline" className="h-auto min-h-9 whitespace-normal py-1.5 text-left" onClick={() => setReason(text)}>{text}</Button>)}
          </div>
          <Field label="Reason" required><Textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} required /></Field>
          <Button type="submit" variant="destructive" className="w-full" disabled={!reason.trim()}>Decline request</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default PatientRequests;
