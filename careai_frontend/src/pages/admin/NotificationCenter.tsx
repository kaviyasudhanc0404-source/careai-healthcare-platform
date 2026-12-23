import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api';
import {
  ArrowLeft,
  Send,
  Bell,
  Users,
  Stethoscope,
  AlertTriangle,
  CheckCircle,
  Clock,
  Megaphone,
  Info,
  Trash2,
  Mail,
  X,
  UserCircle,
  Search
} from 'lucide-react';

interface Notification {
  _id: string;
  id?: number;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'alert' | 'success';
  targetAudience: 'all' | 'doctors' | 'patients' | 'individual';
  sentDate: string;
  status: string;
  recipients: number;
  emailSent?: boolean;
  emailStatus?: { success: number; failed: number };
}

interface UserOption {
  _id: string;
  name: string;
  email: string;
  username?: string;
  specialization?: string;
}

const NotificationCenter: React.FC = () => {
  const navigate = useNavigate();
  const [notificationTitle, setNotificationTitle] = useState('');
  const [notificationMessage, setNotificationMessage] = useState('');
  const [targetAudience, setTargetAudience] = useState('all');
  const [notificationType, setNotificationType] = useState('info');
  const [sentNotifications, setSentNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendEmail, setSendEmail] = useState(false);
  const [patients, setPatients] = useState<UserOption[]>([]);
  const [doctors, setDoctors] = useState<UserOption[]>([]);
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [showUserDropdown, setShowUserDropdown] = useState(false);
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [userTypeFilter, setUserTypeFilter] = useState<'all' | 'patients' | 'doctors'>('all');

  useEffect(() => {
    fetchNotifications();
    fetchUsers();
  }, []);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      // Don't close if clicking inside the dropdown container or on a checkbox
      if (showUserDropdown && 
          !target.closest('.user-dropdown-container') && 
          !target.closest('[role="checkbox"]') &&
          !target.closest('button[role="checkbox"]')) {
        setShowUserDropdown(false);
      }
    };

    if (showUserDropdown) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [showUserDropdown]);

  const fetchUsers = async () => {
    try {
      const [patientsRes, doctorsRes] = await Promise.all([
        apiFetch<{ patients: UserOption[] }>('/api/notifications/users/patients'),
        apiFetch<{ doctors: UserOption[] }>('/api/notifications/users/doctors')
      ]);
      setPatients(patientsRes.patients || []);
      setDoctors(doctorsRes.doctors || []);
    } catch (error) {
      console.error('Failed to fetch users:', error);
    }
  };

  const fetchNotifications = async () => {
    try {
      setLoading(true);
      const response = await apiFetch<{ notifications: Notification[] }>('/api/notifications/all');
      setSentNotifications(response.notifications || []);
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
      toast.error('Failed to load notification history');
    } finally {
      setLoading(false);
    }
  };

  const handleSendNotification = async () => {
    if (!notificationTitle.trim() || !notificationMessage.trim()) {
      toast.error('Please fill in all required fields');
      return;
    }

    if (targetAudience === 'individual' && selectedUsers.length === 0) {
      toast.error('Please select at least one user');
      return;
    }
    
    try {
      setSending(true);
      const response = await apiFetch<{ message: string; notification: Notification; emailSent?: boolean; emailStatus?: any }>('/api/notifications/send', {
        method: 'POST',
        body: JSON.stringify({
          title: notificationTitle,
          message: notificationMessage,
          targetAudience,
          type: notificationType,
          specificUserIds: targetAudience === 'individual' ? selectedUsers : undefined,
          sendEmail
        })
      });

      const audienceText = targetAudience === 'individual' 
        ? `${selectedUsers.length} selected user(s)` 
        : targetAudience === 'all' ? 'all users' : targetAudience;

      const emailText = response.emailSent 
        ? ` | Emails: ${response.emailStatus?.success || 0} sent, ${response.emailStatus?.failed || 0} failed`
        : '';

      toast.success('Notification sent successfully!', {
        description: `Sent to ${audienceText}${emailText}`
      });
      
      // Reset form
      setNotificationTitle('');
      setNotificationMessage('');
      setTargetAudience('all');
      setNotificationType('info');
      setSelectedUsers([]);
      setSendEmail(false);
      setUserSearchQuery('');
      setUserTypeFilter('all');
      setShowUserDropdown(false);

      // Refresh notification list
      fetchNotifications();
    } catch (error) {
      console.error('Failed to send notification:', error);
      toast.error('Failed to send notification');
    } finally {
      setSending(false);
    }
  };

  const handleDeleteNotification = async (id: string) => {
    if (!confirm('Are you sure you want to delete this notification?')) return;

    try {
      await apiFetch(`/api/notifications/${id}`, { method: 'DELETE' });
      toast.success('Notification deleted successfully');
      fetchNotifications();
    } catch (error) {
      console.error('Failed to delete notification:', error);
      toast.error('Failed to delete notification');
    }
  };

  const getNotificationTypeIcon = (type: string) => {
    switch (type) {
      case 'info':
        return <Bell className="h-4 w-4 text-blue-600" />;
      case 'warning':
        return <AlertTriangle className="h-4 w-4 text-yellow-600" />;
      case 'alert':
        return <AlertTriangle className="h-4 w-4 text-red-600" />;
      case 'success':
        return <CheckCircle className="h-4 w-4 text-green-600" />;
      default:
        return <Bell className="h-4 w-4 text-gray-600" />;
    }
  };

  const getNotificationTypeBadge = (type: string) => {
    switch (type) {
      case 'info':
        return <Badge variant="outline" className="bg-blue-100 text-blue-800">Info</Badge>;
      case 'warning':
        return <Badge variant="outline" className="bg-yellow-100 text-yellow-800">Warning</Badge>;
      case 'alert':
        return <Badge variant="destructive">Alert</Badge>;
      case 'success':
        return <Badge variant="outline" className="bg-green-100 text-green-800">Success</Badge>;
      default:
        return <Badge variant="outline">{type}</Badge>;
    }
  };

  const getAudienceIcon = (audience: string) => {
    switch (audience) {
      case 'doctors':
        return <Stethoscope className="h-4 w-4 text-primary" />;
      case 'patients':
        return <Users className="h-4 w-4 text-secondary" />;
      case 'individual':
        return <UserCircle className="h-4 w-4 text-purple-600" />;
      default:
        return <Users className="h-4 w-4 text-gray-600" />;
    }
  };

  const handleUserToggle = (userId: string) => {
    setSelectedUsers(prev => 
      prev.includes(userId) 
        ? prev.filter(id => id !== userId)
        : [...prev, userId]
    );
  };

  const removeSelectedUser = (userId: string) => {
    setSelectedUsers(prev => prev.filter(id => id !== userId));
  };

  const getUserList = () => {
    if (targetAudience === 'individual') {
      let users: UserOption[] = [];
      
      if (userTypeFilter === 'all') {
        users = [...patients.map(p => ({ ...p, userType: 'patient' })), ...doctors.map(d => ({ ...d, userType: 'doctor' }))];
      } else if (userTypeFilter === 'patients') {
        users = patients.map(p => ({ ...p, userType: 'patient' }));
      } else if (userTypeFilter === 'doctors') {
        users = doctors.map(d => ({ ...d, userType: 'doctor' }));
      }
      
      return users;
    }
    return [];
  };

  const filteredUsers = getUserList().filter(user => {
    const searchLower = userSearchQuery.toLowerCase();
    return (
      user.name.toLowerCase().includes(searchLower) ||
      user.email.toLowerCase().includes(searchLower) ||
      (user.username && user.username.toLowerCase().includes(searchLower)) ||
      (user.specialization && user.specialization.toLowerCase().includes(searchLower))
    );
  });

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
      {/* Modern Header with Glass Effect */}
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="sticky top-0 z-40 backdrop-blur-xl bg-white/80 border-b border-gray-200 shadow-sm"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate('/admin/dashboard')}
                className="hover:bg-primary/10 transition-colors"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Dashboard
              </Button>
              <div className="h-8 w-px bg-gray-300"></div>
              <div className="flex items-center gap-3">
                <div className="relative">
                  <div className="absolute inset-0 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl blur-lg opacity-60"></div>
                  <div className="relative bg-gradient-to-r from-blue-600 to-indigo-600 p-3 rounded-2xl">
                    <Bell className="h-6 w-6 text-white" />
                  </div>
                </div>
                <div>
                  <h1 className="text-2xl lg:text-3xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
                    Notification Center
                  </h1>
                  <p className="text-sm text-gray-600">Send alerts and manage notifications</p>
                </div>
              </div>
            </div>
            <Badge className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white border-0 px-4 py-2 text-sm shadow-lg">
              <Bell className="h-4 w-4 mr-2" />
              {sentNotifications.length} Sent
            </Badge>
          </div>
        </div>
      </motion.div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Tabs defaultValue="send" className="w-full space-y-6">
          <TabsList className="grid w-full max-w-md mx-auto grid-cols-2 h-14 bg-white shadow-md rounded-2xl p-1">
            <TabsTrigger 
              value="send" 
              className="text-base font-medium rounded-xl data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-600 data-[state=active]:to-indigo-600 data-[state=active]:text-white data-[state=active]:shadow-lg transition-all"
            >
              <Send className="h-4 w-4 mr-2" />
              Send New
            </TabsTrigger>
            <TabsTrigger 
              value="history" 
              className="text-base font-medium rounded-xl data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-600 data-[state=active]:to-indigo-600 data-[state=active]:text-white data-[state=active]:shadow-lg transition-all"
            >
              <Clock className="h-4 w-4 mr-2" />
              History
            </TabsTrigger>
          </TabsList>

          <TabsContent value="send" className="mt-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="grid grid-cols-1 lg:grid-cols-3 gap-6"
            >
              {/* Left Column - Main Form */}
              <div className="lg:col-span-2 space-y-6">
                <Card className="bg-white shadow-xl rounded-3xl border-0 overflow-hidden">
                  <CardHeader className="bg-gradient-to-r from-blue-50 to-indigo-50 border-b">
                    <CardTitle className="flex items-center space-x-3 text-xl">
                      <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-2.5 rounded-xl shadow-md">
                        <Megaphone className="h-5 w-5 text-white" />
                      </div>
                      <span className="font-bold text-gray-800">Notification Details</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-6 space-y-6">
                    {/* Title Input */}
                    <div className="space-y-3">
                      <Label htmlFor="title" className="text-base font-semibold text-gray-700 flex items-center gap-2">
                        <div className="h-1.5 w-1.5 rounded-full bg-blue-600"></div>
                        Notification Title
                      </Label>
                      <Input
                        id="title"
                        placeholder="e.g., System Maintenance Alert"
                        value={notificationTitle}
                        onChange={(e) => setNotificationTitle(e.target.value)}
                        className="h-12 text-base border-2 border-gray-200 focus:border-blue-500 rounded-xl transition-all"
                      />
                    </div>

                    {/* Message Textarea */}
                    <div className="space-y-3">
                      <Label htmlFor="message" className="text-base font-semibold text-gray-700 flex items-center gap-2">
                        <div className="h-1.5 w-1.5 rounded-full bg-blue-600"></div>
                        Message Content
                      </Label>
                      <Textarea
                        id="message"
                        placeholder="Enter your detailed notification message here..."
                        rows={6}
                        value={notificationMessage}
                        onChange={(e) => setNotificationMessage(e.target.value)}
                        className="text-base resize-none border-2 border-gray-200 focus:border-blue-500 rounded-xl transition-all"
                      />
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-gray-500">{notificationMessage.length} / 500 characters</span>
                        <span className={`font-medium ${notificationMessage.length > 450 ? 'text-orange-500' : 'text-gray-400'}`}>
                          {500 - notificationMessage.length} remaining
                        </span>
                      </div>
                    </div>

                    {/* Target Audience Section */}
                    <div className="space-y-4">
                      <Label className="text-base font-semibold text-gray-700 flex items-center gap-2">
                        <div className="h-1.5 w-1.5 rounded-full bg-blue-600"></div>
                        Target Audience
                      </Label>
                      <RadioGroup value={targetAudience} onValueChange={(val) => {
                        setTargetAudience(val);
                        setSelectedUsers([]);
                        setUserSearchQuery('');
                        setUserTypeFilter('all');
                        setShowUserDropdown(false);
                      }}>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <motion.div 
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                            className={`flex items-center space-x-3 p-4 border-2 rounded-2xl cursor-pointer transition-all shadow-sm ${
                              targetAudience === 'all' 
                                ? 'border-blue-500 bg-blue-50 shadow-md' 
                                : 'border-gray-200 hover:border-blue-300 bg-white'
                            }`}
                            onClick={() => {
                              setTargetAudience('all');
                              setSelectedUsers([]);
                              setUserSearchQuery('');
                              setUserTypeFilter('all');
                              setShowUserDropdown(false);
                            }}
                          >
                            <RadioGroupItem value="all" id="all" className="border-2" />
                            <Label htmlFor="all" className="flex items-center space-x-3 cursor-pointer flex-1">
                              <div className={`p-2.5 rounded-xl ${targetAudience === 'all' ? 'bg-blue-600' : 'bg-blue-100'}`}>
                                <Users className={`h-5 w-5 ${targetAudience === 'all' ? 'text-white' : 'text-blue-600'}`} />
                              </div>
                              <span className="font-semibold text-sm">All Users</span>
                            </Label>
                          </motion.div>

                          <motion.div 
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                            className={`flex items-center space-x-3 p-4 border-2 rounded-2xl cursor-pointer transition-all shadow-sm ${
                              targetAudience === 'doctors' 
                                ? 'border-teal-500 bg-teal-50 shadow-md' 
                                : 'border-gray-200 hover:border-teal-300 bg-white'
                            }`}
                            onClick={() => {
                              setTargetAudience('doctors');
                              setSelectedUsers([]);
                              setUserSearchQuery('');
                              setUserTypeFilter('all');
                              setShowUserDropdown(false);
                            }}
                          >
                            <RadioGroupItem value="doctors" id="doctors" className="border-2" />
                            <Label htmlFor="doctors" className="flex items-center space-x-3 cursor-pointer flex-1">
                              <div className={`p-2.5 rounded-xl ${targetAudience === 'doctors' ? 'bg-teal-600' : 'bg-teal-100'}`}>
                                <Stethoscope className={`h-5 w-5 ${targetAudience === 'doctors' ? 'text-white' : 'text-teal-600'}`} />
                              </div>
                              <span className="font-semibold text-sm">Doctors</span>
                            </Label>
                          </motion.div>

                          <motion.div 
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                            className={`flex items-center space-x-3 p-4 border-2 rounded-2xl cursor-pointer transition-all shadow-sm ${
                              targetAudience === 'patients' 
                                ? 'border-purple-500 bg-purple-50 shadow-md' 
                                : 'border-gray-200 hover:border-purple-300 bg-white'
                            }`}
                            onClick={() => {
                              setTargetAudience('patients');
                              setSelectedUsers([]);
                              setUserSearchQuery('');
                              setUserTypeFilter('all');
                              setShowUserDropdown(false);
                            }}
                          >
                            <RadioGroupItem value="patients" id="patients" className="border-2" />
                            <Label htmlFor="patients" className="flex items-center space-x-3 cursor-pointer flex-1">
                              <div className={`p-2.5 rounded-xl ${targetAudience === 'patients' ? 'bg-purple-600' : 'bg-purple-100'}`}>
                                <Users className={`h-5 w-5 ${targetAudience === 'patients' ? 'text-white' : 'text-purple-600'}`} />
                              </div>
                              <span className="font-semibold text-sm">Patients</span>
                            </Label>
                          </motion.div>

                          <motion.div 
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                            className={`flex items-center space-x-3 p-4 border-2 rounded-2xl cursor-pointer transition-all shadow-sm ${
                              targetAudience === 'individual' 
                                ? 'border-indigo-500 bg-indigo-50 shadow-md' 
                                : 'border-gray-200 hover:border-indigo-300 bg-white'
                            }`}
                            onClick={() => setTargetAudience('individual')}
                          >
                            <RadioGroupItem value="individual" id="individual" className="border-2" />
                            <Label htmlFor="individual" className="flex items-center space-x-3 cursor-pointer flex-1">
                              <div className={`p-2.5 rounded-xl ${targetAudience === 'individual' ? 'bg-indigo-600' : 'bg-indigo-100'}`}>
                                <UserCircle className={`h-5 w-5 ${targetAudience === 'individual' ? 'text-white' : 'text-indigo-600'}`} />
                              </div>
                              <span className="font-semibold text-sm">Individual</span>
                            </Label>
                          </motion.div>
                        </div>
                      </RadioGroup>

                      {/* Enhanced User Selection for Individual */}
                      {targetAudience === 'individual' && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="mt-4 space-y-4 p-5 bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 rounded-2xl border-2 border-indigo-300 shadow-inner"
                        >
                          <div className="flex items-center justify-between">
                            <Label className="text-base font-bold text-indigo-900 flex items-center gap-2">
                              <UserCircle className="h-5 w-5" />
                              Select Individual Users
                            </Label>
                            <Badge className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white text-sm px-3 py-1">
                              {selectedUsers.length} Selected
                            </Badge>
                          </div>

                          {/* Filter Tabs */}
                          <div className="flex gap-2 p-1.5 bg-white/70 backdrop-blur-sm rounded-xl border border-indigo-200 shadow-sm">
                            <button
                              onClick={() => setUserTypeFilter('all')}
                              className={`flex-1 px-3 py-2 rounded-md text-sm font-medium transition-all ${
                                userTypeFilter === 'all'
                                  ? 'bg-indigo-600 text-white shadow-sm'
                                  : 'text-gray-600 hover:bg-gray-100'
                              }`}
                            >
                              <Users className="h-4 w-4 inline mr-1" />
                              All ({patients.length + doctors.length})
                            </button>
                            <button
                              onClick={() => setUserTypeFilter('patients')}
                              className={`flex-1 px-3 py-2 rounded-md text-sm font-medium transition-all ${
                                userTypeFilter === 'patients'
                                  ? 'bg-purple-600 text-white shadow-sm'
                                  : 'text-gray-600 hover:bg-gray-100'
                              }`}
                            >
                              <Users className="h-4 w-4 inline mr-1" />
                              Patients ({patients.length})
                            </button>
                            <button
                              onClick={() => setUserTypeFilter('doctors')}
                              className={`flex-1 px-3 py-2 rounded-md text-sm font-medium transition-all ${
                                userTypeFilter === 'doctors'
                                  ? 'bg-teal-600 text-white shadow-sm'
                                  : 'text-gray-600 hover:bg-gray-100'
                              }`}
                            >
                              <Stethoscope className="h-4 w-4 inline mr-1" />
                              Doctors ({doctors.length})
                            </button>
                          </div>

                          {/* Search Bar */}
                          <div className="relative user-dropdown-container">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                            <Input
                              placeholder="Search by name, email, or specialization..."
                              value={userSearchQuery}
                              onChange={(e) => setUserSearchQuery(e.target.value)}
                              onFocus={() => setShowUserDropdown(true)}
                              className="pl-10 h-12 text-base bg-white border-2 border-indigo-200 focus:border-indigo-400"
                            />
                            {userSearchQuery && (
                              <button
                                onClick={() => setUserSearchQuery('')}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                              >
                                <X className="h-4 w-4" />
                              </button>
                            )}
                          </div>

                          {/* User List Dropdown */}
                          {showUserDropdown && (
                            <motion.div
                              initial={{ opacity: 0, y: -10 }}
                              animate={{ opacity: 1, y: 0 }}
                              className="bg-white border-2 border-indigo-200 rounded-xl shadow-xl max-h-80 overflow-hidden user-dropdown-container"
                            >
                              <div className="p-3 bg-indigo-50 border-b-2 border-indigo-200 flex items-center justify-between">
                                <span className="text-sm font-semibold text-indigo-900">
                                  {filteredUsers.length} User{filteredUsers.length !== 1 ? 's' : ''} Found
                                </span>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setShowUserDropdown(false)}
                                  className="h-7 px-2"
                                >
                                  <X className="h-4 w-4" />
                                </Button>
                              </div>
                              
                              <div className="overflow-y-auto max-h-64 divide-y">
                                {filteredUsers.length === 0 ? (
                                  <div className="p-8 text-center">
                                    <Search className="h-12 w-12 mx-auto text-muted-foreground/30 mb-3" />
                                    <p className="text-muted-foreground text-sm">No users found matching your search</p>
                                  </div>
                                ) : (
                                  filteredUsers.map((user: any) => {
                                    const isDoctor = user.specialization || doctors.some(d => d._id === user._id);
                                    const isSelected = selectedUsers.includes(user._id);
                                    return (
                                      <motion.div
                                        key={user._id}
                                        whileHover={{ backgroundColor: '#f9fafb' }}
                                        className="flex items-center gap-3 p-4 cursor-pointer transition-colors"
                                        onClick={(e) => {
                                          // Only toggle if not clicking on the checkbox itself
                                          if (!(e.target as HTMLElement).closest('[role="checkbox"]')) {
                                            handleUserToggle(user._id);
                                          }
                                        }}
                                      >
                                        <Checkbox
                                          checked={isSelected}
                                          onCheckedChange={(checked) => {
                                            handleUserToggle(user._id);
                                          }}
                                          className="h-5 w-5"
                                        />
                                        <div className={`p-2 rounded-lg ${isDoctor ? 'bg-teal-100' : 'bg-purple-100'}`}>
                                          {isDoctor ? (
                                            <Stethoscope className="h-5 w-5 text-teal-600" />
                                          ) : (
                                            <UserCircle className="h-5 w-5 text-purple-600" />
                                          )}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                          <div className="flex items-center gap-2">
                                            <span className="font-semibold text-sm truncate">{user.name}</span>
                                            <Badge variant="outline" className="text-xs">
                                              {isDoctor ? 'Doctor' : 'Patient'}
                                            </Badge>
                                          </div>
                                          <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                                          {user.specialization && (
                                            <Badge variant="secondary" className="text-xs mt-1">
                                              {user.specialization}
                                            </Badge>
                                          )}
                                        </div>
                                        {isSelected && (
                                          <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0" />
                                        )}
                                      </motion.div>
                                    );
                                  })
                                )}
                              </div>

                              {filteredUsers.length > 0 && (
                                <div className="p-3 bg-gray-50 border-t flex gap-2">
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      const allFilteredIds = filteredUsers.map(u => u._id);
                                      setSelectedUsers(prev => {
                                        const notInFiltered = prev.filter(id => !allFilteredIds.includes(id));
                                        return [...notInFiltered, ...allFilteredIds];
                                      });
                                    }}
                                    className="flex-1"
                                  >
                                    Select All
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      const allFilteredIds = filteredUsers.map(u => u._id);
                                      setSelectedUsers(prev => prev.filter(id => !allFilteredIds.includes(id)));
                                    }}
                                    className="flex-1"
                                  >
                                    Deselect All
                                  </Button>
                                </div>
                              )}
                            </motion.div>
                          )}

                          {/* Selected Users Display */}
                          {selectedUsers.length > 0 && (
                            <motion.div
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              className="space-y-2"
                            >
                              <div className="flex items-center justify-between">
                                <Label className="text-sm font-semibold text-indigo-900">
                                  Selected Users ({selectedUsers.length})
                                </Label>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setSelectedUsers([])}
                                  className="h-7 text-xs text-red-600 hover:text-red-700 hover:bg-red-50"
                                >
                                  Clear All
                                </Button>
                              </div>
                              <div className="flex flex-wrap gap-2 p-4 bg-white rounded-lg border-2 border-indigo-100 max-h-40 overflow-y-auto">
                                {selectedUsers.map(userId => {
                                  const allUsers = [...patients, ...doctors];
                                  const user = allUsers.find(u => u._id === userId);
                                  const isDoctor = doctors.some(d => d._id === userId);
                                  return user ? (
                                    <motion.div
                                      key={userId}
                                      initial={{ scale: 0.8, opacity: 0 }}
                                      animate={{ scale: 1, opacity: 1 }}
                                      exit={{ scale: 0.8, opacity: 0 }}
                                    >
                                      <Badge
                                        variant="secondary"
                                        className={`flex items-center gap-2 pl-2 pr-1 py-1.5 text-sm ${
                                          isDoctor
                                            ? 'bg-teal-100 text-teal-900 border-teal-300'
                                            : 'bg-purple-100 text-purple-900 border-purple-300'
                                        }`}
                                      >
                                        {isDoctor ? (
                                          <Stethoscope className="h-3 w-3" />
                                        ) : (
                                          <UserCircle className="h-3 w-3" />
                                        )}
                                        <span className="font-medium">{user.name}</span>
                                        <button
                                          onClick={(e) => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            removeSelectedUser(userId);
                                          }}
                                          className="ml-1 hover:bg-black/10 rounded-full p-1 transition-colors"
                                        >
                                          <X className="h-3 w-3" />
                                        </button>
                                      </Badge>
                                    </motion.div>
                                  ) : null;
                                })}
                              </div>
                            </motion.div>
                          )}
                        </motion.div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Right Column - Notification Type & Actions */}
              <div className="space-y-6">
                <Card className="bg-white shadow-xl rounded-3xl border-0 overflow-hidden">
                  <CardHeader className="bg-gradient-to-r from-blue-50 to-indigo-50 border-b">
                    <CardTitle className="flex items-center space-x-3 text-xl">
                      <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-2.5 rounded-xl shadow-md">
                        <AlertTriangle className="h-5 w-5 text-white" />
                      </div>
                      <span className="font-bold text-gray-800">Notification Type</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-6">
                    <RadioGroup value={notificationType} onValueChange={setNotificationType} className="space-y-3">
                      <motion.div 
                        whileHover={{ scale: 1.03 }}
                        whileTap={{ scale: 0.97 }}
                        className={`flex items-center space-x-3 p-4 border-2 rounded-2xl cursor-pointer transition-all shadow-sm ${
                          notificationType === 'info' ? 'border-blue-500 bg-blue-50 shadow-md' : 'border-gray-200 hover:border-blue-300 bg-white'
                        }`}
                        onClick={() => setNotificationType('info')}
                      >
                        <RadioGroupItem value="info" id="info" className="border-2" />
                        <Label htmlFor="info" className="flex items-center space-x-3 cursor-pointer flex-1">
                          <div className={`p-2.5 rounded-xl ${notificationType === 'info' ? 'bg-blue-600' : 'bg-blue-100'}`}>
                            <Info className={`h-5 w-5 ${notificationType === 'info' ? 'text-white' : 'text-blue-600'}`} />
                          </div>
                          <span className="font-semibold">Information</span>
                        </Label>
                      </motion.div>
                      
                      <motion.div 
                        whileHover={{ scale: 1.03 }}
                        whileTap={{ scale: 0.97 }}
                        className={`flex items-center space-x-3 p-4 border-2 rounded-2xl cursor-pointer transition-all shadow-sm ${
                          notificationType === 'warning' ? 'border-yellow-500 bg-yellow-50 shadow-md' : 'border-gray-200 hover:border-yellow-300 bg-white'
                        }`}
                        onClick={() => setNotificationType('warning')}
                      >
                        <RadioGroupItem value="warning" id="warning" className="border-2" />
                        <Label htmlFor="warning" className="flex items-center space-x-3 cursor-pointer flex-1">
                          <div className={`p-2.5 rounded-xl ${notificationType === 'warning' ? 'bg-yellow-600' : 'bg-yellow-100'}`}>
                            <AlertTriangle className={`h-5 w-5 ${notificationType === 'warning' ? 'text-white' : 'text-yellow-600'}`} />
                          </div>
                          <span className="font-semibold">Warning</span>
                        </Label>
                      </motion.div>
                      
                      <motion.div 
                        whileHover={{ scale: 1.03 }}
                        whileTap={{ scale: 0.97 }}
                        className={`flex items-center space-x-3 p-4 border-2 rounded-2xl cursor-pointer transition-all shadow-sm ${
                          notificationType === 'alert' ? 'border-red-500 bg-red-50 shadow-md' : 'border-gray-200 hover:border-red-300 bg-white'
                        }`}
                        onClick={() => setNotificationType('alert')}
                      >
                        <RadioGroupItem value="alert" id="alert" className="border-2" />
                        <Label htmlFor="alert" className="flex items-center space-x-3 cursor-pointer flex-1">
                          <div className={`p-2.5 rounded-xl ${notificationType === 'alert' ? 'bg-red-600' : 'bg-red-100'}`}>
                            <AlertTriangle className={`h-5 w-5 ${notificationType === 'alert' ? 'text-white' : 'text-red-600'}`} />
                          </div>
                          <span className="font-semibold">Alert</span>
                        </Label>
                      </motion.div>
                      
                      <motion.div 
                        whileHover={{ scale: 1.03 }}
                        whileTap={{ scale: 0.97 }}
                        className={`flex items-center space-x-3 p-4 border-2 rounded-2xl cursor-pointer transition-all shadow-sm ${
                          notificationType === 'success' ? 'border-green-500 bg-green-50 shadow-md' : 'border-gray-200 hover:border-green-300 bg-white'
                        }`}
                        onClick={() => setNotificationType('success')}
                      >
                        <RadioGroupItem value="success" id="success" className="border-2" />
                        <Label htmlFor="success" className="flex items-center space-x-3 cursor-pointer flex-1">
                          <div className={`p-2.5 rounded-xl ${notificationType === 'success' ? 'bg-green-600' : 'bg-green-100'}`}>
                            <CheckCircle className={`h-5 w-5 ${notificationType === 'success' ? 'text-white' : 'text-green-600'}`} />
                          </div>
                          <span className="font-semibold">Success</span>
                        </Label>
                      </motion.div>
                    </RadioGroup>
                  </CardContent>
                </Card>

                {/* Email & Send Button */}
                <Card className="bg-gradient-to-br from-blue-600 to-indigo-600 shadow-2xl rounded-3xl border-0 overflow-hidden text-white">
                  <CardContent className="p-6 space-y-4">
                    <div className="flex items-center space-x-3 p-4 bg-white/10 backdrop-blur-sm rounded-2xl border border-white/20">
                      <Checkbox
                        id="sendEmail"
                        checked={sendEmail}
                        onCheckedChange={(checked) => setSendEmail(checked as boolean)}
                        className="border-white data-[state=checked]:bg-white data-[state=checked]:text-blue-600"
                      />
                      <Label htmlFor="sendEmail" className="text-white font-medium cursor-pointer flex items-center gap-2 flex-1">
                        <Mail className="h-5 w-5" />
                        Send via Email
                      </Label>
                    </div>
                    
                    <Button 
                      onClick={handleSendNotification}
                      disabled={!notificationTitle.trim() || !notificationMessage.trim() || sending || (targetAudience === 'individual' && selectedUsers.length === 0)}
                      className="w-full h-14 text-lg font-bold bg-white text-blue-600 hover:bg-gray-50 rounded-2xl shadow-lg disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                      size="lg"
                    >
                      {sending ? (
                        <><Clock className="h-5 w-5 mr-2 animate-spin" />Sending...</>
                      ) : (
                        <><Send className="h-5 w-5 mr-2" />Send Notification</>
                      )}
                    </Button>

                    {targetAudience === 'individual' && selectedUsers.length === 0 && (
                      <p className="text-xs text-white/80 text-center">
                        Please select at least one user
                      </p>
                    )}
                  </CardContent>
                </Card>
              </div>
            </motion.div>
          </TabsContent>

          <TabsContent value="history" className="mt-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
            >
              <Card className="medical-card">
                <CardHeader className="bg-muted/30">
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center space-x-2 text-xl">
                      <div className="bg-secondary/10 p-2 rounded-lg">
                        <Clock className="h-5 w-5 text-secondary" />
                      </div>
                      <span>Notification History</span>
                    </CardTitle>
                    <Badge variant="outline" className="text-base px-3 py-1">
                      {sentNotifications.length} Total
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="pt-6">
                  {loading ? (
                    <div className="text-center py-12">
                      <Clock className="h-16 w-16 mx-auto text-muted-foreground/30 mb-4 animate-spin" />
                      <p className="text-muted-foreground text-lg">Loading notifications...</p>
                    </div>
                  ) : sentNotifications.length === 0 ? (
                    <div className="text-center py-12">
                      <Bell className="h-16 w-16 mx-auto text-muted-foreground/30 mb-4" />
                      <p className="text-muted-foreground text-lg">No notifications sent yet</p>
                      <p className="text-sm text-muted-foreground mt-2">Create your first notification to get started</p>
                    </div>
                  ) : (
                  <div className="space-y-4">
                    <AnimatePresence>
                      {sentNotifications.map((notification, index) => (
                        <motion.div
                          key={notification._id}
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: 20 }}
                          transition={{ delay: index * 0.1 }}
                          whileHover={{ scale: 1.01 }}
                          className="border-2 border-border rounded-xl p-6 hover:border-primary/50 transition-all hover:shadow-lg"
                        >
                          <div className="flex items-start justify-between mb-4">
                            <div className="flex items-start space-x-4 flex-1">
                              <div className={`p-3 rounded-xl ${
                                notification.type === 'info' ? 'bg-blue-100' :
                                notification.type === 'warning' ? 'bg-yellow-100' :
                                notification.type === 'alert' ? 'bg-red-100' :
                                'bg-green-100'
                              }`}>
                                {getNotificationTypeIcon(notification.type)}
                              </div>
                              <div className="flex-1">
                                <h3 className="font-bold text-lg text-foreground mb-2">{notification.title}</h3>
                                <p className="text-muted-foreground leading-relaxed">{notification.message}</p>
                              </div>
                            </div>
                            <div className="flex flex-col items-end space-y-2 ml-4">
                              {getNotificationTypeBadge(notification.type)}
                              <Badge variant="outline" className="flex items-center space-x-1">
                                {getAudienceIcon(notification.targetAudience)}
                                <span className="capitalize">{notification.targetAudience}</span>
                              </Badge>
                            </div>
                          </div>
                          
                          <div className="flex items-center justify-between pt-4 border-t">
                            <div className="flex items-center gap-6 text-sm text-muted-foreground flex-wrap">
                              <div className="flex items-center gap-2">
                                <Users className="h-4 w-4" />
                                <span className="font-medium">{notification.recipients} recipients</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <Clock className="h-4 w-4" />
                                <span>{new Date(notification.sentDate).toLocaleString()}</span>
                              </div>
                              {notification.emailSent && (
                                <div className="flex items-center gap-2">
                                  <Mail className="h-4 w-4 text-primary" />
                                  <span className="font-medium text-primary">
                                    Email: {notification.emailStatus?.success || 0} sent
                                    {notification.emailStatus?.failed ? `, ${notification.emailStatus.failed} failed` : ''}
                                  </span>
                                </div>
                              )}
                            </div>
                            <div className="flex gap-2">
                              <Button 
                                variant="outline" 
                                size="sm" 
                                className="text-destructive hover:bg-destructive/10"
                                onClick={() => handleDeleteNotification(notification._id)}
                              >
                                <Trash2 className="h-4 w-4 mr-1" />
                                Delete
                              </Button>
                            </div>
                          </div>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default NotificationCenter;