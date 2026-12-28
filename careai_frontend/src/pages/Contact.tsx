import React, { useState } from 'react';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api';
import { usePublicSettings } from '@/hooks/usePublicSettings';
import { ASSISTANT } from '@/components/brand/Logo';
import { ChevronDown, Mail, Phone, Send } from '@/components/icons';
import { IconTile } from '@/components/kit';
import { Field } from '@/components/kit/form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

const EMPTY_FORM = { name: '', email: '', subject: '', message: '' };

const FAQ = [
  { q: `How accurate is ${ASSISTANT}?`, a: 'It gives general guidance based on medical reference material. It is not a diagnosis, so confirm anything important with a doctor.' },
  { q: 'Who can see my health data?', a: 'Only you can open the files you upload. Doctors you have booked can ask our assistant about the details read from them, such as medicines and allergies.' },
  { q: 'How do I book a visit?', a: 'Create a patient account, open Find doctors, choose a day and a free time, and send the request. You are told when the doctor confirms.' },
];

const Contact: React.FC = () => {
  const settings = usePublicSettings(); // contact details come from Admin -> Settings
  const [form, setForm] = useState(EMPTY_FORM);
  const [sending, setSending] = useState(false);
  const update = (field: keyof typeof EMPTY_FORM) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [field]: e.target.value });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const { message } = await apiFetch<{ message: string }>('/api/site/contact', { method: 'POST', body: JSON.stringify(form) });
      toast.success(message);
      setForm(EMPTY_FORM);
    } catch (error) {
      toast.error((error as Error).message || 'Your message could not be sent. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const channels = [
    settings?.supportEmail && { icon: Mail, value: settings.supportEmail, href: `mailto:${settings.supportEmail}` },
    settings?.supportPhone && { icon: Phone, value: settings.supportPhone, href: `tel:${settings.supportPhone.replace(/\s+/g, '')}` },
  ].filter(Boolean) as { icon: typeof Mail; value: string; href: string }[];

  return (
    <div className="container-page grid gap-12 py-10 sm:py-16 lg:grid-cols-[1fr_1.1fr] lg:gap-20">
      <div className="animate-fade-up">
        <h1 className="text-5xl font-bold leading-none tracking-[-0.03em] sm:text-7xl">Talk to us.</h1>
        <p className="mt-5 max-w-md text-lg text-muted-foreground">Trouble with your account, a question about a visit, or something we should fix: write and a person will read it.</p>
        {channels.length > 0 && (
          <ul className="mt-8 space-y-3">
            {channels.map(({ icon, value, href }) => <li key={href}><a href={href} className="group inline-flex max-w-full items-center gap-3 text-lg font-semibold"><IconTile icon={icon} /><span className="min-w-0 break-all group-hover:underline">{value}</span></a></li>)}
          </ul>
        )}
        <p className="mt-10 max-w-md rounded-tile bg-ruby-100 p-5 text-ruby-800">
          Medical emergency? Do not wait for a reply. Call <a href="tel:112" className="font-bold underline underline-offset-4">112</a> or go to the nearest hospital.
        </p>
        <div className="mt-10 max-w-md divide-y border-y">
          {FAQ.map(({ q, a }) => (
            <details key={q} className="group py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-lg font-semibold [&::-webkit-details-marker]:hidden">{q}<ChevronDown className="h-5 w-5 shrink-0 transition-transform group-open:rotate-180" /></summary>
              <p className="mt-2 text-muted-foreground">{a}</p>
            </details>
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="h-fit animate-fade-up space-y-5 rounded-panel border bg-card p-6 [animation-delay:90ms] sm:p-10">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Name" required><Input autoComplete="name" value={form.name} onChange={update('name')} maxLength={100} required /></Field>
          <Field label="Email" required><Input type="email" autoComplete="email" value={form.email} onChange={update('email')} required /></Field>
        </div>
        <Field label="Subject" required><Input value={form.subject} onChange={update('subject')} maxLength={200} required /></Field>
        <Field label="Message" required><Textarea rows={8} value={form.message} onChange={update('message')} maxLength={5000} required /></Field>
        <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={sending}><Send />{sending ? 'Sending' : 'Send message'}</Button>
      </form>
    </div>
  );
};

export default Contact;
