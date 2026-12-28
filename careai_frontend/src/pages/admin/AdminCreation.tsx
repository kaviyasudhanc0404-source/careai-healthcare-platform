import React, { useState } from 'react';
import { format } from 'date-fns';
import { z } from 'zod';
import { useAuth } from '@/contexts/AuthContext';
import { useLoad } from '@/hooks/useLoad';
import { send } from '@/lib/send';
import { fieldErrors } from '@/lib/validation';
import { BrandLoader } from '@/components/brand/Logo';
import { MoreVertical, Shield, UserPlus } from '@/components/icons';
import { EmptyState, PageHeader, PersonAvatar, StatusPill } from '@/components/kit';
import { confirmAction } from '@/components/kit/confirm';
import { Field, PasswordInput } from '@/components/kit/form';
import { useNewPassword } from '@/components/profile/NewPassword';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';

interface Admin { _id: string; name: string; email: string; superAdmin?: boolean; createdAt: string; isBlocked?: boolean; avatar?: string }

const schema = z.object({ name: z.string().trim().min(1, 'Enter a name'), email: z.string().email('Enter a valid email') });

const AdminCreation: React.FC = () => {
  const { user } = useAuth();
  const { data, reload, failed } = useLoad<{ admins: Admin[] }>('/api/admin/admins');
  const [adding, setAdding] = useState(false);

  const block = async ({ _id, name, isBlocked }: Admin) => {
    if (!isBlocked && !(await confirmAction({ title: `Block ${name}?`, text: 'They cannot sign in until you unblock them.', action: 'Block admin' }))) return;
    if (await send('PUT', `/api/admin/admins/${_id}/block`, isBlocked ? `${name} can sign in again` : `${name} is blocked`, { isBlocked: !isBlocked })) reload();
  };
  const remove = async ({ _id, name }: Admin) => {
    if ((await confirmAction({ title: `Remove ${name}?`, text: 'Their admin account is deleted for good.', action: 'Remove admin' })) && (await send('DELETE', `/api/admin/admins/${_id}`, `${name} was removed`))) reload();
  };

  return (
    <>
      <PageHeader title="Admins" description="Admins can manage every account, approve doctors and change settings." actions={user?.superAdmin && <Button onClick={() => setAdding(true)}><UserPlus />Add admin</Button>} />
      {!data ? (failed ? <EmptyState icon={Shield} title="Admins did not load" action={<Button onClick={reload}>Try again</Button>} /> : <BrandLoader label="Loading admins" />) : (
        <ul className="divide-y rounded-panel border bg-card">
          {data.admins.map((admin) => (
            <li key={admin._id} className="flex items-center gap-4 p-4 sm:px-5">
              <PersonAvatar name={admin.name} src={admin.avatar} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{admin.name}{admin._id === user?.id && <span className="font-normal text-muted-foreground"> (you)</span>}</p>
                <p className="truncate text-sm text-muted-foreground">{admin.superAdmin ? 'Super admin, ' : ''}{admin.email}</p>
              </div>
              <span className="text-sm text-muted-foreground max-md:hidden">Since {format(new Date(admin.createdAt), 'd MMM yyyy')}</span>
              <StatusPill status={admin.isBlocked ? 'blocked' : 'active'} />
              {user?.superAdmin && admin._id !== user.id && !admin.superAdmin ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild><Button size="icon" variant="ghost" aria-label={`Actions for ${admin.name}`}><MoreVertical /></Button></DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={() => block(admin)}>{admin.isBlocked ? 'Unblock' : 'Block'}</DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => remove(admin)} className="text-destructive">Remove</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : <span className="w-11 max-sm:hidden" />}
            </li>
          ))}
        </ul>
      )}
      {adding && <AddAdmin onClose={() => setAdding(false)} onDone={reload} />}
    </>
  );
};

const AddAdmin: React.FC<{ onClose: () => void; onDone: () => void }> = ({ onClose, onDone }) => {
  const [form, setForm] = useState({ name: '', email: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const newPassword = useNewPassword();
  const set = (field: keyof typeof form, value: string) => setForm((prev) => ({ ...prev, [field]: value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const found = fieldErrors(schema, form);
    const password = newPassword.check();
    setErrors(found);
    if (Object.keys(found).length || !password) return;
    setSaving(true);
    const ok = await send('POST', '/api/admin/create', `${form.name} is now an admin`, { name: form.name.trim(), email: form.email, password });
    setSaving(false);
    if (!ok) return;
    onDone();
    onClose();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogTitle>Add an admin</DialogTitle>
        <DialogDescription>Only add people you trust with everyone's accounts.</DialogDescription>
        <form onSubmit={submit} noValidate className="space-y-4">
          <Field label="Full name" error={errors.name}><Input autoFocus value={form.name} onChange={(e) => set('name', e.target.value)} /></Field>
          <Field label="Email" error={errors.email}><Input type="email" autoComplete="off" value={form.email} onChange={(e) => set('email', e.target.value)} /></Field>
          {newPassword.fields}
          <Button type="submit" size="lg" className="w-full" disabled={saving}>{saving ? 'Adding' : 'Add admin'}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default AdminCreation;
