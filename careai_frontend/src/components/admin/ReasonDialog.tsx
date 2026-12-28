import React, { useState } from 'react';
import { Field } from '@/components/kit/form';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import type { Reason } from './reasons';

const MIN = 20;
const MAX = 500;

interface ReasonDialogProps {
  title: string;
  text: string;
  /** Label of the confirm button */
  action: string;
  /** Who receives the reason by email */
  email: string;
  reasons?: Reason[];
  /** Resolves to true when it worked; the dialog closes then */
  onConfirm: (reason: string) => Promise<boolean>;
  onClose: () => void;
}

/** Asks an admin for the reason of an action; it is emailed to the person concerned */
const ReasonDialog: React.FC<ReasonDialogProps> = ({ title, text, action, email, reasons = [], onConfirm, onClose }) => {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const length = reason.trim().length;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const ok = await onConfirm(reason.trim());
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{text}</DialogDescription>
        <form onSubmit={submit} className="space-y-5">
          {reasons.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {reasons.map((option) => <Button key={option.label} type="button" size="sm" variant={option.text === reason ? 'default' : 'outline'} onClick={() => setReason(option.text)}>{option.label}</Button>)}
            </div>
          )}
          <Field label={`Reason, emailed to ${email}`} hint={length < MIN ? `At least ${MIN} characters` : `${length} of ${MAX}`}>
            <Textarea rows={4} maxLength={MAX} value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
          <Button type="submit" size="lg" variant="destructive" className="w-full" disabled={busy || length < MIN}>{busy ? 'Working' : action}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ReasonDialog;
