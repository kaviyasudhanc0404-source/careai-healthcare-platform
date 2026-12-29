import React from 'react';
import { format } from 'date-fns';
import { useAuth } from '@/contexts/AuthContext';
import { useAccount } from '@/hooks/useAccount';
import { Panel } from '@/components/kit';
import SaveBar from '@/components/kit/SaveBar';
import AccountFields from '@/components/profile/AccountFields';
import EmailPanel from '@/components/profile/EmailPanel';
import PasswordPanel from '@/components/profile/PasswordPanel';
import ProfileHead from '@/components/profile/ProfileHead';

const AdminProfile: React.FC = () => {
  const { user } = useAuth();
  const { values, bind, reset, dirty, saving, save } = useAccount();
  return (
    <>
      <ProfileHead
        name={values.name || 'Admin'}
        line={[user?.superAdmin ? 'Super admin' : 'Admin', user?.createdAt && `since ${format(new Date(user.createdAt), 'MMMM yyyy')}`].filter(Boolean).join(' ')}
      />
      <form onSubmit={save} className="mb-5">
        <Panel title="Your details"><div className="grid gap-5 sm:grid-cols-2"><AccountFields bind={bind} /></div></Panel>
        <SaveBar show={dirty} saving={saving} onUndo={reset} />
      </form>
      <EmailPanel />
      <PasswordPanel />
    </>
  );
};

export default AdminProfile;
