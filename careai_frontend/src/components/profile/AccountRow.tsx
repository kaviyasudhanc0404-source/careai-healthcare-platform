import React, { useState } from 'react';
import type { IconType } from '@/components/icons';
import { IconTile, Panel, type Tone } from '@/components/kit';
import { Button } from '@/components/ui/button';

interface AccountRowProps {
  icon: IconType;
  tone?: Tone;
  title: string;
  text: string;
  /** The button, and the dialog it opens */
  action: string;
  dialog: (close: () => void) => React.ReactNode;
}

/** One account action at the end of a profile page */
const AccountRow: React.FC<AccountRowProps> = ({ icon, tone, title, text, action, dialog }) => {
  const [open, setOpen] = useState(false);
  return (
    <Panel className="mt-5">
      <div className="flex flex-wrap items-center gap-4">
        <IconTile icon={icon} tone={tone} />
        <div className="flex-1 basis-48"><h2 className="text-lg font-semibold">{title}</h2><p className="text-sm text-muted-foreground">{text}</p></div>
        <Button type="button" variant="outline" className={tone === 'bad' ? 'text-destructive' : undefined} onClick={() => setOpen(true)}>{action}</Button>
      </div>
      {open && dialog(() => setOpen(false))}
    </Panel>
  );
};

export default AccountRow;
