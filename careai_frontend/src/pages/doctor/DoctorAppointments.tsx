import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { motion, AnimatePresence } from 'framer-motion';
import { format, startOfDay } from 'date-fns';
import {
  Calendar as CalendarIcon,
  ArrowLeft,
  Search,
  Clock,
  Video,
  Phone,
  MapPin,
  Plus,
  Edit,
  Trash2,
  CheckCircle,
  XCircle,
  AlertCircle,
  Shield,
  Mail,
  MessageSquare,
  RefreshCw,
  Stethoscope,
  FileText
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import DoctorSidebar from '@/components/doctor/DoctorSidebar';
import NotificationDropdown from '@/components/NotificationDropdown';
import AppointmentChat from '@/components/AppointmentChat';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api';

const DoctorAppointments: React.FC = () => {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFilter, setDateFilter] = useState<Date | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'upcoming' | 'cancelled' | 'completed'>('upcoming');
  
  // OTP verification state
  const [isOtpDialogOpen, setIsOtpDialogOpen] = useState(false);
  const [currentVerifyingAppointment, setCurrentVerifyingAppointment] = useState<any>(null);
  const [otpValue, setOtpValue] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [maskedEmail, setMaskedEmail] = useState('');

  // Reschedule dialog state
  const [isRescheduleDialogOpen, setIsRescheduleDialogOpen] = useState(false);
  const [rescheduleAppointment, setRescheduleAppointment] = useState<any>(null);
  const [newDate, setNewDate] = useState<Date | undefined>(undefined);
  const [newTime, setNewTime] = useState('');

  // Chat state
  const [appointmentChatOpen, setAppointmentChatOpen] = useState(false);
  const [chatAppointmentId, setChatAppointmentId] = useState<string | null>(null);
  const [chatPatientName, setChatPatientName] = useState<string>('');
  const [unreadCounts, setUnreadCounts] = useState<{ [key: string]: number }>({});

  useEffect(() => {
    fetchAppointments();
    fetchUnreadCounts();
    // Poll for unread counts every 5 seconds
    const interval = setInterval(fetchUnreadCounts, 5000);
    return () => clearInterval(interval);
  }, []);

  // Helper function to check if appointment time has passed (with 24 hour grace period)
  const isAppointmentExpired = (date: string, time: string): boolean => {
    const appointmentDateTime = new Date(`${date}T${time}:00`);
    // Add 24 hour grace period - appointment is only expired if it's 24+ hours past scheduled time
    const gracePeriod = 24 * 60 * 60 * 1000; // 24 hours in milliseconds
    const expiryTime = new Date(appointmentDateTime.getTime() + gracePeriod);
    const now = new Date();
    return now > expiryTime;
  };

  const fetchAppointments = async () => {
    try {
      setLoading(true);
      const response = await apiFetch<{ requests: any[] }>('/api/appointments/doctor/requests');
      
      const formattedAppointments = response.requests
        .filter((apt: any) => apt.status === 'confirmed' || apt.status === 'completed' || apt.status === 'cancelled')
        .map((apt: any) => {
          let appointmentStatus = apt.status;
          const expired = isAppointmentExpired(apt.preferredDate, apt.preferredTime);
          
          if (apt.status === 'confirmed' && expired) {
            appointmentStatus = 'cancelled';
          }
          
          return {
            id: apt._id,
            patientName: apt.patient?.name || apt.patientName || 'Unknown',
            patientEmail: apt.patient?.email || apt.patientEmail || '',
            patientPhone: apt.patientPhone || apt.patient?.phone || 'Not provided',
            age: apt.patientAge || 25,
            gender: 'Not specified',
            date: apt.preferredDate,
            time: apt.preferredTime,
            duration: 30,
            type: apt.consultationType === 'video' ? 'Video Consultation' : apt.consultationType === 'in-person' ? 'In-Person Visit' : 'Phone Consultation',
            status: appointmentStatus,
            consultationType: apt.consultationType,
            notes: apt.notes || '',
            symptoms: apt.symptoms || '',
            avatar: apt.patient?.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${apt.patient?.name || apt.patientName || 'user'}`,
            lastVisit: null,
            declineReason: expired && apt.status === 'confirmed' ? 'Appointment time expired' : apt.declineReason
          };
        });
      
      setAppointments(formattedAppointments);
    } catch (error: any) {
      console.error('Error fetching appointments:', error);
      toast.error('Failed to load appointments');
    } finally {
      setLoading(false);
    }
  };

  const fetchUnreadCounts = async () => {
    try {
      const response = await apiFetch<{ unreadCounts: { [key: string]: number } }>('/api/messages/unread-per-appointment');
      setUnreadCounts(response.unreadCounts || {});
    } catch (error) {
      console.error('Failed to fetch unread counts:', error);
    }
  };

  const filteredAppointments = appointments.filter(appointment => {
    const matchesSearch = appointment.patientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         appointment.type.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesDate = !dateFilter || appointment.date === format(dateFilter, 'yyyy-MM-dd');
    
    return matchesSearch && matchesDate;
  });

  const handleCancelAppointment = async (appointmentId: string) => {
    try {
      await apiFetch(`/api/appointments/${appointmentId}/cancel`, { method: 'PUT' });
      toast.success('Appointment cancelled. The patient has been notified.');
      fetchAppointments();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to cancel appointment');
    }
  };

  const handleCompleteAppointment = async (appointment: any) => {
    setCurrentVerifyingAppointment(appointment);
    setIsOtpDialogOpen(true);
    setOtpSent(false);
    setOtpValue('');
  };

  const handleSendOTP = async () => {
    if (!currentVerifyingAppointment) return;
    
    try {
      const response = await apiFetch<{ 
        message: string; 
        email: string; 
        otp?: string;
        emailSent?: boolean;
        emailError?: string;
      }>(
        `/api/appointments/${currentVerifyingAppointment.id}/generate-otp`,
        { method: 'POST' }
      );
      setMaskedEmail(response.email);
      setOtpSent(true);
      
      if (response.emailSent) {
        toast.success(`📧 ${response.message}`, { duration: 5000 });
      } else {
        if (response.otp) {
          toast.warning(`OTP: ${response.otp} (email could not be sent)`, { duration: 15000 });
        }
        
        if (response.emailError) {
          toast.error(`Email Error: ${response.emailError}`);
        }
      }
    } catch (error: any) {
      console.error('Error sending OTP:', error);
      toast.error(error.message || 'Failed to send OTP');
    }
  };

  const handleVerifyOTP = async () => {
    if (!currentVerifyingAppointment || !otpValue) {
      toast.error('Please enter the OTP');
      return;
    }

    try {
      await apiFetch(
        `/api/appointments/${currentVerifyingAppointment.id}/verify-otp`,
        {
          method: 'POST',
          body: JSON.stringify({ otp: otpValue })
        }
      );
      
      toast.success('Appointment verified and completed successfully!');
      setIsOtpDialogOpen(false);
      setCurrentVerifyingAppointment(null);
      setOtpValue('');
      setOtpSent(false);
      fetchAppointments();
    } catch (error: any) {
      console.error('Error verifying OTP:', error);
      toast.error(error.message || 'Invalid OTP. Please try again.');
    }
  };

  const handleRescheduleAppointment = (appointmentId: string) => {
    const appointment = appointments.find(apt => apt.id === appointmentId);
    if (appointment) {
      setRescheduleAppointment(appointment);
      setNewDate(appointment.date ? new Date(appointment.date) : undefined);
      setNewTime(appointment.time || '');
      setIsRescheduleDialogOpen(true);
    }
  };

  const handleSaveReschedule = async () => {
    if (!rescheduleAppointment || !newDate || !newTime) {
      toast.error('Please select both date and time');
      return;
    }

    try {
      await apiFetch(`/api/appointments/${rescheduleAppointment.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          preferredDate: format(newDate, 'yyyy-MM-dd'),
          preferredTime: newTime
        })
      });

      toast.success('Appointment rescheduled successfully');
      setIsRescheduleDialogOpen(false);
      setRescheduleAppointment(null);
      fetchAppointments();
    } catch (error: any) {
      toast.error(error.message || 'Failed to reschedule appointment');
    }
  };

  const handleMessagePatient = (appointment: any) => {
    setChatAppointmentId(appointment.id);
    setChatPatientName(appointment.patientName);
    setAppointmentChatOpen(true);
  };

  const appointmentStats = {
    total: appointments.filter(a => a.status === 'confirmed' || a.status === 'completed').length,
    today: appointments.filter(a => (a.status === 'confirmed' || a.status === 'completed') && a.date === format(new Date(), 'yyyy-MM-dd')).length,
    confirmed: appointments.filter(a => a.status === 'confirmed').length,
    pending: 0,
    cancelled: appointments.filter(a => a.status === 'cancelled').length
  };

  return (
    <div className="flex min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-50">
      <DoctorSidebar />
      
      <div className="flex-1 lg:ml-64 transition-all duration-300">
        <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
          {/* Notification Icon - Fixed Top Right */}
          <div className="flex justify-end mb-4">
            <NotificationDropdown />
          </div>
          
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6 sm:mb-8"
          >
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/doctor/dashboard')}
              className="mb-4 flex items-center gap-2 hover:gap-3 transition-all"
              style={{ color: '#30C4D8' }}
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Dashboard</span>
            </Button>
            
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold bg-gradient-to-r from-slate-900 to-slate-600 bg-clip-text text-transparent">
                  Appointments
                </h1>
                <p className="text-slate-600 mt-1 text-sm sm:text-base">Manage your appointment schedule and consultations</p>
              </div>
              
              <div className="flex gap-2">
                <Button 
                  onClick={fetchAppointments}
                  variant="outline"
                  size="sm"
                  className="self-start sm:self-auto"
                >
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Refresh
                </Button>
                <Button 
                  size="sm"
                  className="text-white self-start sm:self-auto"
                  style={{ backgroundColor: '#30C4D8' }}
                  onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#1FA8BD'}
                  onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#30C4D8'}
                >
                  <Plus className="h-4 w-4 mr-2" />
                  <span className="hidden sm:inline">New Appointment</span>
                  <span className="sm:hidden">New</span>
                </Button>
              </div>
            </div>
          </motion.div>

          {/* Stats Cards */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4 lg:gap-6 mb-6 sm:mb-8"
          >
            <motion.div whileHover={{ y: -4, scale: 1.02 }} transition={{ type: "spring", stiffness: 300 }}>
              <Card className="border-slate-200 shadow-sm hover:shadow-md transition-all duration-300 rounded-2xl overflow-hidden relative group">
                <div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                <CardContent className="p-4 sm:p-6">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <p className="text-xs sm:text-sm font-medium text-slate-600">Total</p>
                      <p className="text-2xl sm:text-3xl font-bold" style={{ color: '#30C4D8' }}>
                        {appointmentStats.total}
                      </p>
                    </div>
                    <div className="rounded-full p-2 sm:p-3" style={{ backgroundColor: '#E5F9FC' }}>
                      <CalendarIcon className="h-5 w-5 sm:h-6 sm:w-6" style={{ color: '#30C4D8' }} />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div whileHover={{ y: -4, scale: 1.02 }} transition={{ type: "spring", stiffness: 300 }}>
              <Card className="border-slate-200 shadow-sm hover:shadow-md transition-all duration-300 rounded-2xl overflow-hidden relative group">
                <div className="absolute inset-0 bg-gradient-to-br from-cyan-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                <CardContent className="p-4 sm:p-6">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <p className="text-xs sm:text-sm font-medium text-slate-600">Today</p>
                      <p className="text-2xl sm:text-3xl font-bold" style={{ color: '#30C4D8' }}>
                        {appointmentStats.today}
                      </p>
                    </div>
                    <div className="rounded-full p-2 sm:p-3" style={{ backgroundColor: '#E5F9FC' }}>
                      <Clock className="h-5 w-5 sm:h-6 sm:w-6" style={{ color: '#30C4D8' }} />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div whileHover={{ y: -4, scale: 1.02 }} transition={{ type: "spring", stiffness: 300 }}>
              <Card className="border-slate-200 shadow-sm hover:shadow-md transition-all duration-300 rounded-2xl overflow-hidden relative group">
                <div className="absolute inset-0 bg-gradient-to-br from-green-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                <CardContent className="p-4 sm:p-6">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <p className="text-xs sm:text-sm font-medium text-slate-600">Confirmed</p>
                      <p className="text-2xl sm:text-3xl font-bold text-green-500">
                        {appointmentStats.confirmed}
                      </p>
                    </div>
                    <div className="rounded-full p-2 sm:p-3 bg-green-50">
                      <CheckCircle className="h-5 w-5 sm:h-6 sm:w-6 text-green-500" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div whileHover={{ y: -4, scale: 1.02 }} transition={{ type: "spring", stiffness: 300 }}>
              <Card className="border-slate-200 shadow-sm hover:shadow-md transition-all duration-300 rounded-2xl overflow-hidden relative group">
                <div className="absolute inset-0 bg-gradient-to-br from-amber-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                <CardContent className="p-4 sm:p-6">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <p className="text-xs sm:text-sm font-medium text-slate-600">Pending</p>
                      <p className="text-2xl sm:text-3xl font-bold text-amber-500">
                        {appointmentStats.pending}
                      </p>
                    </div>
                    <div className="rounded-full p-2 sm:p-3 bg-amber-50">
                      <AlertCircle className="h-5 w-5 sm:h-6 sm:w-6 text-amber-500" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div whileHover={{ y: -4, scale: 1.02 }} transition={{ type: "spring", stiffness: 300 }}>
              <Card className="border-slate-200 shadow-sm hover:shadow-md transition-all duration-300 rounded-2xl overflow-hidden relative group">
                <div className="absolute inset-0 bg-gradient-to-br from-red-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                <CardContent className="p-4 sm:p-6">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <p className="text-xs sm:text-sm font-medium text-slate-600">Cancelled</p>
                      <p className="text-2xl sm:text-3xl font-bold text-red-500">
                        {appointmentStats.cancelled}
                      </p>
                    </div>
                    <div className="rounded-full p-2 sm:p-3 bg-red-50">
                      <XCircle className="h-5 w-5 sm:h-6 sm:w-6 text-red-500" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          </motion.div>

          {/* Tabs and Filters */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="mb-6"
          >
            <Card className="border-slate-200 shadow-sm rounded-2xl">
              <CardContent className="p-4 sm:p-6">
                {/* Tabs */}
                <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as 'upcoming' | 'cancelled' | 'completed')} className="mb-6">
                  <TabsList className="grid w-full grid-cols-3 h-11 bg-slate-100 p-1 rounded-xl">
                    <TabsTrigger 
                      value="upcoming"
                      className="rounded-lg data-[state=active]:shadow-sm transition-all"
                      style={{ 
                        backgroundColor: activeTab === 'upcoming' ? '#30C4D8' : 'transparent',
                        color: activeTab === 'upcoming' ? 'white' : '#64748B'
                      }}
                    >
                      <Clock className="h-4 w-4 mr-2" />
                      <span className="hidden sm:inline">Upcoming</span>
                    </TabsTrigger>
                    <TabsTrigger 
                      value="cancelled"
                      className="rounded-lg data-[state=active]:shadow-sm transition-all"
                      style={{ 
                        backgroundColor: activeTab === 'cancelled' ? '#30C4D8' : 'transparent',
                        color: activeTab === 'cancelled' ? 'white' : '#64748B'
                      }}
                    >
                      <XCircle className="h-4 w-4 mr-2" />
                      <span className="hidden sm:inline">Cancelled</span>
                    </TabsTrigger>
                    <TabsTrigger 
                      value="completed"
                      className="rounded-lg data-[state=active]:shadow-sm transition-all"
                      style={{ 
                        backgroundColor: activeTab === 'completed' ? '#30C4D8' : 'transparent',
                        color: activeTab === 'completed' ? 'white' : '#64748B'
                      }}
                    >
                      <CheckCircle className="h-4 w-4 mr-2" />
                      <span className="hidden sm:inline">Completed</span>
                    </TabsTrigger>
                  </TabsList>
                </Tabs>

                {/* Filters */}
                <div className="flex flex-col sm:flex-row gap-4">
                  <div className="flex-1">
                    <Label htmlFor="search" className="text-sm font-medium text-slate-700 mb-2 block">
                      Search Appointments
                    </Label>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <Input
                        id="search"
                        placeholder="Search by patient name or type..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-10 h-11 rounded-xl border-slate-200 focus:ring-2 focus:border-[#30C4D8]"
                        style={{ '--tw-ring-color': '#30C4D8' } as any}
                      />
                    </div>
                  </div>

                  <div className="sm:w-56">
                    <Label className="text-sm font-medium text-slate-700 mb-2 block">
                      Date Filter
                    </Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button 
                          variant="outline" 
                          className="w-full h-11 justify-start text-left font-normal rounded-xl border-slate-200"
                        >
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {dateFilter ? format(dateFilter, "MMM dd, yyyy") : "Pick a date"}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0 rounded-xl" align="end">
                        <Calendar
                          mode="single"
                          selected={dateFilter}
                          onSelect={setDateFilter}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Loading State */}
          {loading ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex items-center justify-center py-20"
            >
              <div className="text-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 mx-auto mb-4" style={{ borderBottomColor: '#30C4D8' }}></div>
                <p className="text-slate-600">Loading appointments...</p>
              </div>
            </motion.div>
          ) : (
            <Tabs value={activeTab}>
              {/* Upcoming Tab */}
              <TabsContent value="upcoming">
                {filteredAppointments.filter(a => a.status === 'confirmed').length === 0 ? (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                  >
                    <Card className="border-slate-200 shadow-sm rounded-2xl">
                      <CardContent className="p-12 text-center">
                        <div className="rounded-full p-6 inline-block mb-4" style={{ backgroundColor: '#E5F9FC' }}>
                          <CalendarIcon className="h-12 w-12" style={{ color: '#30C4D8' }} />
                        </div>
                        <h3 className="text-lg font-semibold mb-2 text-slate-900">No upcoming appointments</h3>
                        <p className="text-slate-600 max-w-md mx-auto">
                          {searchTerm || dateFilter
                            ? 'Try adjusting your filters to see more results.'
                            : 'Confirmed appointments will appear here. Check Patient Requests to accept new appointments.'}
                        </p>
                      </CardContent>
                    </Card>
                  </motion.div>
                ) : (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-4"
                  >
                    <AnimatePresence mode="popLayout">
                      {filteredAppointments.filter(a => a.status === 'confirmed').map((appointment, index) => (
                        <motion.div
                          key={appointment.id}
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -20 }}
                          transition={{ delay: index * 0.05 }}
                          layout
                        >
                          <Card className="border-slate-200 shadow-sm hover:shadow-lg transition-all duration-300 rounded-2xl overflow-hidden group">
                            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-slate-50/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
                            
                            <CardContent className="p-4 sm:p-6 relative">
                              {/* Header Section */}
                              <div className="flex flex-col sm:flex-row sm:items-start gap-4 mb-4">
                                {/* Patient Info */}
                                <div className="flex items-center gap-3 sm:gap-4 flex-1">
                                  <motion.div whileHover={{ scale: 1.05 }}>
                                    <Avatar className="h-12 w-12 sm:h-14 sm:w-14 ring-2 ring-offset-2 ring-slate-100">
                                      <AvatarImage src={appointment.avatar} />
                                      <AvatarFallback 
                                        className="text-white text-lg font-semibold"
                                        style={{ backgroundColor: '#30C4D8' }}
                                      >
                                        {appointment.patientName.charAt(0)}
                                      </AvatarFallback>
                                    </Avatar>
                                  </motion.div>
                                  
                                  <div className="flex-1 min-w-0">
                                    <h3 className="text-base sm:text-lg font-semibold text-slate-900 truncate">
                                      {appointment.patientName}
                                    </h3>
                                    <p className="text-xs sm:text-sm text-slate-600">
                                      {appointment.gender}, {appointment.age} years
                                    </p>
                                    <div className="flex flex-wrap gap-2 mt-2">
                                      <Badge 
                                        className="px-2.5 py-0.5 text-xs font-semibold rounded-full border-0"
                                        style={{ backgroundColor: '#D1FAE5', color: '#10B981' }}
                                      >
                                        Confirmed
                                      </Badge>
                                      <Badge variant="outline" className="px-2.5 py-0.5 text-xs rounded-full border-slate-200">
                                        {appointment.type}
                                      </Badge>
                                    </div>
                                  </div>
                                </div>

                                {/* Date/Time Info */}
                                <div className="flex flex-col gap-2 sm:text-right">
                                  <div className="flex items-center gap-2 sm:justify-end">
                                    <div className="rounded-lg p-1.5" style={{ backgroundColor: '#E5F9FC' }}>
                                      <CalendarIcon className="h-3.5 w-3.5" style={{ color: '#30C4D8' }} />
                                    </div>
                                    <span className="text-sm font-semibold text-slate-900">
                                      {format(new Date(appointment.date), 'MMM dd, yyyy')}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-2 sm:justify-end">
                                    <div className="rounded-lg p-1.5" style={{ backgroundColor: '#E5F9FC' }}>
                                      <Clock className="h-3.5 w-3.5" style={{ color: '#30C4D8' }} />
                                    </div>
                                    <span className="text-sm text-slate-600">
                                      {appointment.time} ({appointment.duration} min)
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-2 sm:justify-end">
                                    {appointment.consultationType === 'video' && (
                                      <div className="rounded-lg p-1.5" style={{ backgroundColor: '#E5F9FC' }}>
                                        <Video className="h-3.5 w-3.5" style={{ color: '#30C4D8' }} />
                                      </div>
                                    )}
                                    {appointment.consultationType === 'phone' && (
                                      <div className="rounded-lg p-1.5" style={{ backgroundColor: '#E5F9FC' }}>
                                        <Phone className="h-3.5 w-3.5" style={{ color: '#30C4D8' }} />
                                      </div>
                                    )}
                                    {appointment.consultationType === 'in-person' && (
                                      <div className="rounded-lg p-1.5" style={{ backgroundColor: '#E5F9FC' }}>
                                        <Stethoscope className="h-3.5 w-3.5" style={{ color: '#30C4D8' }} />
                                      </div>
                                    )}
                                    <span className="text-sm text-slate-600 capitalize">
                                      {appointment.consultationType}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <Separator className="my-4" />

                              {/* Contact & Details */}
                              <div className="grid sm:grid-cols-2 gap-4 mb-4">
                                <div className="space-y-2">
                                  <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">
                                    Contact Information
                                  </Label>
                                  <div className="space-y-1.5">
                                    <p className="text-sm text-slate-700 flex items-center gap-2">
                                      <Mail className="h-3.5 w-3.5 text-slate-400" />
                                      <span className="truncate">{appointment.patientEmail}</span>
                                    </p>
                                    <p className="text-sm text-slate-700 flex items-center gap-2">
                                      <Phone className="h-3.5 w-3.5 text-slate-400" />
                                      {appointment.patientPhone}
                                    </p>
                                  </div>
                                </div>

                                {appointment.symptoms && (
                                  <div className="p-3 bg-amber-50 border border-amber-100 rounded-xl">
                                    <Label className="text-xs font-semibold flex items-center gap-1.5 mb-1.5" style={{ color: '#F59E0B' }}>
                                      <AlertCircle className="h-3.5 w-3.5" />
                                      Symptoms/Concerns
                                    </Label>
                                    <p className="text-sm text-slate-700 line-clamp-2">{appointment.symptoms}</p>
                                  </div>
                                )}
                              </div>

                              {appointment.notes && (
                                <div className="mb-4 p-3 bg-blue-50 border border-blue-100 rounded-xl">
                                  <Label className="text-xs font-semibold flex items-center gap-1.5 mb-1.5 text-blue-700">
                                    <FileText className="h-3.5 w-3.5" />
                                    Notes
                                  </Label>
                                  <p className="text-sm text-slate-700">{appointment.notes}</p>
                                </div>
                              )}

                              {/* Action Buttons */}
                              <Separator className="my-4" />
                              <div className="flex flex-wrap items-center gap-2">
                                {/* Message Button - Always show */}
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleMessagePatient(appointment)}
                                  className="flex items-center gap-2 relative border-slate-200"
                                  style={{ color: '#30C4D8' }}
                                >
                                  <MessageSquare className="h-4 w-4" />
                                  <span className="hidden sm:inline">Message</span>
                                  {unreadCounts[appointment.id] > 0 && (
                                    <motion.span 
                                      initial={{ scale: 0 }}
                                      animate={{ scale: 1 }}
                                      className="absolute -top-2 -right-2 bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center font-bold shadow-lg"
                                    >
                                      {unreadCounts[appointment.id]}
                                    </motion.span>
                                  )}
                                </Button>
                                
                                {/* Video Consultation - Join Video Call */}
                                {appointment.consultationType === 'video' && (
                                  <Button
                                    size="sm"
                                    className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white shadow-md"
                                    onClick={() => navigate(`/video-consultation/${appointment.id}`)}
                                  >
                                    <Video className="h-4 w-4" />
                                    <span>Join Video Call</span>
                                  </Button>
                                )}
                                
                                {/* In-Person - Verify Completed */}
                                {appointment.consultationType === 'in-person' && (
                                  <Button
                                    size="sm"
                                    onClick={() => handleCompleteAppointment(appointment)}
                                    className="flex items-center gap-2 bg-green-500 hover:bg-green-600 text-white"
                                  >
                                    <Shield className="h-4 w-4" />
                                    <span className="hidden sm:inline">Verify</span> Completed
                                  </Button>
                                )}
                                
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleRescheduleAppointment(appointment.id)}
                                  className="flex items-center gap-2 border-slate-200"
                                >
                                  <Edit className="h-4 w-4" />
                                  <span className="hidden sm:inline">Reschedule</span>
                                </Button>
                                
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleCancelAppointment(appointment.id)}
                                  className="flex items-center gap-2 text-red-600 hover:text-red-700 hover:bg-red-50 ml-auto"
                                >
                                  <Trash2 className="h-4 w-4" />
                                  <span>Cancel</span>
                                </Button>
                              </div>
                            </CardContent>
                          </Card>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </motion.div>
                )}
              </TabsContent>

              {/* Cancelled Tab */}
              <TabsContent value="cancelled">
                {filteredAppointments.filter(a => a.status === 'cancelled').length === 0 ? (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                  >
                    <Card className="border-slate-200 shadow-sm rounded-2xl">
                      <CardContent className="p-12 text-center">
                        <div className="rounded-full p-6 inline-block mb-4 bg-red-50">
                          <XCircle className="h-12 w-12 text-red-500" />
                        </div>
                        <h3 className="text-lg font-semibold mb-2 text-slate-900">No cancelled appointments</h3>
                        <p className="text-slate-600">Cancelled appointments will appear here.</p>
                      </CardContent>
                    </Card>
                  </motion.div>
                ) : (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-4"
                  >
                    {filteredAppointments.filter(a => a.status === 'cancelled').map((appointment, index) => (
                      <motion.div
                        key={appointment.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.05 }}
                      >
                        <Card className="border-red-200 bg-red-50/30 shadow-sm rounded-2xl">
                          <CardContent className="p-4 sm:p-6">
                            <div className="flex items-start gap-4">
                              <Avatar className="h-12 w-12">
                                <AvatarImage src={appointment.avatar} />
                                <AvatarFallback className="bg-red-100 text-red-700 font-semibold">
                                  {appointment.patientName.charAt(0)}
                                </AvatarFallback>
                              </Avatar>
                              <div className="flex-1">
                                <div className="flex items-start justify-between mb-2">
                                  <div>
                                    <h3 className="text-lg font-semibold text-slate-900">{appointment.patientName}</h3>
                                    <p className="text-sm text-slate-700">{appointment.gender}, {appointment.age} years</p>
                                  </div>
                                  <Badge variant="destructive" className="rounded-full">Cancelled</Badge>
                                </div>
                                <div className="flex flex-wrap gap-3 text-sm text-slate-700 mt-3">
                                  <span className="flex items-center gap-1">
                                    <CalendarIcon className="h-4 w-4" />
                                    {format(new Date(appointment.date), 'MMM dd, yyyy')}
                                  </span>
                                  <span className="flex items-center gap-1">
                                    <Clock className="h-4 w-4" />
                                    {appointment.time}
                                  </span>
                                  <span className="flex items-center gap-1 capitalize">
                                    {appointment.consultationType === 'video' && <Video className="h-4 w-4" />}
                                    {appointment.consultationType === 'phone' && <Phone className="h-4 w-4" />}
                                    {appointment.consultationType === 'in-person' && <MapPin className="h-4 w-4" />}
                                    {appointment.consultationType}
                                  </span>
                                </div>
                                {appointment.symptoms && (
                                  <div className="mt-3 p-3 bg-white/60 border border-red-100 rounded-lg">
                                    <p className="text-sm text-slate-800"><strong>Symptoms:</strong> {appointment.symptoms}</p>
                                  </div>
                                )}
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      </motion.div>
                    ))}
                  </motion.div>
                )}
              </TabsContent>

              {/* Completed Tab */}
              <TabsContent value="completed">
                {filteredAppointments.filter(a => a.status === 'completed').length === 0 ? (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                  >
                    <Card className="border-slate-200 shadow-sm rounded-2xl">
                      <CardContent className="p-12 text-center">
                        <div className="rounded-full p-6 inline-block mb-4 bg-green-50">
                          <CheckCircle className="h-12 w-12 text-green-500" />
                        </div>
                        <h3 className="text-lg font-semibold mb-2 text-slate-900">No completed appointments</h3>
                        <p className="text-slate-600">Completed appointments will appear here.</p>
                      </CardContent>
                    </Card>
                  </motion.div>
                ) : (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-4"
                  >
                    {filteredAppointments.filter(a => a.status === 'completed').map((appointment, index) => (
                      <motion.div
                        key={appointment.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.05 }}
                      >
                        <Card className="border-green-100 shadow-sm rounded-2xl">
                          <CardContent className="p-4 sm:p-6">
                            <div className="flex items-start gap-4">
                              <Avatar className="h-12 w-12">
                                <AvatarImage src={appointment.avatar} />
                                <AvatarFallback className="bg-green-100 text-green-600">
                                  {appointment.patientName.charAt(0)}
                                </AvatarFallback>
                              </Avatar>
                              <div className="flex-1">
                                <div className="flex items-start justify-between mb-2">
                                  <div>
                                    <h3 className="text-lg font-semibold text-slate-900">{appointment.patientName}</h3>
                                    <p className="text-sm text-slate-600">{appointment.gender}, {appointment.age} years</p>
                                  </div>
                                  <Badge 
                                    className="rounded-full border-0"
                                    style={{ backgroundColor: '#D1FAE5', color: '#10B981' }}
                                  >
                                    <CheckCircle className="h-3 w-3 mr-1" />
                                    Completed
                                  </Badge>
                                </div>
                                <div className="flex flex-wrap gap-3 text-sm text-slate-600 mt-3">
                                  <span className="flex items-center gap-1">
                                    <CalendarIcon className="h-4 w-4" />
                                    {format(new Date(appointment.date), 'MMM dd, yyyy')}
                                  </span>
                                  <span className="flex items-center gap-1">
                                    <Clock className="h-4 w-4" />
                                    {appointment.time}
                                  </span>
                                  <span className="flex items-center gap-1 capitalize">
                                    {appointment.consultationType === 'video' && <Video className="h-4 w-4" />}
                                    {appointment.consultationType === 'phone' && <Phone className="h-4 w-4" />}
                                    {appointment.consultationType === 'in-person' && <MapPin className="h-4 w-4" />}
                                    {appointment.consultationType}
                                  </span>
                                </div>
                                {appointment.symptoms && (
                                  <div className="mt-3 p-3 bg-green-50 border border-green-100 rounded-lg">
                                    <p className="text-sm text-slate-700"><strong>Symptoms:</strong> {appointment.symptoms}</p>
                                  </div>
                                )}
                                {appointment.notes && (
                                  <div className="mt-3 p-3 bg-blue-50 border border-blue-100 rounded-lg">
                                    <p className="text-sm text-slate-700"><strong>Notes:</strong> {appointment.notes}</p>
                                  </div>
                                )}
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      </motion.div>
                    ))}
                  </motion.div>
                )}
              </TabsContent>
            </Tabs>
          )}
        </div>
      </div>

      {/* OTP Verification Dialog */}
      <Dialog open={isOtpDialogOpen} onOpenChange={setIsOtpDialogOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2" style={{ color: '#30C4D8' }}>
              <Shield className="h-5 w-5" />
              Verify Appointment Completion
            </DialogTitle>
            <DialogDescription className="text-slate-600">
              {!otpSent 
                ? 'An OTP will be sent to the patient\'s registered email address for verification.'
                : `OTP has been sent to ${maskedEmail}. Please ask the patient for the OTP.`
              }
            </DialogDescription>
          </DialogHeader>

          {currentVerifyingAppointment && (
            <div className="space-y-4 py-4">
              <div className="p-4 rounded-xl" style={{ backgroundColor: '#E5F9FC' }}>
                <div className="flex items-center gap-3">
                  <Avatar className="h-10 w-10">
                    <AvatarImage src={currentVerifyingAppointment.avatar} />
                    <AvatarFallback style={{ backgroundColor: '#30C4D8', color: 'white' }}>
                      {currentVerifyingAppointment.patientName.charAt(0)}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="font-semibold text-slate-900">{currentVerifyingAppointment.patientName}</p>
                    <p className="text-sm text-slate-600">
                      {format(new Date(currentVerifyingAppointment.date), 'MMM dd, yyyy')} at {currentVerifyingAppointment.time}
                    </p>
                  </div>
                </div>
              </div>

              {!otpSent ? (
                <Button 
                  onClick={handleSendOTP} 
                  className="w-full text-white"
                  style={{ backgroundColor: '#30C4D8' }}
                  onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#1FA8BD'}
                  onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#30C4D8'}
                >
                  <Mail className="h-4 w-4 mr-2" />
                  Send OTP via Email
                </Button>
              ) : (
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="otp" className="text-sm font-semibold text-slate-700 mb-2 block">
                      Enter OTP
                    </Label>
                    <Input
                      id="otp"
                      type="text"
                      placeholder="Enter 6-digit OTP"
                      value={otpValue}
                      onChange={(e) => setOtpValue(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      maxLength={6}
                      className="text-center text-lg tracking-widest rounded-xl h-12 border-slate-200"
                    />
                  </div>
                  
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      onClick={handleSendOTP}
                      className="flex-1 rounded-xl"
                    >
                      Resend OTP
                    </Button>
                    <Button
                      onClick={handleVerifyOTP}
                      disabled={otpValue.length !== 6}
                      className="flex-1 rounded-xl bg-green-500 hover:bg-green-600 text-white"
                    >
                      <CheckCircle className="h-4 w-4 mr-2" />
                      Verify & Complete
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setIsOtpDialogOpen(false);
                setOtpValue('');
                setOtpSent(false);
                setCurrentVerifyingAppointment(null);
              }}
              className="rounded-xl"
            >
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reschedule Dialog */}
      <Dialog open={isRescheduleDialogOpen} onOpenChange={setIsRescheduleDialogOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2" style={{ color: '#30C4D8' }}>
              <Edit className="h-5 w-5" />
              Reschedule Appointment
            </DialogTitle>
            <DialogDescription className="text-slate-600">
              Select a new date and time for this appointment
            </DialogDescription>
          </DialogHeader>

          {rescheduleAppointment && (
            <div className="space-y-4 py-4">
              <div className="p-4 rounded-xl" style={{ backgroundColor: '#E5F9FC' }}>
                <div className="flex items-center gap-3">
                  <Avatar className="h-10 w-10">
                    <AvatarImage src={rescheduleAppointment.avatar} />
                    <AvatarFallback style={{ backgroundColor: '#30C4D8', color: 'white' }}>
                      {rescheduleAppointment.patientName.charAt(0)}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="font-semibold text-slate-900">{rescheduleAppointment.patientName}</p>
                    <p className="text-sm text-slate-600">
                      Current: {format(new Date(rescheduleAppointment.date), 'MMM dd, yyyy')} at {rescheduleAppointment.time}
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <Label className="text-sm font-semibold text-slate-700 mb-2 block">New Date</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className="w-full justify-start text-left font-normal h-11 rounded-xl border-slate-200"
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {newDate ? format(newDate, 'PPP') : <span>Pick a date</span>}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0 rounded-xl" align="start">
                      <Calendar
                        mode="single"
                        selected={newDate}
                        onSelect={setNewDate}
                        disabled={(date) => date < startOfDay(new Date())}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>

                <div>
                  <Label htmlFor="newTime" className="text-sm font-semibold text-slate-700 mb-2 block">
                    New Time
                  </Label>
                  <Input
                    id="newTime"
                    type="time"
                    value={newTime}
                    onChange={(e) => setNewTime(e.target.value)}
                    className="w-full h-11 rounded-xl border-slate-200"
                  />
                </div>
              </div>
            </div>
          )}

          <DialogFooter className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setIsRescheduleDialogOpen(false);
                setRescheduleAppointment(null);
                setNewDate(undefined);
                setNewTime('');
              }}
              className="rounded-xl"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSaveReschedule}
              disabled={!newDate || !newTime}
              className="rounded-xl text-white"
              style={{ backgroundColor: '#30C4D8' }}
              onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#1FA8BD'}
              onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#30C4D8'}
            >
              <CheckCircle className="h-4 w-4 mr-2" />
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Appointment Chat Dialog */}
      {chatAppointmentId && (
        <AppointmentChat
          isOpen={appointmentChatOpen}
          onClose={() => {
            setAppointmentChatOpen(false);
            setChatAppointmentId(null);
            setChatPatientName('');
            fetchUnreadCounts();
          }}
          appointmentId={chatAppointmentId}
          patientName={chatPatientName}
        />
      )}
    </div>
  );
};

export default DoctorAppointments;
