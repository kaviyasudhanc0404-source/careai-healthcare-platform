import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { Separator } from '@/components/ui/separator';
import { apiFetch } from '@/lib/api';
import { toast } from 'sonner';
import PatientSidebar from '@/components/patient/PatientSidebar';
import NotificationDropdown from '@/components/NotificationDropdown';
import AppointmentChat from '@/components/AppointmentChat';
import { RatingDialog } from '@/components/RatingDialog';
import { format } from 'date-fns';
import {
  Calendar as CalendarIcon,
  Clock,
  Video,
  MapPin,
  Phone,
  MessageSquare,
  Star,
  Plus,
  CheckCircle,
  AlertCircle,
  XCircle,
  ArrowLeft,
  Search,
  RefreshCw,
  FileText
} from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { usePublicSettings } from '@/hooks/usePublicSettings';

interface Appointment {
  id: string;
  doctorId: string;
  doctor: {
    name: string;
    specialization: string;
    avatar: string;
    rating: number;
  };
  date: string;
  time: string;
  type: 'video' | 'in-person' | 'phone';
  status: 'upcoming' | 'completed' | 'cancelled';
  approvalStatus: 'pending' | 'confirmed' | 'declined';
  location?: string;
  notes?: string;
  declineReason?: string;
  fee: number;
  duration: number;
  hasRating?: boolean;
  rating?: any;
}

const PatientAppointments: React.FC = () => {
  const navigate = useNavigate();
  const ratingsEnabled = usePublicSettings()?.enableAppointmentRating ?? true;
  /** A completed appointment the patient has not rated yet (only while ratings are turned on) */
  const needsRating = (a: Appointment) => ratingsEnabled && a.status === 'completed' && !a.hasRating;
  const location = useLocation();
  const [activeTab, setActiveTab] = useState<'upcoming' | 'cancelled' | 'completed'>('upcoming');
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [chatOpen, setChatOpen] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [unreadCounts, setUnreadCounts] = useState<{ [key: string]: number }>({});
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFilter, setDateFilter] = useState<Date | undefined>(undefined);
  const [ratingDialogOpen, setRatingDialogOpen] = useState(false);
  const [ratingAppointment, setRatingAppointment] = useState<Appointment | null>(null);

  useEffect(() => {
    fetchAppointments();
    fetchUnreadCounts();
    // Poll for unread counts every 5 seconds
    const interval = setInterval(fetchUnreadCounts, 5000);
    return () => clearInterval(interval);
  }, []);

  // Helper function to check if appointment time has passed
  const isAppointmentExpired = (date: string, time: string): boolean => {
    const appointmentDateTime = new Date(`${date}T${time}:00`);
    const now = new Date();
    return now > appointmentDateTime;
  };

  const fetchAppointments = async () => {
    try {
      setLoading(true);
      const response = await apiFetch<{ appointments: any[] }>('/api/appointments/me');
      
      const formattedAppointments = response.appointments.map((appt: any) => {
        
        // A request the doctor never answered expires at its start time (the server records this too).
        // Confirmed visits stay upcoming until the doctor completes them.
        const requestExpired = appt.status === 'pending' && isAppointmentExpired(appt.preferredDate, appt.preferredTime);
        const appointmentStatus = requestExpired ? 'cancelled' : appt.status;
        
        return {
          id: appt._id,
          doctorId: appt.doctor?._id || appt.doctor?.id || '',
          doctor: {
            name: appt.doctor?.user?.name || appt.doctor?.name || 'Unknown Doctor',
            specialization: appt.doctor?.specialization || 'General',
            avatar: appt.doctor?.user?.avatar || appt.doctor?.avatar || '',
            rating: appt.doctor?.rating || 4.5
          },
          date: appt.preferredDate,
          time: appt.preferredTime,
          type: appt.consultationType,
          status: appointmentStatus === 'confirmed' ? 'upcoming' : 
                  appointmentStatus === 'pending' ? 'upcoming' : 
                  appointmentStatus === 'declined' ? 'cancelled' : 
                  appointmentStatus === 'cancelled' ? 'cancelled' : 
                  appointmentStatus,
          approvalStatus: (['pending', 'declined'].includes(appt.status) ? appt.status : 'confirmed') as Appointment['approvalStatus'],
          notes: appt.symptoms || appt.notes || '',
          declineReason: appt.declineReason || (requestExpired ? 'The doctor did not respond before the appointment time' : ''),
          fee: appt.doctor?.fee || 0,
          duration: 30,
          hasRating: appt.hasRating || false,
          rating: appt.rating || null
        };
      });
      
      setAppointments(formattedAppointments);
    } catch (error) {
      console.error('Error fetching patient appointments:', error);
      toast.error('Failed to load appointments');
      setAppointments([]);
    } finally {
      setLoading(false);
    }
  };

  const handleCancelAppointment = async (appointmentId: string) => {
    if (!confirm('Are you sure you want to cancel this appointment?')) return;
    
    try {
      await apiFetch(`/api/appointments/${appointmentId}/cancel`, { method: 'PUT' });
      toast.success('Appointment cancelled successfully');
      fetchAppointments();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to cancel appointment');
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

  // Handle opening chat from navigation state (e.g., from doctor profile)
  useEffect(() => {
    if (location.state?.openChatForAppointment && appointments.length > 0) {
      const appointment = appointments.find(apt => apt.id === location.state.openChatForAppointment);
      if (appointment) {
        setSelectedAppointment(appointment);
        setChatOpen(true);
        // Clear the state
        navigate(location.pathname, { replace: true, state: {} });
      }
    }
  }, [location.state, appointments]);

  const handleMessage = (appointment: Appointment) => {
    setSelectedAppointment(appointment);
    setChatOpen(true);
  };

  const handleRateAppointment = async (appointment: Appointment) => {
    try {
      const response = await apiFetch<{ canRate: boolean; reason?: string; rating?: any }>(
        `/api/ratings/can-rate/${appointment.id}`
      );
      
      if (response.canRate) {
        setRatingAppointment(appointment);
        setRatingDialogOpen(true);
      } else {
        if (response.reason === 'Already rated') {
          toast.info('You have already rated this appointment');
        } else {
          toast.error(response.reason || 'Cannot rate this appointment');
        }
      }
    } catch (error: any) {
      console.error('Error checking rating eligibility:', error);
      // If check fails, still allow rating attempt
      setRatingAppointment(appointment);
      setRatingDialogOpen(true);
    }
  };

  const handleRatingSuccess = () => {
    toast.success('Thank you for your feedback!');
    fetchAppointments(); // Refresh to update UI
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'upcoming': return AlertCircle;
      case 'completed': return CheckCircle;
      case 'cancelled': return XCircle;
      default: return AlertCircle;
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'video': return Video;
      case 'phone': return Phone;
      case 'in-person': return MapPin;
      default: return Video;
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      weekday: 'long', 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });
  };

  const isToday = (dateString: string) => {
    const today = new Date().toDateString();
    const appointmentDate = new Date(dateString).toDateString();
    return today === appointmentDate;
  };

  const filteredAppointments = appointments.filter(appointment => {
    const matchesSearch = appointment.doctor.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         appointment.doctor.specialization.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         appointment.type.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesDate = !dateFilter || appointment.date === format(dateFilter, 'yyyy-MM-dd');
    
    // Completed appointments that still need a rating stay in the 'upcoming' tab
    let matchesTab;
    if (activeTab === 'upcoming') {
      matchesTab = appointment.status === 'upcoming' || needsRating(appointment);
    } else if (activeTab === 'completed') {
      matchesTab = appointment.status === 'completed' && !needsRating(appointment);
    } else {
      matchesTab = appointment.status === 'cancelled';
    }
    
    return matchesSearch && matchesDate && matchesTab;
  });

  const upcomingCount = appointments.filter(a => a.status === 'upcoming' || needsRating(a)).length;
  const completedCount = appointments.filter(a => a.status === 'completed' && !needsRating(a)).length;
  const cancelledCount = appointments.filter(a => a.status === 'cancelled').length;
  const pendingRatingsCount = appointments.filter(needsRating).length;

  return (
    <div className="flex min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-50">
      <PatientSidebar />
      
      <div className="flex-1 ml-0 md:ml-64 transition-all duration-300">
        <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6 sm:mb-8"
          >
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/patient/dashboard')}
              className="mb-4 flex items-center gap-2 hover:gap-3 transition-all"
              style={{ color: '#30C4D8' }}
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </Button>
            
            <div className="flex items-center justify-between mb-4">
              <div className="flex-1"></div>
              <NotificationDropdown />
            </div>
            
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold bg-gradient-to-r from-slate-900 to-slate-600 bg-clip-text text-transparent">
                  My Appointments
                </h1>
                <p className="text-slate-600 mt-1 text-sm sm:text-base">Manage your healthcare consultations and appointments</p>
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
                  onClick={() => navigate('/patient/doctors')}
                >
                  <Plus className="h-4 w-4 mr-2" />
                  <span className="hidden sm:inline">Book New Appointment</span>
                  <span className="sm:hidden">Book</span>
                </Button>
              </div>
            </div>
          </motion.div>

          {/* Stats Cards */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="grid grid-cols-3 gap-3 sm:gap-4 lg:gap-6 mb-6 sm:mb-8"
          >
            <motion.div whileHover={{ y: -4, scale: 1.02 }} transition={{ type: "spring", stiffness: 300 }}>
              <Card className="border-slate-200 shadow-sm hover:shadow-md transition-all duration-300 rounded-2xl overflow-hidden relative group">
                <div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                <CardContent className="p-4 sm:p-6">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <p className="text-xs sm:text-sm font-medium text-slate-600">Upcoming</p>
                      <p className="text-2xl sm:text-3xl font-bold" style={{ color: '#30C4D8' }}>
                        {upcomingCount}
                      </p>
                      {pendingRatingsCount > 0 && (
                        <p className="text-xs text-yellow-600 font-semibold flex items-center gap-1">
                          <Star className="h-3 w-3 fill-yellow-500 text-yellow-500" />
                          {pendingRatingsCount} pending rating{pendingRatingsCount > 1 ? 's' : ''}
                        </p>
                      )}
                    </div>
                    <div className="rounded-full p-2 sm:p-3" style={{ backgroundColor: '#E5F9FC' }}>
                      <AlertCircle className="h-5 w-5 sm:h-6 sm:w-6" style={{ color: '#30C4D8' }} />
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
                      <p className="text-xs sm:text-sm font-medium text-slate-600">Completed</p>
                      <p className="text-2xl sm:text-3xl font-bold text-green-500">
                        {completedCount}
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
                <div className="absolute inset-0 bg-gradient-to-br from-red-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                <CardContent className="p-4 sm:p-6">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <p className="text-xs sm:text-sm font-medium text-slate-600">Cancelled</p>
                      <p className="text-2xl sm:text-3xl font-bold text-red-500">
                        {cancelledCount}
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
                      <AlertCircle className="h-4 w-4 mr-2" />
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
                        placeholder="Search by doctor name or type..."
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
              <TabsContent value={activeTab}>
                {filteredAppointments.length === 0 ? (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                  >
                    <Card className="border-slate-200 shadow-sm rounded-2xl">
                      <CardContent className="p-12 text-center">
                        <div className="rounded-full p-6 inline-block mb-4" style={{ backgroundColor: '#E5F9FC' }}>
                          <CalendarIcon className="h-12 w-12" style={{ color: '#30C4D8' }} />
                        </div>
                        <h3 className="text-lg font-semibold mb-2 text-slate-900">No {activeTab} appointments</h3>
                        <p className="text-slate-600 max-w-md mx-auto">
                          {searchTerm || dateFilter
                            ? 'Try adjusting your filters to see more results.'
                            : activeTab === 'upcoming'
                            ? "You don't have any upcoming appointments scheduled."
                            : `No ${activeTab} appointments to show.`}
                        </p>
                        {activeTab === 'upcoming' && !searchTerm && !dateFilter && (
                          <Button
                            className="mt-4"
                            style={{ backgroundColor: '#30C4D8' }}
                            onClick={() => navigate('/patient/doctors')}
                          >
                            Book Your First Appointment
                          </Button>
                        )}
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
                      {filteredAppointments.map((appointment, index) => (
                        <motion.div
                          key={appointment.id}
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -20 }}
                          transition={{ delay: index * 0.05 }}
                          layout
                        >
                          <Card className={`border-slate-200 shadow-sm hover:shadow-lg transition-all duration-300 rounded-2xl overflow-hidden group ${
                            isToday(appointment.date) ? 'ring-2 ring-primary/50' : ''
                          }`}>
                            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-slate-50/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
                            
                            <CardContent className="p-4 sm:p-6 relative">
                              {/* Header Section */}
                              <div className="flex flex-col sm:flex-row sm:items-start gap-4 mb-4">
                                <div className="flex items-start gap-3 md:gap-4 flex-1">
                                  <div className="relative flex-shrink-0">
                                    <img
                                      src={appointment.doctor.avatar}
                                      alt={appointment.doctor.name}
                                      className="w-12 h-12 md:w-14 md:h-14 rounded-xl object-cover ring-2 ring-slate-100"
                                    />
                                    <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-green-500 rounded-full border-2 border-white"></div>
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <h3 className="font-bold text-base md:text-lg mb-1 text-slate-900">
                                      {appointment.doctor.name}
                                    </h3>
                                    <p className="text-xs md:text-sm font-semibold mb-2" style={{ color: '#30C4D8' }}>
                                      {appointment.doctor.specialization}
                                    </p>
                                    <div className="flex items-center gap-1">
                                      <Star className="h-3.5 w-3.5 fill-yellow-400 text-yellow-400" />
                                      <span className="text-xs md:text-sm font-semibold text-slate-700">
                                        {appointment.doctor.rating}
                                      </span>
                                    </div>
                                  </div>
                                </div>

                                <div className="flex flex-row sm:flex-col items-start sm:items-end gap-2">
                                  <Badge 
                                    className={`rounded-lg text-xs font-semibold ${
                                      appointment.status === 'upcoming' ? 'bg-blue-500 text-white' :
                                      appointment.status === 'completed' ? 'bg-green-500 text-white' :
                                      'bg-red-500 text-white'
                                    }`}
                                  >
                                    {React.createElement(getStatusIcon(appointment.status), { className: "h-3 w-3 mr-1" })}
                                    {appointment.status.charAt(0).toUpperCase() + appointment.status.slice(1)}
                                  </Badge>
                                  {needsRating(appointment) && (
                                    <Badge className="rounded-lg text-xs font-semibold bg-yellow-500 text-white animate-pulse">
                                      <Star className="h-3 w-3 mr-1 fill-white" />
                                      Rate Needed
                                    </Badge>
                                  )}
                                  {appointment.approvalStatus === 'pending' && appointment.status === 'upcoming' && (
                                    <Badge className="rounded-lg text-xs font-semibold bg-yellow-500 text-white">
                                      <Clock className="h-3 w-3 mr-1" />
                                      Pending Approval
                                    </Badge>
                                  )}
                                  {appointment.approvalStatus === 'confirmed' && appointment.status === 'upcoming' && (
                                    <Badge className="rounded-lg text-xs font-semibold bg-green-500 text-white">
                                      <CheckCircle className="h-3 w-3 mr-1" />
                                      Approved
                                    </Badge>
                                  )}
                                  {isToday(appointment.date) && appointment.status === 'upcoming' && (
                                    <Badge className="rounded-lg text-xs font-semibold border-0" style={{ backgroundColor: '#E5F9FC', color: '#30C4D8' }}>
                                      Today
                                    </Badge>
                                  )}
                                </div>
                              </div>

                              <Separator className="mb-4" />

                              {/* Details Grid */}
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                                <div className="space-y-3">
                                  <div className="flex items-center gap-2 text-sm">
                                    <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: '#E5F9FC' }}>
                                      <CalendarIcon className="h-4 w-4" style={{ color: '#30C4D8' }} />
                                    </div>
                                    <div>
                                      <p className="text-xs text-slate-500">Date</p>
                                      <p className="font-semibold text-slate-900">{formatDate(appointment.date)}</p>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2 text-sm">
                                    <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: '#E5F9FC' }}>
                                      <Clock className="h-4 w-4" style={{ color: '#30C4D8' }} />
                                    </div>
                                    <div>
                                      <p className="text-xs text-slate-500">Time</p>
                                      <p className="font-semibold text-slate-900">{appointment.time} ({appointment.duration} min)</p>
                                    </div>
                                  </div>
                                </div>

                                <div className="space-y-3">
                                  <div className="flex items-center gap-2 text-sm">
                                    <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: '#E5F9FC' }}>
                                      {React.createElement(getTypeIcon(appointment.type), { className: "h-4 w-4", style: { color: '#30C4D8' } })}
                                    </div>
                                    <div>
                                      <p className="text-xs text-slate-500">Type</p>
                                      <p className="font-semibold text-slate-900 capitalize">{appointment.type}</p>
                                    </div>
                                  </div>
                                  {appointment.location && (
                                    <div className="flex items-start gap-2 text-sm">
                                      <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: '#E5F9FC' }}>
                                        <MapPin className="h-4 w-4" style={{ color: '#30C4D8' }} />
                                      </div>
                                      <div className="flex-1">
                                        <p className="text-xs text-slate-500">Location</p>
                                        <p className="font-medium text-slate-900 text-xs line-clamp-2">{appointment.location}</p>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>

                              {/* Notes */}
                              {appointment.notes && (
                                <div className="mb-4 p-4 bg-slate-50 rounded-xl border border-slate-100">
                                  <div className="flex items-start gap-2">
                                    <FileText className="h-4 w-4 mt-0.5" style={{ color: '#30C4D8' }} />
                                    <div className="flex-1">
                                      <p className="text-xs font-semibold text-slate-700 mb-1">Notes</p>
                                      <p className="text-sm text-slate-600">{appointment.notes}</p>
                                    </div>
                                  </div>
                                </div>
                              )}

                              {/* Decline Reason */}
                              {appointment.declineReason && appointment.status === 'cancelled' && (
                                <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-xl">
                                  <div className="flex items-start gap-2">
                                    <AlertCircle className="h-4 w-4 text-red-500 mt-0.5" />
                                    <div className="flex-1">
                                      <p className="text-xs font-semibold text-red-900 mb-1">Decline Reason</p>
                                      <p className="text-sm text-red-700">{appointment.declineReason}</p>
                                    </div>
                                  </div>
                                </div>
                              )}

                              {/* Rating Prompt - Show for completed appointments without rating */}
                              {needsRating(appointment) && (
                                <motion.div
                                  initial={{ opacity: 0, y: -10 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  className="mb-4 p-4 bg-gradient-to-r from-yellow-50 to-orange-50 border-2 border-yellow-300 rounded-xl shadow-sm"
                                >
                                  <div className="flex items-start gap-3">
                                    <div className="flex-shrink-0 w-10 h-10 rounded-full bg-yellow-400 flex items-center justify-center">
                                      <Star className="h-5 w-5 text-white fill-white" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <p className="text-sm font-bold text-yellow-900 mb-1">
                                        Rate Your Experience
                                      </p>
                                      <p className="text-xs text-yellow-800 mb-3">
                                        Help others by sharing your feedback about Dr. {appointment.doctor.name}
                                      </p>
                                      <Button
                                        size="sm"
                                        className="bg-yellow-500 hover:bg-yellow-600 text-white font-semibold shadow-md hover:shadow-lg transition-all"
                                        onClick={() => handleRateAppointment(appointment)}
                                      >
                                        <Star className="h-3.5 w-3.5 mr-1.5 fill-white" />
                                        Rate Now
                                      </Button>
                                    </div>
                                  </div>
                                </motion.div>
                              )}

                              {/* Already Rated Indicator */}
                              {appointment.status === 'completed' && appointment.hasRating && (
                                <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-xl">
                                  <div className="flex items-center gap-2">
                                    <CheckCircle className="h-4 w-4 text-green-600" />
                                    <p className="text-xs font-medium text-green-800">
                                      You rated this appointment {appointment.rating?.rating}/5 ⭐
                                    </p>
                                  </div>
                                </div>
                              )}

                              <Separator className="mb-4" />

                              {/* Footer */}
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="text-sm">
                                  <span className="font-bold text-slate-900 text-lg">${appointment.fee}</span>
                                  <span className="text-slate-600 ml-1">consultation fee</span>
                                </div>

                                <div className="flex flex-wrap gap-2">
                                  {appointment.status === 'upcoming' && (
                                    <>
                                      <Button 
                                        variant="outline" 
                                        size="sm" 
                                        className="flex-1 sm:flex-none rounded-xl border-2 relative"
                                        onClick={() => handleMessage(appointment)}
                                        disabled={appointment.approvalStatus === 'pending'}
                                        title={appointment.approvalStatus === 'pending' ? 'Message will be available after doctor approves' : 'Send message'}
                                      >
                                        <MessageSquare className="h-4 w-4 mr-1.5" />
                                        Message
                                        {appointment.approvalStatus === 'confirmed' && unreadCounts[appointment.id] > 0 && (
                                          <span className="absolute -top-1.5 -right-1.5 bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center font-bold shadow-md">
                                            {unreadCounts[appointment.id]}
                                          </span>
                                        )}
                                      </Button>
                                      {/* Video Call Button - Only for confirmed video appointments */}
                                      {appointment.type === 'video' && appointment.approvalStatus === 'confirmed' && (
                                        <Button 
                                          size="sm" 
                                          className="flex-1 sm:flex-none rounded-xl shadow-md hover:shadow-lg transition-all bg-green-600 hover:bg-green-700 text-white font-semibold"
                                          onClick={() => navigate(`/video-consultation/${appointment.id}`)}
                                        >
                                          <Video className="h-4 w-4 mr-1.5" />
                                          Join Video Call
                                        </Button>
                                      )}
                                      <Button 
                                        variant="destructive" 
                                        size="sm" 
                                        className="rounded-xl shadow-sm hover:shadow-md"
                                        onClick={() => handleCancelAppointment(appointment.id)}
                                      >
                                        Cancel
                                      </Button>
                                    </>
                                  )}

                                  {appointment.status === 'completed' && (
                                    <>
                                      {!appointment.hasRating ? (
                                        <Button 
                                          size="sm" 
                                          className="flex-1 sm:flex-none rounded-xl shadow-md hover:shadow-lg transition-all bg-yellow-500 hover:bg-yellow-600 text-white font-semibold"
                                          onClick={() => handleRateAppointment(appointment)}
                                        >
                                          <Star className="h-4 w-4 mr-1.5 fill-white" />
                                          Rate Doctor
                                        </Button>
                                      ) : (
                                        <Button 
                                          variant="outline" 
                                          size="sm" 
                                          className="flex-1 sm:flex-none rounded-xl border-2 border-green-300 text-green-700 hover:bg-green-50"
                                          onClick={() => handleRateAppointment(appointment)}
                                        >
                                          <CheckCircle className="h-4 w-4 mr-1.5" />
                                          View Rating
                                        </Button>
                                      )}
                                      <Button 
                                        variant="outline" 
                                        size="sm" 
                                        className="flex-1 sm:flex-none rounded-xl border-2"
                                        onClick={() => navigate('/patient/doctors')}
                                      >
                                        Book Follow-up
                                      </Button>
                                    </>
                                  )}

                                  {appointment.status === 'cancelled' && (
                                    <Button 
                                      variant="outline" 
                                      size="sm"
                                      onClick={() => navigate('/patient/doctors')}
                                      className="rounded-xl border-2"
                                    >
                                      Reschedule
                                    </Button>
                                  )}
                                </div>
                              </div>
                            </CardContent>
                          </Card>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </motion.div>
                )}
              </TabsContent>
            </Tabs>
          )}
        </div>
      </div>

      {/* Chat Dialog */}
      {selectedAppointment && (
        <AppointmentChat
          isOpen={chatOpen}
          onClose={() => {
            setChatOpen(false);
            setSelectedAppointment(null);
            fetchUnreadCounts();
          }}
          appointmentId={selectedAppointment.id}
          doctorName={selectedAppointment.doctor.name}
        />
      )}

      {/* Rating Dialog */}
      {ratingAppointment && (
        <RatingDialog
          open={ratingDialogOpen}
          onOpenChange={setRatingDialogOpen}
          appointmentId={ratingAppointment.id}
          doctorId={ratingAppointment.doctorId}
          doctorName={ratingAppointment.doctor.name}
          onSuccess={handleRatingSuccess}
        />
      )}
    </div>
  );
};

export default PatientAppointments;