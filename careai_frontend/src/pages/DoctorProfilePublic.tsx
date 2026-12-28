import React, { ReactNode, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useLoad } from '@/hooks/useLoad';
import { BRAND, BrandLoader } from '@/components/brand/Logo';
import { doctorName, rupees, type Doctor } from '@/components/doctors/doctor';
import { RatingLabel, WeekDots } from '@/components/doctors/DoctorCard';
import { ArrowLeft, Building, Calendar, MessageCircle, Stethoscope, Video } from '@/components/icons';
import { EmptyState, Panel, PersonAvatar } from '@/components/kit';
import BookingDialog from '@/components/patient/BookingDialog';
import { Button } from '@/components/ui/button';
import { doctorOf, useVisits } from '@/components/visits/visit';

type FullDoctor = Partial<Doctor> & { _id?: string; name: string; bio?: string; education?: string | string[]; certifications?: string[]; languages?: string[] };

const DoctorProfilePublic: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data, failed } = useLoad<{ doctor: FullDoctor }>(`/api/doctors/${id}`);
  const { visits } = useVisits('patient');
  const [booking, setBooking] = useState(false);

  if (failed || (data && !data.doctor)) {
    return <EmptyState icon={Stethoscope} title="This doctor is not available" text="They may have left, or the link is old." action={<Button asChild><Link to="/patient/doctors">See all doctors</Link></Button>} className="py-24" />;
  }
  if (!data) return <BrandLoader label="Opening profile" />;

  const { name, avatar, bio, address, specialization = 'General Medicine', fee = 0, rating = 0, ratingCount = 0, experience = 0, availability = [], consultationTypes = [], certifications = [], languages = [] } = data.doctor;
  const title = doctorName(name);
  const education = [data.doctor.education ?? []].flat().flatMap((line) => line.split('\n')).filter(Boolean);
  // Chat opens once the doctor has confirmed a visit
  const confirmed = visits?.find((visit) => visit.status === 'confirmed' && doctorOf(visit).id === id);

  return (
    <>
      <Button variant="ghost" size="sm" className="-ml-3 mb-3" onClick={() => navigate(-1)}><ArrowLeft />Back</Button>
      <div className="grid items-start gap-4 sm:gap-5 lg:grid-cols-12">
        <header className="flex animate-fade-up flex-col gap-6 rounded-panel bg-cobalt-100 p-7 sm:flex-row sm:items-center sm:p-10 lg:col-span-8">
          <PersonAvatar name={name} src={avatar} className="h-28 w-28 text-4xl sm:h-40 sm:w-40 sm:text-5xl" />
          <div className="min-w-0">
            <h1 className="text-4xl font-bold leading-none sm:text-5xl">{title}</h1>
            <p className="mt-2 text-xl font-semibold text-cobalt-700">{specialization}</p>
            <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1"><RatingLabel rating={rating} count={ratingCount} className="text-base" /><span>{experience > 0 ? `${experience} years of practice` : `New on ${BRAND}`}</span></p>
          </div>
        </header>

        <aside className="animate-fade-up rounded-panel border bg-card p-6 lg:sticky lg:top-24 lg:col-span-4 lg:row-span-2">
          <p><span className="font-display text-5xl font-bold tracking-tight">{rupees(fee)}</span><span className="ml-2 text-muted-foreground">a visit</span></p>
          <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-muted-foreground">
            {consultationTypes.includes('video') && <li className="flex items-center gap-2"><Video className="h-5 w-5" />Video call</li>}
            {consultationTypes.includes('in-person') && <li className="flex items-center gap-2"><Building className="h-5 w-5" />At the clinic</li>}
          </ul>
          <WeekDots schedule={availability} className="my-5" />
          <Button size="lg" className="w-full" onClick={() => setBooking(true)}><Calendar />Book a visit</Button>
          <Button variant="outline" size="lg" className="mt-2.5 w-full" disabled={!confirmed} onClick={() => navigate('/patient/appointments', { state: { openChatForAppointment: confirmed?._id } })}><MessageCircle />Message</Button>
          {!confirmed && <p className="mt-2.5 text-center text-xs text-muted-foreground">You can message after the doctor confirms a visit.</p>}
        </aside>

        <Panel className="lg:col-span-8">
          <div className="space-y-7">
            {bio && <Fact title="About"><p className="max-w-[65ch] whitespace-pre-line text-pretty text-lg leading-relaxed">{bio}</p></Fact>}
            {education.length > 0 && <Fact title="Education"><ul className="space-y-1">{education.map((line) => <li key={line}>{line}</li>)}</ul></Fact>}
            {certifications.length > 0 && <Fact title="Certificates"><ul className="space-y-1">{certifications.map((line) => <li key={line}>{line}</li>)}</ul></Fact>}
            {languages.length > 0 && <Fact title="Speaks">{languages.join(', ')}</Fact>}
            {address && <Fact title="Clinic"><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`} target="_blank" rel="noreferrer" className="font-medium text-primary underline-offset-4 hover:underline">{address}</a></Fact>}
          </div>
        </Panel>
      </div>

      <BookingDialog isOpen={booking} onClose={() => setBooking(false)} doctor={{ id: id!, name, specialization, fee, consultationTypes }} />
    </>
  );
};

const Fact: React.FC<{ title: string; children: ReactNode }> = ({ title, children }) => (
  <section><h2 className="mb-1.5 text-lg font-semibold">{title}</h2>{children}</section>
);

export default DoctorProfilePublic;
