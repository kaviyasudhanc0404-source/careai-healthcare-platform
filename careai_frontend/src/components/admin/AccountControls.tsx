import React, { useState } from 'react';
import { send } from '@/lib/send';
import { Ban, Trash2, Unlock } from '@/components/icons';
import { Button } from '@/components/ui/button';
import ReasonDialog from './ReasonDialog';
import { REASONS } from './reasons';

/** Block, unblock and remove for a doctor's or patient's account */
const AccountControls: React.FC<{ kind: 'doctor' | 'patient'; person: { _id: string; name: string; email: string; isBlocked?: boolean }; onDone: () => void }> = ({ kind, person, onDone }) => {
  const [asking, setAsking] = useState<'block' | 'remove' | null>(null);
  const path = `/api/admin/${kind}s/${person._id}`;

  const finish = (ok: boolean) => {
    if (ok) onDone();
    return ok;
  };
  const confirm = async (reason: string) =>
    finish(asking === 'block'
      ? await send('PUT', `${path}/block`, `${person.name} is blocked`, { blocked: true, reason })
      : await send('DELETE', path, `${person.name} was removed`, { reason }));

  return (
    <div className="flex flex-wrap gap-2">
      {person.isBlocked
        ? <Button variant="outline" onClick={async () => finish(await send('PUT', `${path}/block`, `${person.name} can sign in again`, { blocked: false }))}><Unlock />Unblock</Button>
        : <Button variant="outline" onClick={() => setAsking('block')}><Ban />Block</Button>}
      <Button variant="ghost" className="text-destructive" onClick={() => setAsking('remove')}><Trash2 />Remove</Button>
      {asking && (
        <ReasonDialog
          title={asking === 'block' ? `Block ${person.name}?` : `Remove ${person.name}?`}
          text={asking === 'block' ? 'They cannot sign in until you unblock them.' : 'The account and its data are deleted for good.'}
          action={asking === 'block' ? 'Block account' : 'Remove account'}
          email={person.email}
          reasons={REASONS[kind][asking]}
          onConfirm={confirm}
          onClose={() => setAsking(null)}
        />
      )}
    </div>
  );
};

export default AccountControls;
