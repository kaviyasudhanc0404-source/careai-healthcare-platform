import React, { ReactNode, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Bell, Check, CheckCheck, Clock, Info, AlertTriangle, CheckCircle, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { AppNotification, useNotifications } from '@/hooks/useNotifications';

export interface NotificationIcon {
  icon: ReactNode;
  /** Background of the icon tile */
  bg: string;
}

interface NotificationBellProps {
  /** Icon for a notification; return null to use the default for its type */
  getIcon?: (notification: AppNotification) => NotificationIcon | null;
  /** Called when a notification is clicked (after it is marked as read) */
  onSelect?: (notification: AppNotification, close: () => void) => void;
  /** Cards shown above the list, e.g. "complete your profile" */
  pinned?: (close: () => void) => ReactNode;
  /** Something needs the user's action: an orange "!" badge even with no unread notifications */
  attention?: boolean;
}

const ICON_BY_TYPE: Record<AppNotification['type'], NotificationIcon> = {
  info: { icon: <Info className="h-5 w-5 text-blue-600" />, bg: 'bg-blue-100 dark:bg-blue-900/30' },
  warning: { icon: <AlertTriangle className="h-5 w-5 text-yellow-600" />, bg: 'bg-yellow-100 dark:bg-yellow-900/30' },
  alert: { icon: <AlertTriangle className="h-5 w-5 text-red-600" />, bg: 'bg-red-100 dark:bg-red-900/30' },
  success: { icon: <CheckCircle className="h-5 w-5 text-green-600" />, bg: 'bg-green-100 dark:bg-green-900/30' },
};

function timeAgo(date: string): string {
  const minutes = Math.floor((Date.now() - new Date(date).getTime()) / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)}h ago`;
  if (minutes < 7 * 24 * 60) return `${Math.floor(minutes / (24 * 60))}d ago`;
  return new Date(date).toLocaleDateString();
}

/** Small round icon button used on each notification */
const IconAction: React.FC<{ label: string; onClick: () => void; className: string; children: ReactNode }> = ({ label, onClick, className, children }) => (
  <button
    type="button"
    title={label}
    aria-label={label}
    onClick={(e) => {
      e.stopPropagation();
      onClick();
    }}
    className={`flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${className}`}
  >
    {children}
  </button>
);

const NotificationBell: React.FC<NotificationBellProps> = ({ getIcon, onSelect, pinned, attention = false }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const { notifications, unreadCount, loading, markRead, markAllRead, remove, clearAll } = useNotifications(isOpen);
  const close = () => setIsOpen(false);

  // Ring the bell once when a new notification arrives (not forever)
  const [ringKey, setRingKey] = useState(0);
  const lastCount = useRef(unreadCount);
  useEffect(() => {
    if (unreadCount > lastCount.current) setRingKey((k) => k + 1);
    lastCount.current = unreadCount;
  }, [unreadCount]);

  useEffect(() => {
    if (!isOpen) setConfirmClear(false);
  }, [isOpen]);

  const badgeColor = unreadCount === 0 && attention ? 'bg-orange-500' : 'bg-red-500';
  const pinnedContent = pinned?.(close);

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative hover:bg-primary/10"
          aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
        >
          <motion.div
            key={ringKey}
            animate={ringKey > 0 ? { rotate: [0, -15, 15, -10, 10, 0] } : undefined}
            transition={{ duration: 0.7 }}
          >
            <Bell className="h-5 w-5" />
          </motion.div>
          {(unreadCount > 0 || attention) && (
            <span className={`absolute -top-1 -right-1 flex h-5 min-w-[1.25rem] items-center justify-center rounded-full px-1 text-[10px] font-bold text-white shadow ${badgeColor}`}>
              {unreadCount > 0 ? (unreadCount > 9 ? '9+' : unreadCount) : '!'}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-80 md:w-96 p-0">
        <div className="border-b px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-semibold">Notifications</h3>
              {unreadCount > 0 && <Badge variant="secondary">{unreadCount} new</Badge>}
            </div>
            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <Button variant="ghost" size="sm" onClick={markAllRead} className="h-7 px-2 text-xs hover:bg-primary/10 hover:text-primary">
                  <CheckCheck className="mr-1 h-3.5 w-3.5" />
                  Mark all read
                </Button>
              )}
              {notifications.length > 0 && !confirmClear && (
                <Button variant="ghost" size="sm" onClick={() => setConfirmClear(true)} className="h-7 px-2 text-xs hover:bg-destructive/10 hover:text-destructive">
                  <Trash2 className="mr-1 h-3.5 w-3.5" />
                  Clear all
                </Button>
              )}
            </div>
          </div>
          {confirmClear && (
            <div className="mt-3 flex items-center justify-between gap-2 rounded-lg bg-destructive/10 px-3 py-2">
              <p className="text-xs text-destructive">Delete all notifications permanently?</p>
              <div className="flex gap-1">
                <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => setConfirmClear(false)}>
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  className="h-7 px-2 text-xs"
                  onClick={() => {
                    clearAll();
                    setConfirmClear(false);
                  }}
                >
                  Delete all
                </Button>
              </div>
            </div>
          )}
        </div>

        <ScrollArea className="h-[400px]">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Clock className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="divide-y">
              {pinnedContent}
              {notifications.length === 0 && !pinnedContent ? (
                <div className="flex flex-col items-center justify-center px-4 py-12">
                  <Bell className="mb-3 h-12 w-12 text-muted-foreground/30" />
                  <p className="text-center text-sm text-muted-foreground">No notifications yet</p>
                </div>
              ) : (
                <AnimatePresence initial={false}>
                  {notifications.map((notification) => {
                    const { icon, bg } = getIcon?.(notification) ?? ICON_BY_TYPE[notification.type] ?? ICON_BY_TYPE.info;
                    return (
                      <motion.div
                        key={notification._id}
                        layout
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 20 }}
                        className={`cursor-pointer p-4 transition-colors hover:bg-muted/50 ${notification.isRead ? '' : 'bg-primary/5'}`}
                        onClick={() => {
                          markRead(notification._id);
                          onSelect?.(notification, close);
                        }}
                      >
                        <div className="flex items-start gap-3">
                          <div className={`rounded-lg p-2 ${bg}`}>{icon}</div>
                          <div className="min-w-0 flex-1">
                            <h4 className={`text-sm font-semibold ${notification.isRead ? 'text-muted-foreground' : 'text-foreground'}`}>
                              {notification.title}
                            </h4>
                            <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{notification.message}</p>
                            <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                              <Clock className="h-3 w-3" />
                              <span title={new Date(notification.sentDate).toLocaleString()}>{timeAgo(notification.sentDate)}</span>
                            </div>
                          </div>
                          <div className="flex flex-shrink-0 items-center gap-0.5">
                            {!notification.isRead && (
                              <IconAction label="Mark as read" onClick={() => markRead(notification._id)} className="hover:bg-primary/10 hover:text-primary">
                                <Check className="h-4 w-4" />
                              </IconAction>
                            )}
                            <IconAction label="Delete" onClick={() => remove(notification._id)} className="hover:bg-destructive/10 hover:text-destructive">
                              <Trash2 className="h-4 w-4" />
                            </IconAction>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              )}
            </div>
          )}
        </ScrollArea>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default NotificationBell;
