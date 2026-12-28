import type React from 'react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { apiFetch } from '@/lib/api';
import { dateInput } from '@/lib/person';
import { useDraft } from './useDraft';

const FIELDS = ['name', 'email', 'username', 'phone', 'dateOfBirth', 'address', 'bloodType', 'allergies', 'emergencyContact', 'gender'] as const;
export type Account = Record<(typeof FIELDS)[number], string>;

const pick = (user: Partial<Account> | null) =>
  ({ ...Object.fromEntries(FIELDS.map((field) => [field, user?.[field] || ''])), dateOfBirth: dateInput(user?.dateOfBirth) }) as Account;

/** The signed-in patient's or admin's own details: loads, edits and saves them */
export function useAccount() {
  const { user, updateUser } = useAuth();
  const draft = useDraft(pick(user));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { commit } = draft;

  useEffect(() => {
    apiFetch<{ user: Partial<Account> }>('/api/auth/me')
      .then(({ user }) => commit(pick(user)))
      .catch(() => toast.error('Your details did not load', { description: 'Check your connection and try again.' }))
      .finally(() => setLoading(false));
  }, [commit]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { user } = await apiFetch<{ user: Partial<Account> }>('/api/auth/profile', { method: 'PUT', body: JSON.stringify(draft.values) });
      const next = pick(user);
      commit(next);
      updateUser(next);
      toast.success('Details saved');
    } catch (error) {
      toast.error('Details not saved', { description: error instanceof Error ? error.message : undefined });
    } finally {
      setSaving(false);
    }
  };
  return { ...draft, loading, saving, save };
}
