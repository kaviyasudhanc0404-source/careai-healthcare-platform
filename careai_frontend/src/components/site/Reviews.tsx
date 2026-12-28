import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api';
import { usePublicSettings } from '@/hooks/usePublicSettings';
import { BRAND } from '@/components/brand/Logo';
import { Edit } from '@/components/icons';
import { PersonAvatar, Reveal, Segmented } from '@/components/kit';
import { Field, StarInput, Stars } from '@/components/kit/form';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

interface Review {
  _id: string;
  name: string;
  role: string;
  review: string;
  rating: number;
}

/** Published reviews, and the form to add one (the admin approves each before it shows) */
const Reviews: React.FC = () => {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [writing, setWriting] = useState(false);
  const enabled = usePublicSettings()?.enablePlatformReviews ?? true;

  useEffect(() => {
    apiFetch<{ reviews: Review[] }>('/api/platform-reviews/published?limit=10').then(({ reviews }) => setReviews(reviews)).catch(() => undefined);
  }, []);

  if (!reviews.length && !enabled) return null;

  return (
    <section className="container-page pt-16 sm:pt-20">
      <Reveal className="flex flex-wrap items-end justify-between gap-5">
        <h2 className="text-3xl font-bold sm:text-[2.6rem]">{reviews.length ? 'In their words' : `Used ${BRAND}? Tell us.`}</h2>
        {enabled && <Button variant="outline" size="lg" onClick={() => setWriting(true)}><Edit />Write a review</Button>}
      </Reveal>
      {reviews.length > 0 && (
        <Reveal className="mt-10 columns-1 gap-5 md:columns-2 lg:columns-3">
          {reviews.map((review) => (
            <figure key={review._id} className="mb-5 break-inside-avoid rounded-panel border bg-card p-6">
              <Stars value={review.rating} />
              <blockquote className="mt-3 break-words text-lg leading-relaxed">{review.review}</blockquote>
              <figcaption className="mt-5 flex items-center gap-3">
                <PersonAvatar name={review.name} className="h-10 w-10" />
                <span className="min-w-0"><span className="block truncate font-semibold">{review.name}</span><span className="text-sm text-muted-foreground">{review.role}</span></span>
              </figcaption>
            </figure>
          ))}
        </Reveal>
      )}
      <ReviewForm open={writing} onOpenChange={setWriting} />
    </section>
  );
};

const EMPTY = { name: '', email: '', role: 'Patient', review: '', rating: 5 };

const ReviewForm: React.FC<{ open: boolean; onOpenChange: (open: boolean) => void }> = ({ open, onOpenChange }) => {
  const [form, setForm] = useState(EMPTY);
  const [sending, setSending] = useState(false);
  const set = (field: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [field]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      await apiFetch('/api/platform-reviews', { method: 'POST', body: JSON.stringify(form) });
      toast.success('Thank you', { description: 'Your review will show once our team has checked it.' });
      setForm(EMPTY);
      onOpenChange(false);
    } catch (error) {
      toast.error('Could not send your review', { description: (error as Error).message });
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle>Write a review</DialogTitle>
        <DialogDescription>We read each one before it is shown.</DialogDescription>
        <form onSubmit={submit} className="space-y-5">
          <StarInput value={form.rating} onChange={(rating) => setForm({ ...form, rating })} />
          <Segmented label="Your role" value={form.role} onChange={(role) => setForm({ ...form, role })} options={['Patient', 'Doctor', 'Visitor'].map((value) => ({ value, label: value }))} />
          <Field label="Name" required><Input value={form.name} onChange={set('name')} required maxLength={80} /></Field>
          <Field label="Email" hint="Optional, and never shown"><Input type="email" value={form.email} onChange={set('email')} /></Field>
          <Field label="Your review" required><Textarea rows={4} value={form.review} onChange={set('review')} required maxLength={1000} /></Field>
          <Button type="submit" size="lg" className="w-full" disabled={sending}>{sending ? 'Sending' : 'Send review'}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default Reviews;
