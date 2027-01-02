import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { isSameDay } from 'date-fns';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api';
import { usePublicSettings } from '@/hooks/usePublicSettings';
import AppointmentChat from '@/components/AppointmentChat';
import { RatingDialog } from '@/components/RatingDialog';
import { BrandLoader } from '@/components/brand/Logo';
import { doctorName, rupees } from '@/components/doctors/doctor';
import { Calendar, Plus, Star, Video } from '@/components/icons';
import { EmptyState, PageHeader } from '@/components/kit';
import { confirmAction } from '@/components/kit/confirm';
import { Stars } from '@/components/kit/form';
import { Button } from '@/components/ui/button';
import VisitCard, { ChatButton } from '@/components/visits/VisitCard';
import VisitFilters from '@/components/visits/VisitFilters';
import { byLatest, bySoonest, doctorOf, startsAt, useUnreadCounts, useVisits, visitAction, type Visit } from '@/components/visits/visit';

type Tab = 'upcoming' | 'completed' | 'cancelled';

/** A request the doctor never answered ends at its start time (the server records this too) */
const lapsed = (visit: Visit) => visit.status === 'pending' && startsAt(visit) < new Date();
const tabOf = (visit: Visit): Tab =>
  visit.status === 'completed' ? 'completed' : ['cancelled', 'declined'].includes(visit.status) || lapsed(visit) ? 'cancelled' : 'upcoming';

const PatientAppointments: React.FC = () => {
  const navigate = useNavigate();
  const { state, pathname } = useLocation();
  const ratingsEnabled = usePublicSettings()?.enableAppointmentRating ?? true;
  const { visits, reload } = useVisits('patient');
  const { counts, refresh } = useUnreadCounts();
  // A link such as ?visit=<id> opens the details of that visit, until another tab is picked
  const [params] = useSearchParams();
  const wanted = visits?.find((visit) => visit._id === params.get('visit'));
  const [picked, setTab] = useState<Tab>();
  const tab = picked ?? (wanted ? tabOf(wanted) : 'upcoming');
  const [search, setSearch] = useState('');
  const [day, setDay] = useState<Date>();
  const [chat, setChat] = useState<Visit | null>(null);
  const [rating, setRating] = useState<Visit | null>(null);

  // The doctor profile page links straight into a chat
  const openId = state?.openChatForAppointment;
  useEffect(() => {
    const target = openId && visits?.find((visit) => visit._id === openId);
    if (!target) return;
    setChat(target);
    navigate(pathname, { replace: true, state: {} });
  }, [openId, visits, navigate, pathname]);

  const cancel = async (visit: Visit) => {
    const ok = await confirmAction({ title: 'Cancel this appointment?', text: `${doctorName(doctorOf(visit).name)} will be told. You can book again at any time.`, action: 'Cancel appointment' });
    if (ok && (await visitAction(visit._id, 'cancel', 'Appointment cancelled'))) reload();
  };

  const rate = async (visit: Visit) => {
    try {
      const { canRate, reason } = await apiFetch<{ canRate: boolean; reason?: string }>(`/api/ratings/can-rate/${visit._id}`);
      if (!canRate) return void toast.info(reason || 'This visit cannot be rated');
    } catch {
      // the server checks again when the rating is sent
    }
    setRating(visit);
  };

  const needsRating = (visit: Visit) => ratingsEnabled && visit.status === 'completed' && !visit.hasRating;
  const all = visits ?? [];
  const count = (name: Tab) => all.filter((visit) => tabOf(visit) === name).length;
  const waiting = all.filter(needsRating).length;
  const shown = all
    .filter((visit) => {
      const { name, specialization } = doctorOf(visit);
      return tabOf(visit) === tab && (!day || isSameDay(startsAt(visit), day)) && `${name} ${specialization}`.toLowerCase().includes(search.trim().toLowerCase());
    })
    .sort(tab === 'upcoming' ? bySoonest : byLatest);

  return (
    <>
      <PageHeader title="Appointments" actions={<Button asChild><Link to="/patient/doctors"><Plus />Book a visit</Link></Button>} />
      <VisitFilters<Tab>
        tabs={[
          { value: 'upcoming', label: 'Upcoming', count: count('upcoming') },
          { value: 'completed', label: 'Finished', count: count('completed') },
          { value: 'cancelled', label: 'Cancelled', count: count('cancelled') },
        ]}
        tab={tab} onTab={setTab} search={search} onSearch={setSearch} placeholder="Search doctors" day={day} onDay={setDay}
      />

      {waiting > 0 && tab !== 'completed' && (
        <button type="button" onClick={() => setTab('completed')} className="mb-5 flex w-full items-center gap-3 rounded-tile bg-honey-100 p-4 text-left font-semibold text-honey-800">
          <Star className="h-5 w-5 shrink-0" />{waiting === 1 ? 'One finished visit is waiting for your rating' : `${waiting} finished visits are waiting for your rating`}
        </button>
      )}

      {!visits ? <BrandLoader label="Loading appointments" /> : !shown.length ? (
        <EmptyState
          icon={Calendar}
          title={search || day ? 'Nothing matches' : tab === 'upcoming' ? 'No visits planned' : 'Nothing here yet'}
          text={search || day ? 'Try another name or day.' : tab === 'upcoming' ? 'Find a doctor and pick a time that suits you.' : undefined}
          action={tab === 'upcoming' && !search && !day && <Button asChild><Link to="/patient/doctors">Find a doctor</Link></Button>}
        />
      ) : (
        <div className="space-y-3">
          {shown.map((visit) => {
            const doctor = doctorOf(visit);
            const confirmed = visit.status === 'confirmed';
            return (
              <VisitCard
                key={visit._id}
                visit={visit}
                defaultOpen={visit === wanted && !picked}
                status={lapsed(visit) ? 'cancelled' : visit.status}
                person={{ name: doctorName(doctor.name), avatar: doctor.avatar, line: `${doctor.specialization}${doctor.fee ? `, ${rupees(doctor.fee)}` : ''}` }}
                facts={[
                  ['Symptoms', visit.symptoms],
                  ['Notes', visit.notes],
                  ['Reason', tab === 'cancelled' && (visit.declineReason || (lapsed(visit) && 'The doctor did not answer before the start time'))],
                  ['Your rating', visit.rating?.rating && <Stars value={visit.rating.rating} className="mt-1" />],
                ]}
                actions={
                  <>
                    {tab === 'upcoming' && confirmed && visit.consultationType === 'video' && <Button size="sm" onClick={() => navigate(`/video-consultation/${visit._id}`)}><Video />Join call</Button>}
                    {tab === 'upcoming' && confirmed && <ChatButton unread={counts[visit._id]} onClick={() => setChat(visit)} />}
                    {needsRating(visit) && <Button size="sm" onClick={() => rate(visit)}><Star />Rate visit</Button>}
                    {tab !== 'upcoming' && doctor.id && <Button size="sm" variant="outline" onClick={() => navigate(`/patient/doctor-profile/${doctor.id}`)}>Book again</Button>}
                  </>
                }
                moreActions={
                  <>
                    {tab === 'upcoming' && <Button size="sm" variant="outline" className="text-destructive" onClick={() => cancel(visit)}>Cancel</Button>}
                    {tab === 'completed' && visit.consultationType === 'video' && <Button size="sm" variant="outline" onClick={() => navigate(`/video-consultation/summary/${visit._id}`)}>Call summary</Button>}
                  </>
                }
              />
            );
          })}
        </div>
      )}

      {chat && <AppointmentChat appointmentId={chat._id} name={doctorName(doctorOf(chat).name)} onClose={() => { setChat(null); refresh(); }} />}
      {rating && <RatingDialog appointmentId={rating._id} doctorId={doctorOf(rating).id} doctorName={doctorOf(rating).name} onClose={() => setRating(null)} onSuccess={reload} />}
    </>
  );
};

export default PatientAppointments;
