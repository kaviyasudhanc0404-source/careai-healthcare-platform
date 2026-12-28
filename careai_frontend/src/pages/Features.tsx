import React, { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { ArrowRight, Bell, Calendar, CalendarClock, Camera, Check, ClipboardList, FileText, Heart, MessageCircle, Star, Video, type IconType } from '@/components/icons';
import { ASSISTANT, NalanMark } from '@/components/brand/Logo';
import { IconTile, Reveal } from '@/components/kit';
import SkinScanDialog from '@/components/site/SkinScanDialog';
import { Button } from '@/components/ui/button';

interface Feature {
  title: string;
  text: string;
  points: string[];
  art: ReactNode;
  action?: ReactNode;
}

const FEATURES: Feature[] = [
  {
    title: `${ASSISTANT}, your health assistant`,
    text: 'Type or speak your question. The answer comes from a medical library and, if you allow it by uploading them, your own reports.',
    points: ['Says how urgent it sounds', 'Suggests doctors who treat it', 'Keeps every conversation'],
    art: <div className="flex h-full items-center justify-center bg-aqua-100"><NalanMark state="thinking" className="h-40 w-40" /></div>,
  },
  {
    title: 'Skin scan',
    text: 'Photograph a rash or spot. It is compared with 23 known conditions and you see the closest matches with how sure the model is.',
    points: ['No account needed to try', 'Tells you when the photo is unclear', 'Points you to a skin doctor'],
    art: <div className="flex h-full items-center justify-center bg-ruby-100 text-ruby-600"><Camera className="h-36 w-36" strokeWidth={1} /></div>,
    action: <SkinScanDialog><Button><Camera />Try a photo</Button></SkinScanDialog>,
  },
  {
    title: 'Visits by video or in person',
    text: 'See the free times a doctor really has, take one, and get told when it is confirmed. Video calls open in your browser.',
    points: ['Free times update as you look', 'Chat with the doctor around the visit', 'Call summary kept in your account'],
    art: <div className="flex h-full items-center justify-center bg-cobalt-100 text-cobalt-600"><Video className="h-36 w-36" strokeWidth={1} /></div>,
    action: <Button asChild><Link to="/doctors">See doctors<ArrowRight /></Link></Button>,
  },
];

const MORE: { icon: IconType; title: string; text: string }[] = [
  { icon: FileText, title: 'Medical documents', text: 'Lab results, scans and prescriptions, stored privately.' },
  { icon: Heart, title: 'Health log', text: 'Every visit and every question, on one timeline.' },
  { icon: Bell, title: 'Notifications', text: 'Confirmations, changes and reminders as they happen.' },
  { icon: Star, title: 'Honest ratings', text: 'Only patients who finished a visit can rate a doctor.' },
  { icon: ClipboardList, title: 'Patient requests', text: 'Doctors see the symptoms before they accept.' },
  { icon: CalendarClock, title: 'Working hours', text: 'Doctors set the days and hours they work.' },
  { icon: MessageCircle, title: 'Visit chat', text: 'Ask a follow-up without booking again.' },
  { icon: Calendar, title: 'Consultation logs', text: 'Doctors keep a searchable record of finished visits.' },
];

const Features: React.FC = () => (
  <div className="container-page py-10 sm:py-16">
    <h1 className="max-w-3xl animate-fade-up text-5xl font-bold leading-none tracking-[-0.038em] sm:text-7xl">What it does, <span className="text-aurora">plainly.</span></h1>
    <div className="mt-12 space-y-5 sm:mt-16">
      {FEATURES.map(({ title, text, points, art, action }, i) => (
        <Reveal key={title}>
          <article className="grid overflow-hidden rounded-panel border bg-card md:grid-cols-2">
            <div className={cn('min-h-[16rem]', i % 2 === 1 && 'md:order-2')}>{art}</div>
            <div className="p-7 sm:p-12">
              <h2 className="text-3xl font-bold sm:text-4xl">{title}</h2>
              <p className="mt-3 text-lg text-muted-foreground">{text}</p>
              <ul className="mt-6 space-y-2.5">{points.map((point) => <li key={point} className="flex items-center gap-2.5"><Check className="h-5 w-5 shrink-0 text-primary" />{point}</li>)}</ul>
              {action && <div className="mt-7">{action}</div>}
            </div>
          </article>
        </Reveal>
      ))}
    </div>
    <Reveal className="mt-20">
      <h2 className="text-4xl font-bold sm:text-5xl">Also included</h2>
      <ul className="mt-8 grid gap-x-8 gap-y-9 sm:grid-cols-2 lg:grid-cols-4">
        {MORE.map(({ icon, title, text }) => (
          <li key={title}><IconTile icon={icon} /><h3 className="mt-4 text-xl font-semibold">{title}</h3><p className="mt-1 text-muted-foreground">{text}</p></li>
        ))}
      </ul>
    </Reveal>
    <Reveal className="mt-20 flex flex-col items-start justify-between gap-6 aurora rounded-panel p-8 text-ink-foreground sm:flex-row sm:items-center sm:p-12">
      <h2 className="text-3xl font-bold sm:text-4xl">Have a question right now?</h2>
      <Button asChild size="lg" variant="spark"><Link to="/signup">Ask {ASSISTANT}<ArrowRight /></Link></Button>
    </Reveal>
  </div>
);

export default Features;
