import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Ban, Clock, FileText, type IconType } from '@/components/icons';
import { IconTile, type Tone } from '@/components/kit';
import { Button } from '@/components/ui/button';

export interface ApprovalState {
  isApproved?: boolean;
  isBlocked?: boolean;
  profileCompleted?: boolean;
}

interface Notice { icon: IconType; tone: Tone; title: string; text: string; to?: string; link?: string }

const noticeFor = ({ isApproved, isBlocked, profileCompleted }: ApprovalState): Notice | null => {
  if (isBlocked) return { icon: Ban, tone: 'bad', title: 'Your account is blocked', text: 'You cannot take appointments for now. The reason was sent to your email.', to: '/contact', link: 'Contact support' };
  if (isApproved) return null;
  if (!profileCompleted) return { icon: FileText, tone: 'wait', title: 'Finish your profile to get approved', text: 'We need your specialty, experience, fee, bio, phone, address, education, one certificate, one language and your working hours.', to: '/doctor/profile', link: 'Complete profile' };
  return { icon: Clock, tone: 'brand', title: 'Your profile is being reviewed', text: 'We will email you when it is approved. Patients can find and book you from then on.' };
};

/** Banner for doctors who cannot take appointments yet; nothing when all is well */
export const DoctorApprovalStatus: React.FC<ApprovalState> = (state) => {
  const notice = noticeFor(state);
  if (!notice) return null;
  return (
    <section role="status" className="mb-6 flex animate-fade-up flex-wrap items-center gap-4 rounded-panel border bg-card p-5">
      <IconTile icon={notice.icon} tone={notice.tone} size="lg" />
      <div className="min-w-0 flex-1 basis-60"><h2 className="text-lg font-semibold">{notice.title}</h2><p className="text-pretty text-sm text-muted-foreground">{notice.text}</p></div>
      {notice.to && <Button asChild><Link to={notice.to}>{notice.link}<ArrowRight /></Link></Button>}
    </section>
  );
};
