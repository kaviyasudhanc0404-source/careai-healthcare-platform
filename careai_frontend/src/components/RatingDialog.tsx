import React, { useState } from 'react';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api';
import { Field, StarInput } from '@/components/kit/form';
import { doctorName as withTitle } from '@/components/doctors/doctor';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';

const WORDS = ['Tap a star', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

interface RatingDialogProps {
  appointmentId: string;
  doctorId: string;
  doctorName: string;
  onClose: () => void;
  onSuccess: () => void;
}

export const RatingDialog: React.FC<RatingDialogProps> = ({ appointmentId, doctorId, doctorName, onClose, onSuccess }) => {
  const [rating, setRating] = useState(0);
  const [review, setReview] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    setSaving(true);
    try {
      await apiFetch('/api/ratings', { method: 'POST', body: JSON.stringify({ appointmentId, doctorId, rating, review: review.trim() }) });
      toast.success('Thank you for rating your visit');
      onSuccess();
      onClose();
    } catch (error) {
      toast.error('Your rating was not saved', { description: (error as Error).message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogTitle>How was your visit?</DialogTitle>
        <DialogDescription>{withTitle(doctorName)}</DialogDescription>
        <div className="text-center">
          <StarInput value={rating} onChange={setRating} className="justify-center" />
          <p className="mt-1 font-display text-lg font-semibold" aria-live="polite">{WORDS[rating]}</p>
        </div>
        <Field label="Anything to add?" hint="Optional. Other patients may read this."><Textarea rows={4} maxLength={500} value={review} onChange={(e) => setReview(e.target.value)} /></Field>
        <Button size="lg" onClick={submit} disabled={!rating || saving}>{saving ? 'Saving' : 'Send rating'}</Button>
      </DialogContent>
    </Dialog>
  );
};
