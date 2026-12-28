import React, { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { BrandLoader } from '@/components/brand/Logo';
import { MessageCircle, Send } from '@/components/icons';
import { EmptyState } from '@/components/kit';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet } from '@/components/ui/sheet';
import ChatBubble from '@/components/visits/ChatBubble';

interface Message {
  _id: string;
  sender: { _id: string; name: string };
  content: string;
  createdAt: string;
}

interface AppointmentChatProps {
  appointmentId: string;
  /** Name of the other person */
  name: string;
  onClose: () => void;
}

/** Messages between the patient and the doctor of one appointment */
const AppointmentChat: React.FC<AppointmentChatProps> = ({ appointmentId, name, onClose }) => {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const path = `/api/messages/appointment/${appointmentId}`;
  const lastId = messages?.[messages.length - 1]?._id;

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const { messages } = await apiFetch<{ messages: Message[] }>(path);
        if (!active) return;
        setMessages(messages || []);
        if (messages?.length) await apiFetch(`${path}/read`, { method: 'PUT' });
      } catch (error) {
        console.error('Loading messages failed:', error);
      }
    };
    load();
    const timer = setInterval(load, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [path]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [lastId]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = text.trim();
    if (!content || sending) return;
    setText('');
    setSending(true);
    try {
      const { message } = await apiFetch<{ message: Message }>(path, { method: 'POST', body: JSON.stringify({ content }) });
      setMessages((prev) => [...(prev ?? []), message]);
    } catch {
      toast.error('Message not sent. Please try again.');
      setText(content);
    } finally {
      setSending(false);
    }
  };

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()} title={name} className="max-w-md">
      <div className="flex h-full flex-col">
        <div className="flex-1 space-y-2.5 overflow-y-auto p-4" aria-live="polite">
          {!messages ? <BrandLoader label="Opening messages" /> : !messages.length ? (
            <EmptyState icon={MessageCircle} title="No messages yet" text={`Write to ${name} about this visit.`} />
          ) : messages.map((message) => (
            <ChatBubble key={message._id} mine={message.sender._id === user?.id} text={message.content} at={message.createdAt} />
          ))}
          <div ref={end} />
        </div>
        <form onSubmit={send} className="flex gap-2 border-t p-3">
          <Input autoFocus value={text} onChange={(e) => setText(e.target.value)} aria-label="Message" placeholder="Write a message" maxLength={2000} />
          <Button type="submit" size="icon" className="h-12 w-12 shrink-0" disabled={!text.trim() || sending} aria-label="Send"><Send /></Button>
        </form>
      </div>
    </Sheet>
  );
};

export default AppointmentChat;
