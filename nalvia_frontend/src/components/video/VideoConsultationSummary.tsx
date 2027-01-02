import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useLoad } from '@/hooks/useLoad';
import { BrandLoader } from '@/components/brand/Logo';
import LogoLink from '@/components/brand/LogoLink';
import { doctorName, rupees } from '@/components/doctors/doctor';
import { ArrowRight, Star, Video } from '@/components/icons';
import { EmptyState, Panel, PersonAvatar } from '@/components/kit';
import Scroller from '@/components/kit/Scroller';
import { Button } from '@/components/ui/button';
import ChatBubble from '@/components/visits/ChatBubble';
import { dayName, doctorOf, patientOf, startsAt, type Visit } from '@/components/visits/visit';
import { to12h } from '@/components/patient/useBooking';

interface Summary {
  isDoctor: boolean;
  session: { duration?: number; status: string; appointment: Visit; chatMessages?: { sender: 'doctor' | 'patient'; senderName: string; message: string; timestamp: string }[] };
}

const VideoConsultationSummary: React.FC = () => {
  const { appointmentId } = useParams();
  const { data, failed } = useLoad<Summary>(`/api/video-consultation/session/${appointmentId}`);
  const home = data?.isDoctor ? '/doctor' : '/patient';

  return (
    <div className="min-h-[100dvh]">
      <header className="container-page flex h-[4.5rem] items-center justify-between"><LogoLink /></header>
      <main className="container-page max-w-4xl pb-16 pt-4">
        {failed && !data ? (
          <EmptyState icon={Video} title="This summary did not open" text="It may belong to someone else, or the link is old." action={<Button asChild><Link to="/">Go home</Link></Button>} className="py-24" />
        ) : !data ? <BrandLoader label="Opening summary" /> : <Details {...data} home={home} />}
      </main>
    </div>
  );
};

const Details: React.FC<Summary & { home: string }> = ({ session, isDoctor, home }) => {
  const { appointment: visit, chatMessages = [], duration, status } = session;
  const doctor = doctorOf(visit);
  const other = isDoctor ? { ...patientOf(visit), line: 'Patient' } : { name: doctorName(doctor.name), avatar: doctor.avatar, line: doctor.specialization };
  const finished = status === 'completed';
  const facts = [
    ['Date', dayName(startsAt(visit))],
    ['Time', to12h(visit.preferredTime)],
    ['Call length', duration ? `${duration} min` : 'Not recorded'],
    ...(!isDoctor && doctor.fee ? [['Fee', rupees(doctor.fee)]] : []),
  ];

  return (
    <div className="space-y-5">
      <section className="animate-fade-up rounded-panel aurora p-7 text-ink-foreground sm:p-12">
        <h1 className="text-4xl font-bold sm:text-6xl">{finished ? 'Visit finished' : status === 'cancelled' ? 'Visit cancelled' : 'You left the call'}</h1>
        <div className="mt-6 flex items-center gap-3"><PersonAvatar name={other.name} src={other.avatar} /><p><span className="block font-semibold">{other.name}</span><span className="block text-sm text-ink-foreground/75">{other.line}</span></p></div>
        <dl className="mt-8 grid grid-cols-2 gap-5 sm:grid-cols-4">
          {facts.map(([label, value]) => <div key={label}><dt className="text-sm text-ink-foreground/75">{label}</dt><dd className="mt-0.5 font-display text-xl font-semibold">{value}</dd></div>)}
        </dl>
      </section>

      {(visit.symptoms || visit.notes) && (
        <Panel title="Reason for the visit">
          {visit.symptoms && <p className="max-w-[65ch]">{visit.symptoms}</p>}
          {visit.notes && <p className="mt-2 max-w-[65ch] text-muted-foreground">{visit.notes}</p>}
        </Panel>
      )}
      {chatMessages.length > 0 && (
        <Panel title="Messages during the call">
          <Scroller down className="max-h-96 space-y-2.5">
            {chatMessages.map((message, index) => <ChatBubble key={index} mine={(message.sender === 'doctor') === isDoctor} name={message.senderName} text={message.message} at={message.timestamp} />)}
          </Scroller>
        </Panel>
      )}

      <div className="flex flex-wrap gap-2.5">
        {!finished && status !== 'cancelled' && <Button asChild><Link to={`/video-consultation/${visit._id}`}><Video />Back to the call</Link></Button>}
        {!isDoctor && finished && <Button asChild><Link to="/patient/appointments"><Star />Rate this visit</Link></Button>}
        <Button asChild variant="outline"><Link to={isDoctor ? '/doctor/appointments' : '/patient/appointments'}>All appointments</Link></Button>
        <Button asChild variant="ghost"><Link to={`${home}/dashboard`}>Dashboard<ArrowRight /></Link></Button>
      </div>
    </div>
  );
};

export default VideoConsultationSummary;
