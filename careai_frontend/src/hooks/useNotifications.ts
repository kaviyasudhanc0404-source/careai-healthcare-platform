import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api';

export interface AppNotification {
  _id: string;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'alert' | 'success';
  sentDate: string;
  isRead: boolean;
  metadata?: {
    type?: 'doctor_registration' | 'patient_registration' | 'appointment' | 'rating';
    doctorId?: string;
    patientId?: string;
    appointmentId?: string;
  };
}

/** How often the unread count is refreshed (paused while the tab is hidden) */
const POLL_MS = 30_000;
const API = '/api/notifications';

const errorMessage = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback);

/**
 * The logged-in user's notifications and every action on them.
 * Shared by the admin bell and the patient/doctor bell.
 */
export function useNotifications(isOpen: boolean) {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const openRef = useRef(isOpen);
  openRef.current = isOpen;

  const refreshCount = useCallback(async () => {
    try {
      const { unreadCount } = await apiFetch<{ unreadCount: number }>(`${API}/unread-count`);
      setUnreadCount(unreadCount || 0);
    } catch {
      // The bell is optional: keep the last count
    }
  }, []);

  const refreshList = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const { notifications } = await apiFetch<{ notifications: AppNotification[] }>(`${API}/user`);
      setNotifications(notifications || []);
    } catch {
      // Keep what is shown
    } finally {
      if (showSpinner) setLoading(false);
    }
  }, []);

  // Count on load and every POLL_MS; the list too while the dropdown is open
  useEffect(() => {
    refreshCount();
    const timer = setInterval(() => {
      if (document.hidden) return;
      refreshCount();
      if (openRef.current) refreshList();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [refreshCount, refreshList]);

  useEffect(() => {
    if (isOpen) refreshList(true);
  }, [isOpen, refreshList]);

  /** Run an action; on failure show why and reload the real state */
  const run = useCallback(async (action: () => Promise<unknown>, failure: string, success?: string) => {
    try {
      await action();
      if (success) toast.success(success);
    } catch (error) {
      toast.error(errorMessage(error, failure));
      refreshList();
      refreshCount();
    }
  }, [refreshCount, refreshList]);

  const markRead = useCallback((id: string) => {
    const target = notifications.find((n) => n._id === id);
    if (!target || target.isRead) return;
    setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
    setUnreadCount((c) => Math.max(0, c - 1));
    run(() => apiFetch(`${API}/user/${id}/read`, { method: 'PUT' }), 'Failed to mark as read');
  }, [notifications, run]);

  const markAllRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    run(() => apiFetch(`${API}/user/read-all`, { method: 'PUT' }), 'Failed to mark all as read');
  }, [run]);

  const remove = useCallback((id: string) => {
    const target = notifications.find((n) => n._id === id);
    setNotifications((prev) => prev.filter((n) => n._id !== id));
    if (target && !target.isRead) setUnreadCount((c) => Math.max(0, c - 1));
    run(() => apiFetch(`${API}/user/${id}`, { method: 'DELETE' }), 'Failed to delete notification', 'Notification deleted');
  }, [notifications, run]);

  const clearAll = useCallback(() => {
    setNotifications([]);
    setUnreadCount(0);
    run(() => apiFetch(`${API}/user`, { method: 'DELETE' }), 'Failed to clear notifications', 'All notifications deleted');
  }, [run]);

  return { notifications, unreadCount, loading, markRead, markAllRead, remove, clearAll };
}
