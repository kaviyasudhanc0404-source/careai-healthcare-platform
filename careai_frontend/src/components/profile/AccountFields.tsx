import React from 'react';
import type { useAccount } from '@/hooks/useAccount';
import { Field } from '@/components/kit/form';
import { Input } from '@/components/ui/input';

/** Name, sign-in and contact fields that patients and admins share */
const AccountFields: React.FC<Pick<ReturnType<typeof useAccount>, 'bind'>> = ({ bind }) => (
  <>
    <Field label="Full name" required><Input autoComplete="name" required {...bind('name')} /></Field>
    <Field label="Username" hint="You can sign in with it"><Input autoComplete="username" {...bind('username')} /></Field>
    <Field label="Email" required><Input type="email" autoComplete="email" required {...bind('email')} /></Field>
    <Field label="Phone"><Input type="tel" autoComplete="tel" placeholder="+91" {...bind('phone')} /></Field>
  </>
);

export default AccountFields;
