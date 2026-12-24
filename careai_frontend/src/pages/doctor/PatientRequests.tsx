import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { motion, AnimatePresence } from 'framer-motion';
import AppointmentChat from '@/components/AppointmentChat';
import {
  Users,
  ArrowLeft,
  Search,
  Filter,
  Clock,
  CheckCircle,
  Eye,
  MessageSquare,
  Calendar,
  Phone,
  Video,
  XCircle,
  UserCheck,
  Mail,
  Stethoscope,
  AlertCircle,
  ChevronRight,
  RefreshCw,
  FileText
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import DoctorSidebar from '@/components/doctor/DoctorSidebar';
import NotificationDropdown from '@/components/NotificationDropdown';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api';

interface PatientRequest {
  _id: string;
  patient: {
    name: string;
    email: string;
    avatar?: string;
  };
  patientName: string;
  patientEmail: string;
  patientPhone?: string;
  patientAge?: number;
  preferredDate: string;
  preferredTime: string;
  consultationType: 'video' | 'in-person' | 'phone';
  symptoms?: string;
  notes?: string;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'declined';
  declineReason?: string;
  referredTo?: string;
  chatMessages?: Array<{
    sender: 'doctor' | 'patient';
    message: string;
    timestamp: Date;
  }>;
  createdAt: string;
}

const PatientRequests: React.FC = () => {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [activeTab, setActiveTab] = useState('pending');
  const [loading, setLoading] = useState(true);
  const [patientRequests, setPatientRequests] = useState<PatientRequest[]>([]);
  const [selectedRequest, setSelectedRequest] = useState<PatientRequest | null>(null);
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false);
  const [isDeclineDialogOpen, setIsDeclineDialogOpen] = useState(false);
  const [declineReason, setDeclineReason] = useState('');
  const [appointmentChatOpen, setAppointmentChatOpen] = useState(false);
  const [chatAppointmentId, setChatAppointmentId] = useState<string | null>(null);
  const [chatPatientName, setChatPatientName] = useState<string>('');
  const [unreadCounts, setUnreadCounts] = useState<{ [key: string]: number }>({});

  useEffect(() => {
    fetchRequests();
    fetchUnreadCounts();
    // Poll for unread counts every 5 seconds
    const interval = setInterval(fetchUnreadCounts, 5000);
    return () => clearInterval(interval);
  }, []);

  const fetchRequests = async () => {
    try {
      setLoading(true);
      const response = await apiFetch<{ requests: PatientRequest[] }>('/api/appointments/doctor/requests');
      setPatientRequests(response.requests || []);
    } catch (error) {
      toast.error('Failed to fetch patient requests');
      setPatientRequests([]);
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

  const handleVerifyCompleted = async (requestId: string) => {
    try {
      await apiFetch(`/api/appointments/${requestId}/complete`, { method: 'PUT' });
      toast.success('Appointment marked as completed');
      fetchRequests();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to mark appointment as completed');
    }
  };

  // Calculate stats
  const requestStats = {
    total: patientRequests.length,
    pending: patientRequests.filter(r => r.status === 'pending').length,
    accepted: patientRequests.filter(r => r.status === 'confirmed').length,
    completed: patientRequests.filter(r => r.status === 'completed').length,
    declined: patientRequests.filter(r => r.status === 'declined').length,
  };

  // Filter requests based on active tab
  const getTabRequests = () => {
    if (activeTab === 'pending') {
      return patientRequests.filter(r => r.status === 'pending');
    } else if (activeTab === 'declined') {
      return patientRequests.filter(r => r.status === 'declined');
    }
    return patientRequests;
  };

  // Filter requests
  const filteredRequests = getTabRequests().filter(request => {
    const matchesSearch = request.patientName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         request.symptoms?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || 
                         (statusFilter === 'accepted' && request.status === 'confirmed') ||
                         request.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending': 
        return { 
          variant: 'secondary' as const, 
          text: 'Pending',
          color: '#F59E0B',
          bgColor: '#FEF3C7'
        };
      case 'confirmed': 
        return { 
          variant: 'default' as const, 
          text: 'Confirmed',
          color: '#30C4D8',
          bgColor: '#E5F9FC'
        };
      case 'completed': 
        return { 
          variant: 'outline' as const, 
          text: 'Completed',
          color: '#10B981',
          bgColor: '#D1FAE5'
        };
      case 'declined': 
        return { 
          variant: 'destructive' as const, 
          text: 'Declined',
          color: '#EF4444',
          bgColor: '#FEE2E2'
        };
      default: 
        return { 
          variant: 'secondary' as const, 
          text: status,
          color: '#6B7280',
          bgColor: '#F3F4F6'
        };
    }
  };

  const getConsultationIcon = (type: string) => {
    switch (type) {
      case 'video': return <Video className="h-4 w-4" />;
      case 'phone': return <Phone className="h-4 w-4" />;
      default: return <Stethoscope className="h-4 w-4" />;
    }
  };

  const handleAccept = async (requestId: string) => {
    try {
      await apiFetch(`/api/appointments/${requestId}/accept`, { method: 'PUT' });
      toast.success('Appointment confirmed successfully');
      fetchRequests();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to accept appointment');
    }
  };

  const handleDecline = async () => {
    if (!selectedRequest || !declineReason) return;
    try {
      await apiFetch(`/api/appointments/${selectedRequest._id}/decline`, {
        method: 'PUT',
        body: JSON.stringify({ reason: declineReason })
      });
      toast.success('Appointment declined');
      setIsDeclineDialogOpen(false);
      setDeclineReason('');
      fetchRequests();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to decline appointment');
    }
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
                  Patient Requests
                </h1>
                <p className="text-slate-600 mt-1 text-sm sm:text-base">Manage appointment requests</p>
              </div>
              
              <Button 
                onClick={fetchRequests}
                variant="outline"
                size="sm"
                className="self-start sm:self-auto"
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                Refresh
              </Button>
            </div>
          </motion.div>

          {/* Stats Cards */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4 lg:gap-6 mb-6 sm:mb-8"
          >
            <motion.div
              whileHover={{ y: -4, scale: 1.02 }}
              transition={{ type: "spring", stiffness: 300 }}
            >
              <Card className="border-slate-200 shadow-sm hover:shadow-md transition-all duration-300 rounded-2xl overflow-hidden relative group">
                <div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                <CardContent className="p-4 sm:p-6">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <p className="text-xs sm:text-sm font-medium text-slate-600">Total Requests</p>
                      <p className="text-2xl sm:text-3xl font-bold" style={{ color: '#30C4D8' }}>
                        {requestStats.total}
                      </p>
                    </div>
                    <div className="rounded-full p-2 sm:p-3" style={{ backgroundColor: '#E5F9FC' }}>
                      <Users className="h-5 w-5 sm:h-6 sm:w-6" style={{ color: '#30C4D8' }} />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div
              whileHover={{ y: -4, scale: 1.02 }}
              transition={{ type: "spring", stiffness: 300 }}
            >
              <Card className="border-slate-200 shadow-sm hover:shadow-md transition-all duration-300 rounded-2xl overflow-hidden relative group">
                <div className="absolute inset-0 bg-gradient-to-br from-amber-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                <CardContent className="p-4 sm:p-6">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <p className="text-xs sm:text-sm font-medium text-slate-600">Pending</p>
                      <p className="text-2xl sm:text-3xl font-bold text-amber-500">
                        {requestStats.pending}
                      </p>
                    </div>
                    <div className="rounded-full p-2 sm:p-3 bg-amber-50">
                      <Clock className="h-5 w-5 sm:h-6 sm:w-6 text-amber-500" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div
              whileHover={{ y: -4, scale: 1.02 }}
              transition={{ type: "spring", stiffness: 300 }}
            >
              <Card className="border-slate-200 shadow-sm hover:shadow-md transition-all duration-300 rounded-2xl overflow-hidden relative group">
                <div className="absolute inset-0 bg-gradient-to-br from-cyan-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                <CardContent className="p-4 sm:p-6">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <p className="text-xs sm:text-sm font-medium text-slate-600">Accepted</p>
                      <p className="text-2xl sm:text-3xl font-bold" style={{ color: '#30C4D8' }}>
                        {requestStats.accepted}
                      </p>
                    </div>
                    <div className="rounded-full p-2 sm:p-3" style={{ backgroundColor: '#E5F9FC' }}>
                      <CheckCircle className="h-5 w-5 sm:h-6 sm:w-6" style={{ color: '#30C4D8' }} />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div
              whileHover={{ y: -4, scale: 1.02 }}
              transition={{ type: "spring", stiffness: 300 }}
            >
              <Card className="border-slate-200 shadow-sm hover:shadow-md transition-all duration-300 rounded-2xl overflow-hidden relative group">
                <div className="absolute inset-0 bg-gradient-to-br from-green-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                <CardContent className="p-4 sm:p-6">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <p className="text-xs sm:text-sm font-medium text-slate-600">Completed</p>
                      <p className="text-2xl sm:text-3xl font-bold text-green-500">
                        {requestStats.completed}
                      </p>
                    </div>
                    <div className="rounded-full p-2 sm:p-3 bg-green-50">
                      <UserCheck className="h-5 w-5 sm:h-6 sm:w-6 text-green-500" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div
              whileHover={{ y: -4, scale: 1.02 }}
              transition={{ type: "spring", stiffness: 300 }}
            >
              <Card className="border-slate-200 shadow-sm hover:shadow-md transition-all duration-300 rounded-2xl overflow-hidden relative group">
                <div className="absolute inset-0 bg-gradient-to-br from-red-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                <CardContent className="p-4 sm:p-6">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <p className="text-xs sm:text-sm font-medium text-slate-600">Declined</p>
                      <p className="text-2xl sm:text-3xl font-bold text-red-500">
                        {requestStats.declined}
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

          {/* Tabs and Filters Section */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="mb-6"
          >
            <Card className="border-slate-200 shadow-sm rounded-2xl">
              <CardContent className="p-4 sm:p-6">
                {/* Tabs */}
                <Tabs value={activeTab} onValueChange={setActiveTab} className="mb-6">
                  <TabsList className="grid w-full max-w-md grid-cols-2 h-11 bg-slate-100 p-1 rounded-xl">
                    <TabsTrigger 
                      value="pending" 
                      className="flex items-center justify-center gap-2 rounded-lg data-[state=active]:shadow-sm transition-all"
                      style={{ 
                        backgroundColor: activeTab === 'pending' ? '#30C4D8' : 'transparent',
                        color: activeTab === 'pending' ? 'white' : '#64748B'
                      }}
                    >
                      <Clock className="h-4 w-4" />
                      <span className="hidden sm:inline">Pending</span> ({requestStats.pending})
                    </TabsTrigger>
                    <TabsTrigger 
                      value="declined" 
                      className="flex items-center justify-center gap-2 rounded-lg data-[state=active]:shadow-sm transition-all"
                      style={{ 
                        backgroundColor: activeTab === 'declined' ? '#30C4D8' : 'transparent',
                        color: activeTab === 'declined' ? 'white' : '#64748B'
                      }}
                    >
                      <XCircle className="h-4 w-4" />
                      <span className="hidden sm:inline">Declined</span> ({requestStats.declined})
                    </TabsTrigger>
                  </TabsList>
                </Tabs>

                {/* Filters */}
                <div className="flex flex-col sm:flex-row gap-4">
                  <div className="flex-1">
                    <Label htmlFor="search" className="text-sm font-medium text-slate-700 mb-2 block">
                      Search Patients
                    </Label>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <Input
                        id="search"
                        placeholder="Search by name or symptoms..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-10 h-11 rounded-xl border-slate-200 focus:ring-2 focus:border-[#30C4D8]"
                        style={{ '--tw-ring-color': '#30C4D8' } as any}
                      />
                    </div>
                  </div>
                  
                  <div className="sm:w-56">
                    <Label className="text-sm font-medium text-slate-700 mb-2 block">
                      Status Filter
                    </Label>
                    <Select value={statusFilter} onValueChange={setStatusFilter}>
                      <SelectTrigger className="h-11 rounded-xl border-slate-200">
                        <Filter className="h-4 w-4 mr-2" />
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Status</SelectItem>
                        <SelectItem value="pending">Pending</SelectItem>
                        <SelectItem value="confirmed">Confirmed</SelectItem>
                        <SelectItem value="completed">Completed</SelectItem>
                        <SelectItem value="declined">Declined</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Patient Requests List */}
          {loading ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex items-center justify-center py-20"
            >
              <div className="text-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 mx-auto mb-4" style={{ borderBottomColor: '#30C4D8' }}></div>
                <p className="text-slate-600">Loading requests...</p>
              </div>
            </motion.div>
          ) : filteredRequests.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <Card className="border-slate-200 shadow-sm rounded-2xl">
                <CardContent className="p-12 text-center">
                  <div className="rounded-full p-6 inline-block mb-4" style={{ backgroundColor: '#E5F9FC' }}>
                    <Users className="h-12 w-12" style={{ color: '#30C4D8' }} />
                  </div>
                  <h3 className="text-lg font-semibold mb-2 text-slate-900">No patient requests found</h3>
                  <p className="text-slate-600 max-w-md mx-auto">
                    {activeTab === 'pending' 
                      ? 'New appointment requests will appear here' 
                      : 'No declined requests at the moment'}
                  </p>
                </CardContent>
              </Card>
            </motion.div>
          ) : (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="space-y-4"
            >
              <AnimatePresence mode="popLayout">
                {filteredRequests.map((request, index) => {
                  const statusBadge = getStatusBadge(request.status);
                  return (
                    <motion.div
                      key={request._id}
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
                            {/* Avatar and Basic Info */}
                            <div className="flex items-center gap-3 sm:gap-4 flex-1">
                              <motion.div
                                whileHover={{ scale: 1.05 }}
                                transition={{ type: "spring", stiffness: 400 }}
                              >
                                <Avatar className="h-12 w-12 sm:h-14 sm:w-14 ring-2 ring-offset-2 ring-slate-100">
                                  <AvatarImage src={request.patient?.avatar} />
                                  <AvatarFallback 
                                    className="text-white text-lg font-semibold"
                                    style={{ backgroundColor: '#30C4D8' }}
                                  >
                                    {request.patientName?.charAt(0) || 'P'}
                                  </AvatarFallback>
                                </Avatar>
                              </motion.div>
                              
                              <div className="flex-1 min-w-0">
                                <h3 className="text-base sm:text-lg font-semibold text-slate-900 truncate">
                                  {request.patientName}
                                </h3>
                                <div className="flex flex-wrap items-center gap-2 mt-1">
                                  <p className="text-xs sm:text-sm text-slate-600 flex items-center gap-1">
                                    <Mail className="h-3 w-3" />
                                    <span className="truncate max-w-[150px]">{request.patientEmail}</span>
                                  </p>
                                  {request.patientAge && (
                                    <span className="text-xs text-slate-500">• {request.patientAge} years</span>
                                  )}
                                </div>
                                <p className="text-xs text-slate-500 mt-1">
                                  Requested on {new Date(request.createdAt).toLocaleDateString('en-US', { 
                                    month: 'short', 
                                    day: 'numeric', 
                                    year: 'numeric' 
                                  })}
                                </p>
                              </div>
                            </div>

                            {/* Status Badges */}
                            <div className="flex flex-wrap gap-2 sm:flex-col sm:items-end">
                              <Badge 
                                className="px-3 py-1 text-xs font-semibold rounded-full border-0"
                                style={{ 
                                  backgroundColor: statusBadge.bgColor,
                                  color: statusBadge.color
                                }}
                              >
                                {statusBadge.text}
                              </Badge>
                              <Badge 
                                variant="outline" 
                                className="px-3 py-1 text-xs font-medium rounded-full flex items-center gap-1.5 border-slate-200"
                              >
                                {getConsultationIcon(request.consultationType)}
                                <span className="capitalize">{request.consultationType}</span>
                              </Badge>
                            </div>
                          </div>

                          <Separator className="my-4" />

                          {/* Details Grid */}
                          <div className="grid sm:grid-cols-2 gap-4 mb-4">
                            {/* Appointment Details */}
                            <div className="space-y-3">
                              <div className="flex items-start gap-3 p-3 bg-slate-50 rounded-xl">
                                <div className="rounded-lg p-2" style={{ backgroundColor: '#E5F9FC' }}>
                                  <Calendar className="h-4 w-4" style={{ color: '#30C4D8' }} />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <Label className="text-xs font-medium text-slate-600">Preferred Date & Time</Label>
                                  <p className="text-sm font-semibold text-slate-900 mt-0.5">
                                    {new Date(request.preferredDate).toLocaleDateString('en-US', {
                                      weekday: 'short',
                                      month: 'short',
                                      day: 'numeric'
                                    })}
                                  </p>
                                  <p className="text-sm text-slate-600">{request.preferredTime}</p>
                                </div>
                              </div>

                              {request.patientPhone && (
                                <div className="flex items-start gap-3 p-3 bg-slate-50 rounded-xl">
                                  <div className="rounded-lg p-2" style={{ backgroundColor: '#E5F9FC' }}>
                                    <Phone className="h-4 w-4" style={{ color: '#30C4D8' }} />
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <Label className="text-xs font-medium text-slate-600">Phone Number</Label>
                                    <p className="text-sm font-semibold text-slate-900 mt-0.5">{request.patientPhone}</p>
                                  </div>
                                </div>
                              )}
                            </div>

                            {/* Symptoms/Notes */}
                            <div className="space-y-3">
                              {request.symptoms && (
                                <div className="p-3 bg-amber-50 border border-amber-100 rounded-xl">
                                  <Label className="text-xs font-medium flex items-center gap-1.5 mb-1.5" style={{ color: '#F59E0B' }}>
                                    <AlertCircle className="h-3.5 w-3.5" />
                                    Symptoms
                                  </Label>
                                  <p className="text-sm text-slate-700 line-clamp-3">{request.symptoms}</p>
                                </div>
                              )}

                              {request.notes && (
                                <div className="p-3 bg-blue-50 border border-blue-100 rounded-xl">
                                  <Label className="text-xs font-medium flex items-center gap-1.5 mb-1.5 text-blue-700">
                                    <FileText className="h-3.5 w-3.5" />
                                    Additional Notes
                                  </Label>
                                  <p className="text-sm text-slate-700 line-clamp-2">{request.notes}</p>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Decline Reason if present */}
                          {request.declineReason && (
                            <div className="mb-4 p-4 bg-red-50 border border-red-100 rounded-xl">
                              <Label className="text-xs font-semibold text-red-700 flex items-center gap-1.5 mb-2">
                                <XCircle className="h-4 w-4" />
                                Decline Reason
                              </Label>
                              <p className="text-sm text-red-900">{request.declineReason}</p>
                            </div>
                          )}

                          {/* Action Buttons */}
                          <Separator className="my-4" />
                          
                          {request.status === 'pending' && (
                            <div className="flex flex-wrap items-center gap-2">
                              <Button
                                size="sm"
                                onClick={() => handleAccept(request._id)}
                                className="flex items-center gap-2 text-white font-medium"
                                style={{ backgroundColor: '#30C4D8' }}
                                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#1FA8BD'}
                                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#30C4D8'}
                              >
                                <CheckCircle className="h-4 w-4" />
                                <span>Accept Request</span>
                              </Button>
                              
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setSelectedRequest(request);
                                  setIsDeclineDialogOpen(true);
                                }}
                                className="flex items-center gap-2 border-red-200 text-red-600 hover:bg-red-50"
                              >
                                <XCircle className="h-4 w-4" />
                                <span>Decline</span>
                              </Button>
                              
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  setSelectedRequest(request);
                                  setIsViewDialogOpen(true);
                                }}
                                className="flex items-center gap-2 ml-auto"
                              >
                                <Eye className="h-4 w-4" />
                                <span className="hidden sm:inline">View Details</span>
                                <ChevronRight className="h-4 w-4" />
                              </Button>
                            </div>
                          )}
                          
                          {request.status === 'confirmed' && (
                            <div className="flex flex-wrap items-center gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setChatAppointmentId(request._id);
                                  setChatPatientName(request.patientName);
                                  setAppointmentChatOpen(true);
                                }}
                                className="flex items-center gap-2 relative border-slate-200 hover:border-[#30C4D8]"
                                style={{ color: '#30C4D8' }}
                              >
                                <MessageSquare className="h-4 w-4" />
                                <span>Message Patient</span>
                                {unreadCounts[request._id] > 0 && (
                                  <motion.span 
                                    initial={{ scale: 0 }}
                                    animate={{ scale: 1 }}
                                    className="absolute -top-2 -right-2 bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center font-bold shadow-lg"
                                  >
                                    {unreadCounts[request._id]}
                                  </motion.span>
                                )}
                              </Button>
                              
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleVerifyCompleted(request._id)}
                                className="flex items-center gap-2 border-green-200 text-green-600 hover:bg-green-50"
                              >
                                <UserCheck className="h-4 w-4" />
                                <span>Mark Complete</span>
                              </Button>
                              
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  setSelectedRequest(request);
                                  setIsViewDialogOpen(true);
                                }}
                                className="flex items-center gap-2 ml-auto"
                              >
                                <Eye className="h-4 w-4" />
                                <span className="hidden sm:inline">View Details</span>
                                <ChevronRight className="h-4 w-4" />
                              </Button>
                            </div>
                          )}

                          {(request.status === 'completed' || request.status === 'declined') && (
                            <div className="flex justify-end">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  setSelectedRequest(request);
                                  setIsViewDialogOpen(true);
                                }}
                                className="flex items-center gap-2"
                              >
                                <Eye className="h-4 w-4" />
                                <span>View Details</span>
                                <ChevronRight className="h-4 w-4" />
                              </Button>
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </motion.div>
          )}
        </div>
      </div>

      {/* View Details Dialog */}
      <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold flex items-center gap-2">
              <FileText className="h-6 w-6" style={{ color: '#30C4D8' }} />
              Patient Request Details
            </DialogTitle>
          </DialogHeader>
          {selectedRequest && (
            <div className="space-y-6">
              {/* Patient Info */}
              <div className="flex items-center gap-4 p-4 bg-gradient-to-r from-slate-50 to-transparent rounded-xl">
                <Avatar className="h-16 w-16 ring-4 ring-slate-100">
                  <AvatarImage src={selectedRequest.patient?.avatar} />
                  <AvatarFallback 
                    className="text-white text-xl font-bold"
                    style={{ backgroundColor: '#30C4D8' }}
                  >
                    {selectedRequest.patientName?.charAt(0)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <h3 className="text-xl font-bold text-slate-900">{selectedRequest.patientName}</h3>
                  <div className="flex flex-col gap-1 mt-1">
                    <p className="text-sm text-slate-600 flex items-center gap-1.5">
                      <Mail className="h-3.5 w-3.5" />
                      {selectedRequest.patientEmail}
                    </p>
                    {selectedRequest.patientPhone && (
                      <p className="text-sm text-slate-600 flex items-center gap-1.5">
                        <Phone className="h-3.5 w-3.5" />
                        {selectedRequest.patientPhone}
                      </p>
                    )}
                  </div>
                </div>
                <Badge 
                  className="px-4 py-2 text-sm font-semibold rounded-full border-0"
                  style={{ 
                    backgroundColor: getStatusBadge(selectedRequest.status).bgColor,
                    color: getStatusBadge(selectedRequest.status).color
                  }}
                >
                  {getStatusBadge(selectedRequest.status).text}
                </Badge>
              </div>
              
              <Separator />
              
              {/* Details Grid */}
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="p-4 bg-slate-50 rounded-xl">
                  <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Age</Label>
                  <p className="text-lg font-semibold text-slate-900 mt-1">
                    {selectedRequest.patientAge ? `${selectedRequest.patientAge} years` : 'Not provided'}
                  </p>
                </div>
                
                <div className="p-4 bg-slate-50 rounded-xl">
                  <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Consultation Type</Label>
                  <div className="flex items-center gap-2 mt-1">
                    {getConsultationIcon(selectedRequest.consultationType)}
                    <p className="text-lg font-semibold text-slate-900 capitalize">
                      {selectedRequest.consultationType}
                    </p>
                  </div>
                </div>
                
                <div className="p-4 rounded-xl" style={{ backgroundColor: '#E5F9FC' }}>
                  <Label className="text-xs font-semibold uppercase tracking-wide" style={{ color: '#067080' }}>
                    Preferred Date
                  </Label>
                  <p className="text-lg font-semibold text-slate-900 mt-1">
                    {new Date(selectedRequest.preferredDate).toLocaleDateString('en-US', {
                      weekday: 'long',
                      month: 'long',
                      day: 'numeric',
                      year: 'numeric'
                    })}
                  </p>
                </div>
                
                <div className="p-4 rounded-xl" style={{ backgroundColor: '#E5F9FC' }}>
                  <Label className="text-xs font-semibold uppercase tracking-wide" style={{ color: '#067080' }}>
                    Preferred Time
                  </Label>
                  <p className="text-lg font-semibold text-slate-900 mt-1">{selectedRequest.preferredTime}</p>
                </div>
              </div>
              
              {/* Symptoms */}
              {selectedRequest.symptoms && (
                <div className="p-4 bg-amber-50 border-2 border-amber-100 rounded-xl">
                  <Label className="text-sm font-bold flex items-center gap-2 mb-2" style={{ color: '#F59E0B' }}>
                    <AlertCircle className="h-5 w-5" />
                    Reported Symptoms
                  </Label>
                  <p className="text-sm text-slate-700 leading-relaxed">{selectedRequest.symptoms}</p>
                </div>
              )}
              
              {/* Additional Notes */}
              {selectedRequest.notes && (
                <div className="p-4 bg-blue-50 border-2 border-blue-100 rounded-xl">
                  <Label className="text-sm font-bold flex items-center gap-2 mb-2 text-blue-700">
                    <FileText className="h-5 w-5" />
                    Additional Notes
                  </Label>
                  <p className="text-sm text-slate-700 leading-relaxed">{selectedRequest.notes}</p>
                </div>
              )}

              {/* Decline Reason */}
              {selectedRequest.declineReason && (
                <div className="p-4 bg-red-50 border-2 border-red-100 rounded-xl">
                  <Label className="text-sm font-bold flex items-center gap-2 mb-2 text-red-700">
                    <XCircle className="h-5 w-5" />
                    Decline Reason
                  </Label>
                  <p className="text-sm text-red-900 leading-relaxed">{selectedRequest.declineReason}</p>
                </div>
              )}
            </div>
          )}
          <DialogFooter className="mt-6">
            <Button 
              variant="outline" 
              onClick={() => setIsViewDialogOpen(false)}
              className="w-full sm:w-auto"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Decline Dialog */}
      <Dialog open={isDeclineDialogOpen} onOpenChange={setIsDeclineDialogOpen}>
        <DialogContent className="rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2 text-red-600">
              <XCircle className="h-6 w-6" />
              Decline Appointment Request
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl">
              <p className="text-sm text-amber-800 flex items-start gap-2">
                <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                <span>Please provide a clear reason for declining this appointment. The patient will receive your explanation.</span>
              </p>
            </div>
            
            <div>
              <Label htmlFor="decline-reason" className="text-sm font-semibold text-slate-700 mb-2 block">
                Reason for Declining *
              </Label>
              <Textarea
                id="decline-reason"
                placeholder="e.g., Schedule conflict, Outside area of expertise, Unavailable on requested date..."
                value={declineReason}
                onChange={(e) => setDeclineReason(e.target.value)}
                className="mt-2 min-h-[120px] rounded-xl border-slate-200 focus:ring-2 focus:border-[#30C4D8]"
                style={{ '--tw-ring-color': '#30C4D8' } as any}
                rows={4}
              />
              <p className="text-xs text-slate-500 mt-2">{declineReason.length} characters</p>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button 
              variant="outline" 
              onClick={() => {
                setIsDeclineDialogOpen(false);
                setDeclineReason('');
              }}
              className="flex-1 sm:flex-none"
            >
              Cancel
            </Button>
            <Button 
              onClick={handleDecline} 
              disabled={!declineReason.trim()}
              className="flex-1 sm:flex-none bg-red-500 hover:bg-red-600 text-white"
            >
              Decline Request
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
            fetchUnreadCounts(); // Refresh unread counts when chat closes
          }}
          appointmentId={chatAppointmentId}
          patientName={chatPatientName}
        />
      )}
    </div>
  );
};

export default PatientRequests;
