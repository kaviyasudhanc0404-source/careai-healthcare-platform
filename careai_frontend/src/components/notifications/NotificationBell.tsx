import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { formatDistanceToNow } from 'date-fns';
import { cn } from '@/lib/utils';
import { AlertTriangle, ArrowRight, Bell, CheckCheck, CheckCircle, Info, Trash2, type IconType } from '@/components/icons';
import { BrandLoader } from '@/components/brand/Logo';
import { EmptyState, IconTile, type Tone } from '@/components/kit';
import { confirmAction } from '@/components/kit/confirm';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { AppNotification, useNotifications } from '@/hooks/useNotifications';

export interface NotificationLook { icon: IconType; tone: Tone }

interface NotificationBellProps {
  /** Icon for a notification; the default for its type is used when this returns nothing */
  lookOf?: (notification: AppNotification) => NotificationLook | undefined;
  /** Called when a notification is opened (after it is marked as read) */
  onSelect?: (notification: AppNotification, close: () => void) => void;
  /** Something the user still has to do, pinned above the list */
  task?: { title: string; text: string; onOpen: () => void };
}

const LOOKS: Record<AppNotification['type'], NotificationLook> = {
  info: { icon: Info, tone: 'brand' },
  warning: { icon: AlertTriangle, tone: 'wait' },
  alert: { icon: AlertTriangle, tone: 'bad' },
  success: { icon: CheckCircle, tone: 'good' },
};

const NotificationBell: React.FC<NotificationBellProps> = ({ lookOf, onSelect, task }) => {
  const [open, setOpen] = useState(false);
  const { notifications, unreadCount, loading, markRead, markAllRead, remove, clearAll } = useNotifications(open);
  const close = () => setOpen(false);

  // Ring once when something new arrives
  const [ring, setRing] = useState(0);
  const last = useRef(unreadCount);
  useEffect(() => {
    if (unreadCount > last.current) setRing((key) => key + 1);
    last.current = unreadCount;
  }, [unreadCount]);

  const clear = async () => {
    if (await confirmAction({ title: 'Delete all notifications?', action: 'Delete all' })) clearAll();
  };

  return (
    <>
      <Button variant="ghost" size="icon" className="relative" onClick={() => setOpen(true)} aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}>
        <motion.span key={ring} animate={ring > 0 ? { rotate: [0, -15, 15, -10, 10, 0] } : undefined} transition={{ duration: 0.7 }}><Bell /></motion.span>
        {(unreadCount > 0 || task) && (
          <span className={cn('absolute right-0.5 top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold ring-2 ring-background', unreadCount > 0 ? 'bg-ruby-500 text-[#fff]' : 'bg-honey-400 text-[#1c1300]')}>
            {unreadCount > 0 ? (unreadCount > 9 ? '9+' : unreadCount) : '!'}
          </span>
        )}
      </Button>

      <Sheet open={open} onOpenChange={setOpen} title="Notifications" className="max-w-md" actions={unreadCount > 0 && <Button variant="ghost" size="sm" onClick={markAllRead}><CheckCheck />Mark all read</Button>}>
        {task && (
          <button type="button" onClick={() => { close(); task.onOpen(); }} className="group m-3 flex w-[calc(100%-1.5rem)] items-center gap-3 rounded-tile bg-honey-100 p-4 text-left">
            <span className="flex-1"><span className="block font-semibold">{task.title}</span><span className="block text-sm">{task.text}</span></span>
            <ArrowRight className="h-5 w-5 shrink-0 transition-transform group-hover:translate-x-1" />
          </button>
        )}
        {loading ? <BrandLoader label="Loading" /> : !notifications.length ? (
          <EmptyState icon={Bell} title="All quiet" text="News about your visits and account shows up here." />
        ) : (
          <>
            <ul className="p-2">
              <AnimatePresence initial={false}>
                {notifications.map((notification) => {
                  const { icon, tone } = lookOf?.(notification) ?? LOOKS[notification.type] ?? LOOKS.info;
                  return (
                    <motion.li key={notification._id} layout exit={{ opacity: 0, x: 40 }} className={cn('group flex rounded-2xl transition-colors hover:bg-muted', !notification.isRead && 'bg-cobalt-50')}>
                      <button type="button" className="flex min-w-0 flex-1 gap-3 p-3 text-left" onClick={() => { markRead(notification._id); onSelect?.(notification, close); }}>
                        <IconTile icon={icon} tone={notification.isRead ? 'plain' : tone} size="sm" />
                        <span className="min-w-0 flex-1">
                          <span className={cn('block', !notification.isRead && 'font-semibold')}>{notification.title}{!notification.isRead && <span className="ml-2 inline-block h-2 w-2 rounded-full bg-ruby-500 align-middle"><span className="sr-only">Unread</span></span>}</span>
                          <span className="mt-0.5 block text-pretty text-sm text-muted-foreground">{notification.message}</span>
                          <span className="mt-1 block text-xs text-muted-foreground">{formatDistanceToNow(new Date(notification.sentDate), { addSuffix: true })}</span>
                        </span>
                      </button>
                      <button type="button" onClick={() => remove(notification._id)} aria-label={`Delete ${notification.title}`} className="m-1.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-card hover:text-destructive"><Trash2 className="h-4 w-4" /></button>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ul>
            <Button variant="ghost" size="sm" className="mx-auto mb-4 flex text-muted-foreground" onClick={clear}>Delete all</Button>
          </>
        )}
      </Sheet>
    </>
  );
};

export default NotificationBell;
