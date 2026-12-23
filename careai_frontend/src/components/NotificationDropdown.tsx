import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Bell, X, Info, AlertTriangle, CheckCircle, Clock, Trash2, User } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { isPatientProfileComplete } from '@/lib/profileHelper';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface Notification {
  _id: string;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'alert' | 'success';
  sentDate: string;
  isRead: boolean;
}

const NotificationDropdown: React.FC = () => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [doctorProfile, setDoctorProfile] = useState<any>(null);
  const [patientProfile, setPatientProfile] = useState<any>(null);
  const [profileIncomplete, setProfileIncomplete] = useState(false);
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    fetchNotifications();
    fetchUnreadCount();
    if (user?.role === 'doctor') {
      fetchDoctorProfile();
    } else if (user?.role === 'patient') {
      fetchPatientProfile();
    }
    
    // Poll for new notifications every 10 seconds for better real-time updates
    const interval = setInterval(() => {
      fetchUnreadCount();
      if (isOpen) {
        fetchNotifications();
      }
    }, 10000);
    
    return () => clearInterval(interval);
  }, [isOpen]);

  const fetchDoctorProfile = async () => {
    try {
      const response = await apiFetch<{ doctor: any }>('/api/doctors/profile');
      if (response.doctor) {
        setDoctorProfile(response.doctor);
        setProfileIncomplete(!response.doctor.profileCompleted);
      }
    } catch (error) {
      console.error('Error fetching doctor profile:', error);
    }
  };

  const fetchPatientProfile = async () => {
    try {
      const response = await apiFetch<{ user: any }>('/api/auth/me');
      if (response.user) {
        setPatientProfile(response.user);
        const incomplete = !isPatientProfileComplete(response.user);
        setProfileIncomplete(incomplete);
      }
    } catch (error) {
      console.error('Error fetching patient profile:', error);
    }
  };

  const fetchNotifications = async () => {
    try {
      setLoading(true);
      const response = await apiFetch<{ notifications: Notification[] }>('/api/notifications/user');
      setNotifications(response.notifications || []);
    } catch (error) {
      // Silently handle - notifications are optional
      setNotifications([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchUnreadCount = async () => {
    try {
      const response = await apiFetch<{ unreadCount: number }>('/api/notifications/unread-count');
      let count = response.unreadCount || 0;
      
      // Add profile incomplete indicator for both doctors and patients
      if (profileIncomplete && (user?.role === 'doctor' || user?.role === 'patient')) {
        count += 1;
      }
      
      setUnreadCount(count);
    } catch (error) {
      // Silently handle - notifications are optional
      const count = (profileIncomplete && (user?.role === 'doctor' || user?.role === 'patient')) ? 1 : 0;
      setUnreadCount(count);
    }
  };

  const markAsRead = async (notificationId: string) => {
    try {
      await apiFetch(`/api/notifications/${notificationId}/read`, { method: 'PUT' });
      
      // Update local state
      setNotifications(notifications.map(n => 
        n._id === notificationId ? { ...n, isRead: true } : n
      ));
      
      // Update unread count
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (error) {
      console.error('Failed to mark notification as read:', error);
    }
  };

  const clearNotification = async (notificationId: string, event: React.MouseEvent) => {
    event.stopPropagation();
    try {
      await apiFetch(`/api/notifications/user/${notificationId}`, { method: 'DELETE' });
      
      // Remove from local state
      const notification = notifications.find(n => n._id === notificationId);
      setNotifications(notifications.filter(n => n._id !== notificationId));
      
      // Update unread count if it was unread
      if (notification && !notification.isRead) {
        setUnreadCount(prev => Math.max(0, prev - 1));
      }
      
      toast.success('Notification cleared');
    } catch (error) {
      console.error('Failed to clear notification:', error);
      toast.error('Failed to clear notification');
    }
  };

  const clearAllNotifications = async () => {
    try {
      await apiFetch('/api/notifications/user-clear-all', { method: 'DELETE' });
      
      // Clear local state
      setNotifications([]);
      setUnreadCount(0);
      
      toast.success('All notifications cleared');
    } catch (error) {
      console.error('Failed to clear all notifications:', error);
      toast.error('Failed to clear all notifications');
    }
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'info':
        return <Info className="h-5 w-5 text-blue-600" />;
      case 'warning':
        return <AlertTriangle className="h-5 w-5 text-yellow-600" />;
      case 'alert':
        return <AlertTriangle className="h-5 w-5 text-red-600" />;
      case 'success':
        return <CheckCircle className="h-5 w-5 text-green-600" />;
      default:
        return <Bell className="h-5 w-5 text-gray-600" />;
    }
  };

  const getNotificationBgColor = (type: string) => {
    switch (type) {
      case 'info':
        return 'bg-blue-100 dark:bg-blue-900/30';
      case 'warning':
        return 'bg-yellow-100 dark:bg-yellow-900/30';
      case 'alert':
        return 'bg-red-100 dark:bg-red-900/30';
      case 'success':
        return 'bg-green-100 dark:bg-green-900/30';
      default:
        return 'bg-gray-100 dark:bg-gray-900/30';
    }
  };

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        <Button 
          variant="ghost" 
          size="icon" 
          className="relative hover:bg-primary/10 transition-all duration-300 hover:scale-110"
          onClick={() => {
            setIsOpen(!isOpen);
            if (!isOpen) fetchNotifications();
          }}
        >
          <motion.div
            animate={(unreadCount > 0 || (profileIncomplete && (user?.role === 'doctor' || user?.role === 'patient'))) ? {
              scale: [1, 1.2, 1],
              rotate: [0, -10, 10, -10, 0],
            } : {}}
            transition={{
              duration: 0.5,
              repeat: (unreadCount > 0 || (profileIncomplete && (user?.role === 'doctor' || user?.role === 'patient'))) ? Infinity : 0,
              repeatDelay: 3,
            }}
          >
            <Bell className="h-5 w-5" />
          </motion.div>
          {(unreadCount > 0 || (profileIncomplete && (user?.role === 'doctor' || user?.role === 'patient'))) && (
            <>
              {/* Pulsing ring effect - always animating when profile incomplete */}
              <motion.div
                className="absolute inset-0 rounded-full border-2"
                style={{
                  borderColor: (profileIncomplete && (user?.role === 'doctor' || user?.role === 'patient'))
                    ? 'rgb(249, 115, 22)' // orange for profile incomplete
                    : 'rgb(239, 68, 68)' // red for regular notifications
                }}
                animate={{
                  scale: [1, 1.8, 1],
                  opacity: [0.6, 0, 0.6],
                }}
                transition={{
                  duration: 2,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              />
              <motion.div
                className="absolute inset-0 rounded-full border-2"
                style={{
                  borderColor: (profileIncomplete && (user?.role === 'doctor' || user?.role === 'patient'))
                    ? 'rgb(249, 115, 22)' // orange
                    : 'rgb(239, 68, 68)' // red
                }}
                animate={{
                  scale: [1, 1.5, 1],
                  opacity: [0.4, 0, 0.4],
                }}
                transition={{
                  duration: 2,
                  repeat: Infinity,
                  ease: "easeInOut",
                  delay: 0.4,
                }}
              />
              
              {/* Badge with animation */}
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="absolute -top-1 -right-1"
              >
                <Badge 
                  variant="destructive"
                  className="h-5 w-5 flex items-center justify-center p-0 text-xs font-bold shadow-lg animate-pulse"
                  style={{
                    backgroundColor: (profileIncomplete && (user?.role === 'doctor' || user?.role === 'patient'))
                      ? 'rgb(249, 115, 22)' // orange for profile incomplete
                      : 'rgb(239, 68, 68)', // red for regular notifications
                    boxShadow: (profileIncomplete && (user?.role === 'doctor' || user?.role === 'patient'))
                      ? '0 10px 15px -3px rgba(249, 115, 22, 0.5)'
                      : '0 10px 15px -3px rgba(239, 68, 68, 0.5)'
                  }}
                >
                  {unreadCount > 0 ? (unreadCount > 9 ? '9+' : unreadCount) : '!'}
                </Badge>
              </motion.div>
              
              {/* Glow effect */}
              <div 
                className="absolute inset-0 rounded-full blur-md animate-pulse"
                style={{
                  backgroundColor: profileIncomplete
                    ? 'rgba(249, 115, 22, 0.2)' // orange glow
                    : 'rgba(239, 68, 68, 0.2)' // red glow
                }}
              />
            </>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 md:w-96 p-0">
        <Card className="border-0 shadow-none">
          <CardHeader className="pb-3 border-b">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg">Notifications</CardTitle>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <Badge variant="secondary">{unreadCount} new</Badge>
                )}
                {notifications.length > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={clearAllNotifications}
                    className="h-7 px-2 text-xs hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="h-3 w-3 mr-1" />
                    Clear All
                  </Button>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="h-[400px]">
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <Clock className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <div className="divide-y">
                  {/* System Notification: Profile Completion for Doctors */}
                  {user?.role === 'doctor' && doctorProfile && !doctorProfile.profileCompleted && (
                    <motion.div
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      className="p-4 hover:bg-muted/50 transition-colors cursor-pointer border-l-4 border-orange-500 bg-orange-50/50 dark:bg-orange-900/10"
                      onClick={() => {
                        navigate('/doctor/profile');
                        setIsOpen(false);
                      }}
                    >
                      <div className="flex items-start gap-3">
                        <div className="mt-1 p-2 rounded-full bg-orange-100 dark:bg-orange-900/30">
                          <AlertTriangle className="h-5 w-5 text-orange-600" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2 mb-1">
                            <h4 className="font-semibold text-sm text-orange-900 dark:text-orange-300">Complete Your Profile and Availability</h4>
                            <motion.div
                              className="flex-shrink-0"
                              animate={{
                                scale: [1, 1.2, 1],
                              }}
                              transition={{
                                duration: 2,
                                repeat: Infinity,
                                ease: "easeInOut",
                              }}
                            >
                              <Badge variant="outline" className="border-orange-500 text-orange-600 text-xs">
                                Action Required
                              </Badge>
                            </motion.div>
                          </div>
                          <p className="text-xs text-orange-700 dark:text-orange-400 leading-relaxed mb-2">
                            Your profile is incomplete. Please fill in all required information including specialization, experience, consultation fee, bio, phone, address, education, certifications, languages, and set your availability schedule to submit your profile for admin approval.
                          </p>
                          <Button
                            size="sm"
                            className="mt-2 bg-orange-600 hover:bg-orange-700 text-white text-xs"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate('/doctor/profile');
                              setIsOpen(false);
                            }}
                          >
                            Complete Now →
                          </Button>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {/* System Notification: Profile Completion for Patients */}
                  {user?.role === 'patient' && patientProfile && profileIncomplete && (
                    <motion.div
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      className="p-4 hover:bg-muted/50 transition-colors cursor-pointer border-l-4 border-orange-500 bg-orange-50/50 dark:bg-orange-900/10"
                      onClick={() => {
                        navigate('/patient/profile');
                        setIsOpen(false);
                      }}
                    >
                      <div className="flex items-start gap-3">
                        <div className="mt-1 p-2 rounded-full bg-orange-100 dark:bg-orange-900/30">
                          <User className="h-5 w-5 text-orange-600" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2 mb-1">
                            <h4 className="font-semibold text-sm text-orange-900 dark:text-orange-300">Complete Your Profile</h4>
                            <motion.div
                              className="flex-shrink-0"
                              animate={{
                                scale: [1, 1.2, 1],
                              }}
                              transition={{
                                duration: 2,
                                repeat: Infinity,
                                ease: "easeInOut",
                              }}
                            >
                              <Badge variant="outline" className="border-orange-500 text-orange-600 text-xs">
                                Action Required
                              </Badge>
                            </motion.div>
                          </div>
                          <p className="text-xs text-orange-700 dark:text-orange-400 leading-relaxed mb-2">
                            Welcome! Please complete your profile by adding your phone number, date of birth, gender, and address to get the best healthcare experience.
                          </p>
                          <Button
                            size="sm"
                            className="mt-2 bg-orange-600 hover:bg-orange-700 text-white text-xs"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate('/patient/profile');
                              setIsOpen(false);
                            }}
                          >
                            Complete Now →
                          </Button>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {notifications.length === 0 && !(profileIncomplete && (user?.role === 'doctor' || user?.role === 'patient')) ? (
                    <div className="flex flex-col items-center justify-center py-12 px-4">
                      <Bell className="h-12 w-12 text-muted-foreground/30 mb-3" />
                      <p className="text-muted-foreground text-sm text-center">
                        No notifications yet
                      </p>
                    </div>
                  ) : (
                    <AnimatePresence>
                      {notifications.map((notification) => (
                        <motion.div
                          key={notification._id}
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: 20 }}
                          className={`p-4 hover:bg-muted/50 transition-colors cursor-pointer ${
                            !notification.isRead ? 'bg-primary/5' : ''
                          }`}
                          onClick={() => {
                            if (!notification.isRead) {
                              markAsRead(notification._id);
                            }
                          }}
                        >
                        <div className="flex items-start space-x-3 group">
                          <div className={`p-2 rounded-lg ${getNotificationBgColor(notification.type)}`}>
                            {getNotificationIcon(notification.type)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <h4 className={`text-sm font-semibold ${!notification.isRead ? 'text-foreground' : 'text-muted-foreground'}`}>
                                {notification.title}
                              </h4>
                              <div className="flex items-center gap-1">
                                {!notification.isRead && (
                                  <div className="h-2 w-2 rounded-full bg-primary flex-shrink-0 mt-1" />
                                )}
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={(e) => clearNotification(notification._id, e)}
                                  className="h-6 w-6 p-0 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-destructive/10 hover:text-destructive"
                                >
                                  <X className="h-3 w-3" />
                                </Button>
                              </div>
                            </div>
                            <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                              {notification.message}
                            </p>
                            <div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground">
                              <Clock className="h-3 w-3" />
                              <span>{new Date(notification.sentDate).toLocaleString()}</span>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                      ))}
                    </AnimatePresence>
                  )}
                </div>
              )}
            </ScrollArea>
          </CardContent>
        </Card>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default NotificationDropdown;
