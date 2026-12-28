import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { LAST_CHAT } from '@/lib/session';
import { useAuth } from '@/contexts/AuthContext';
import { ASSISTANT } from '@/components/brand/Logo';
import { Camera, FileCheck, Star } from '@/components/icons';
import { PersonAvatar } from '@/components/kit';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AssistantWorkspace } from '@/components/assistant/AssistantWorkspace';
import { ExtraCard, UrgencyPill } from '@/components/assistant/Extras';
import { useAssistant } from '@/components/assistant/useAssistant';
import { Welcome } from '@/components/assistant/Welcome';
import BookingDialog from '@/components/patient/BookingDialog';

interface SuggestedDoctor {
  userId: string;
  name: string;
  specialization: string;
  rating?: number;
  fee: number;
  avatar?: string | null;
  consultationTypes?: string[];
}

interface PatientExtras {
  doctors: SuggestedDoctor[];
  conditions: string[];
  urgency?: 'low' | 'medium' | 'high';
  /** Documents in Records the answer is based on */
  records: string[];
}

interface SavedAnswer {
  doctorRecommendations?: (SuggestedDoctor & { _id?: string })[];
  conditions?: string[];
  urgency?: PatientExtras['urgency'];
  recordsUsed?: string[];
}

const readExtras = (raw: SavedAnswer): PatientExtras => ({
  doctors: (raw.doctorRecommendations || []).map((doctor) => ({ ...doctor, userId: doctor.userId || doctor._id })),
  conditions: raw.conditions || [],
  urgency: raw.urgency,
  records: raw.recordsUsed || [],
});

const SymptomChecker: React.FC = () => {
  const { user } = useAuth();
  const [booking, setBooking] = useState<SuggestedDoctor | null>(null);
  const assistant = useAssistant<PatientExtras>({
    api: '/api/rag',
    storage: localStorage,
    storageKey: LAST_CHAT.patient,
    readExtras,
  });

  return (
    <>
      <AssistantWorkspace
        assistant={assistant}
        welcome={(ask) => (
          <Welcome
            greeting={`Hello${user?.name ? ` ${user.name}` : ''}, how do you feel?`}
            intro={`I'm ${ASSISTANT}. Tell me in your own words, or show me a report. I remember our chats and your records.`}
            starters={[
              "I've had a headache and mild fever for two days. What could it be?",
              'What do the results in my latest report mean?',
              'How can I sleep better without medicine?',
              'Which kind of specialist should I see for joint pain?',
            ]}
            onPick={ask}
          />
        )}
        thinkingSteps={['Reading your question', 'Looking through the medical library', 'Checking your health history', 'Putting the answer together']}
        placeholder="Describe what you feel..."
        disclaimer={`${ASSISTANT} can make mistakes. Check anything important with your doctor.`}
        tools={() => <Button asChild variant="outline" size="sm" className="shrink-0 max-sm:w-9 max-sm:px-0"><Link to="/patient/skin-prediction" aria-label="Scan skin"><Camera /><span className="max-sm:hidden">Scan skin</span></Link></Button>}
        renderExtras={({ doctors, conditions, urgency, records }) => (
          <>
            {records.length > 0 && (
              <Link to="/patient/medical-documents" className="flex w-fit max-w-full items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
                <FileCheck className="h-4 w-4 shrink-0" /><span className="min-w-0 truncate">From your records: {records.join(', ')}</span>
              </Link>
            )}
            <UrgencyPill level={urgency} />
            {conditions.length > 0 && (
              <ExtraCard title="Possible conditions">
                <div className="flex flex-wrap gap-2">{conditions.map((name) => <Badge key={name} className="bg-aqua-100 text-sm font-medium text-aqua-700">{name}</Badge>)}</div>
              </ExtraCard>
            )}
            {doctors.length > 0 && (
              <ExtraCard title="Doctors who can help">
                <ul className="divide-y">
                  {doctors.map((doctor) => (
                    <li key={doctor.userId} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
                      <PersonAvatar name={doctor.name} src={doctor.avatar} />
                      <div className="min-w-[9rem] flex-1">
                        <Link to={`/patient/doctor-profile/${doctor.userId}`} className="font-semibold hover:underline">{doctor.name}</Link>
                        <p className="flex items-center gap-2 text-sm text-muted-foreground">
                          {doctor.specialization}
                          {!!doctor.rating && <span className="inline-flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-honey-400 text-honey-500" />{doctor.rating.toFixed(1)}</span>}
                        </p>
                      </div>
                      <Button size="sm" onClick={() => setBooking(doctor)}>Book, ₹{doctor.fee}</Button>
                    </li>
                  ))}
                </ul>
              </ExtraCard>
            )}
          </>
        )}
      />
      {booking && (
        <BookingDialog
          isOpen
          onClose={() => setBooking(null)}
          doctor={{ ...booking, id: booking.userId }}
        />
      )}
    </>
  );
};

export default SymptomChecker;
