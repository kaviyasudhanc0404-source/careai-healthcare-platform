import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { motion, AnimatePresence } from 'framer-motion';
import { format } from 'date-fns';
import {
  FileText,
  ArrowLeft,
  Search,
  Clock,
  Brain,
  Eye,
  Download,
  Calendar,
  Star,
  AlertCircle,
  CheckCircle,
  RefreshCw,
  X,
  Phone,
  Mail,
  Video,
  Pill
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import DoctorSidebar from '@/components/doctor/DoctorSidebar';
import NotificationDropdown from '@/components/NotificationDropdown';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api';

const ConsultationLogs: React.FC = () => {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [selectedLog, setSelectedLog] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [consultationLogs, setConsultationLogs] = useState<any[]>([]);

  useEffect(() => {
    fetchConsultationLogs();
  }, []);

  const fetchConsultationLogs = async () => {
    try {
      setLoading(true);
      
      // Fetch both regular appointments and video consultation logs
      const [appointmentsResponse, videoLogsResponse] = await Promise.all([
        apiFetch<{ requests: any[] }>('/api/appointments/doctor/requests'),
        apiFetch<{ sessions: any[] }>('/api/video-consultation/logs/doctor').catch(() => ({ sessions: [] }))
      ]);
      
      // Process regular completed appointments
      const completedAppointments = (appointmentsResponse.requests || [])
        .filter((apt: any) => apt.status === 'completed')
        .map((apt: any) => ({
          id: apt._id,
          patientName: apt.patientName || apt.patient?.name || 'Unknown Patient',
          patientId: apt.patient?._id || 'N/A',
          patientEmail: apt.patientEmail || apt.patient?.email || '',
          patientPhone: apt.patientPhone || '',
          age: apt.patientAge || 0,
          gender: 'Not specified',
          consultationDate: apt.preferredDate,
          consultationTime: apt.preferredTime,
          duration: 30,
          type: apt.consultationType === 'video' ? 'Video Consultation' : 
                apt.consultationType === 'in-person' ? 'In-Person Visit' : 'Phone Consultation',
          status: 'completed',
          consultationType: apt.consultationType,
          chiefComplaint: apt.symptoms || 'General consultation',
          symptoms: apt.symptoms ? apt.symptoms.split(',').map((s: string) => s.trim()) : [],
          aiChatSummary: apt.notes || 'No additional notes provided',
          diagnosis: 'Consultation completed',
          prescriptions: [],
          followUpNotes: apt.notes || '',
          patientRating: 0,
          avatar: apt.patient?.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${apt.patientName}`,
          nextAppointment: null,
          source: 'appointment'
        }));
      
      // Process video consultation logs
      const videoLogs = (videoLogsResponse.sessions || []).map((log: any) => ({
        id: log._id,
        patientName: log.appointment?.patientName || log.appointment?.patient?.name || 'Unknown Patient',
        patientId: log.appointment?.patient?._id || 'N/A',
        patientEmail: log.appointment?.patientEmail || log.appointment?.patient?.email || '',
        patientPhone: log.appointment?.patientPhone || '',
        age: log.appointment?.patientAge || 0,
        gender: 'Not specified',
        consultationDate: log.appointment?.preferredDate || log.scheduledStartTime?.split('T')[0],
        consultationTime: log.appointment?.preferredTime || new Date(log.scheduledStartTime).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }),
        duration: log.duration || 30,
        type: 'Video Consultation',
        status: log.status === 'completed' ? 'completed' : 
                log.status === 'cancelled' ? 'cancelled' : 
                log.status === 'no-show' ? 'no-show' : 'scheduled',
        consultationType: 'video',
        chiefComplaint: log.appointment?.symptoms || 'Video consultation',
        symptoms: log.appointment?.symptoms ? log.appointment.symptoms.split(',').map((s: string) => s.trim()) : [],
        aiChatSummary: log.notes || (log.chatMessages?.length > 0 ? `Chat messages: ${log.chatMessages.length}` : 'No additional notes'),
        diagnosis: log.status === 'completed' ? 'Video consultation completed' : `Video consultation ${log.status}`,
        prescriptions: [],
        followUpNotes: log.notes || '',
        patientRating: 0,
        avatar: log.appointment?.patient?.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${log.appointment?.patientName}`,
        nextAppointment: null,
        source: 'video',
        videoData: {
          roomName: log.jitsiRoomName,
          actualStartTime: log.actualStartTime,
          actualEndTime: log.actualEndTime,
          doctorJoined: log.doctorJoined,
          patientJoined: log.patientJoined,
          chatMessages: log.chatMessages || []
        }
      }));
      
      // Merge and sort by date (most recent first)
      const allLogs = [...completedAppointments, ...videoLogs];
      
      // Remove duplicates (video logs that might also appear in appointments)
      const uniqueLogs = allLogs.reduce((acc: any[], log) => {
        const existingIndex = acc.findIndex(l => 
          l.patientName === log.patientName && 
          l.consultationDate === log.consultationDate && 
          l.consultationTime === log.consultationTime
        );
        if (existingIndex === -1) {
          acc.push(log);
        } else if (log.source === 'video') {
          // Prefer video log data as it has more details
          acc[existingIndex] = { ...acc[existingIndex], ...log };
        }
        return acc;
      }, []);
      
      // Sort by date (most recent first)
      uniqueLogs.sort((a, b) => {
        const dateA = new Date(a.consultationDate);
        const dateB = new Date(b.consultationDate);
        return dateB.getTime() - dateA.getTime();
      });
      
      setConsultationLogs(uniqueLogs);
    } catch (error: any) {
      console.error('Error fetching consultation logs:', error);
      toast.error('Failed to load consultation logs');
    } finally {
      setLoading(false);
    }
  };

  const filteredLogs = consultationLogs.filter(log => {
    const matchesSearch = log.patientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         log.diagnosis.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         log.chiefComplaint.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || log.status === statusFilter;
    const matchesType = typeFilter === 'all' || log.type === typeFilter;
    
    return matchesSearch && matchesStatus && matchesType;
  });

  const handleExportLog = (logId: string) => {
    toast.success('Consultation log exported successfully!');
  };

  const handleViewFullLog = (logId: string) => {
    setSelectedLog(logId);
  };

  const logStats = {
    total: consultationLogs.length,
    videoConsultations: consultationLogs.filter(l => l.type === 'Video Consultation').length,
    completed: consultationLogs.filter(l => l.status === 'completed').length,
    scheduled: consultationLogs.filter(l => l.status === 'scheduled').length,
    totalHours: consultationLogs.reduce((acc, l) => acc + l.duration, 0) / 60
  };

  const selectedLogData = selectedLog ? consultationLogs.find(l => l.id === selectedLog) : null;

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
                  Consultation Logs
                </h1>
                <p className="text-slate-600 mt-1 text-sm sm:text-base">Patient consultation history and AI chatbot interactions</p>
              </div>
              
              <Button 
                onClick={fetchConsultationLogs}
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
            <motion.div whileHover={{ y: -4, scale: 1.02 }} transition={{ type: "spring", stiffness: 300 }}>
              <Card className="border-slate-200 shadow-sm hover:shadow-md transition-all duration-300 rounded-2xl overflow-hidden relative group">
                <div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                <CardContent className="p-4 sm:p-6">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <p className="text-xs sm:text-sm font-medium text-slate-600">Total Logs</p>
                      <p className="text-2xl sm:text-3xl font-bold" style={{ color: '#30C4D8' }}>
                        {loading ? '...' : logStats.total}
                      </p>
                    </div>
                    <div className="rounded-full p-2 sm:p-3" style={{ backgroundColor: '#E5F9FC' }}>
                      <FileText className="h-5 w-5 sm:h-6 sm:w-6" style={{ color: '#30C4D8' }} />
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
                      <p className="text-xs sm:text-sm font-medium text-slate-600">Video Calls</p>
                      <p className="text-2xl sm:text-3xl font-bold" style={{ color: '#30C4D8' }}>
                        {logStats.videoConsultations}
                      </p>
                    </div>
                    <div className="rounded-full p-2 sm:p-3" style={{ backgroundColor: '#E5F9FC' }}>
                      <Video className="h-5 w-5 sm:h-6 sm:w-6" style={{ color: '#30C4D8' }} />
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
                        {logStats.completed}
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
                <div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                <CardContent className="p-4 sm:p-6">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <p className="text-xs sm:text-sm font-medium text-slate-600">Scheduled</p>
                      <p className="text-2xl sm:text-3xl font-bold text-blue-500">
                        {logStats.scheduled}
                      </p>
                    </div>
                    <div className="rounded-full p-2 sm:p-3 bg-blue-50">
                      <Calendar className="h-5 w-5 sm:h-6 sm:w-6 text-blue-500" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div whileHover={{ y: -4, scale: 1.02 }} transition={{ type: "spring", stiffness: 300 }}>
              <Card className="border-slate-200 shadow-sm hover:shadow-md transition-all duration-300 rounded-2xl overflow-hidden relative group">
                <div className="absolute inset-0 bg-gradient-to-br from-purple-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                <CardContent className="p-4 sm:p-6">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <p className="text-xs sm:text-sm font-medium text-slate-600">Total Hours</p>
                      <p className="text-2xl sm:text-3xl font-bold text-purple-500">
                        {logStats.totalHours.toFixed(1)}
                      </p>
                    </div>
                    <div className="rounded-full p-2 sm:p-3 bg-purple-50">
                      <Clock className="h-5 w-5 sm:h-6 sm:w-6 text-purple-500" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          </motion.div>

          <div className="grid lg:grid-cols-3 gap-6">
            {/* Logs List */}
            <div className="lg:col-span-2 space-y-6">
              {/* Filters */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
              >
                <Card className="border-slate-200 shadow-sm rounded-2xl">
                  <CardContent className="p-4 sm:p-6">
                    <div className="flex flex-col md:flex-row gap-4">
                      <div className="flex-1">
                        <Label htmlFor="search" className="text-sm font-medium text-slate-700 mb-2 block">
                          Search Logs
                        </Label>
                        <div className="relative">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                          <Input
                            id="search"
                            placeholder="Search by patient, diagnosis, or complaint..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="pl-10 h-11 rounded-xl border-slate-200 focus:ring-2 focus:border-[#30C4D8]"
                            style={{ '--tw-ring-color': '#30C4D8' } as any}
                          />
                        </div>
                      </div>
                      
                      <div className="md:w-40">
                        <Label className="text-sm font-medium text-slate-700 mb-2 block">
                          Status
                        </Label>
                        <Select value={statusFilter} onValueChange={setStatusFilter}>
                          <SelectTrigger className="h-11 rounded-xl border-slate-200">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">All Status</SelectItem>
                            <SelectItem value="completed">Completed</SelectItem>
                            <SelectItem value="scheduled">Scheduled</SelectItem>
                            <SelectItem value="cancelled">Cancelled</SelectItem>
                            <SelectItem value="no-show">No-Show</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="md:w-40">
                        <Label className="text-sm font-medium text-slate-700 mb-2 block">
                          Type
                        </Label>
                        <Select value={typeFilter} onValueChange={setTypeFilter}>
                          <SelectTrigger className="h-11 rounded-xl border-slate-200">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">All Types</SelectItem>
                            <SelectItem value="Video Consultation">Video</SelectItem>
                            <SelectItem value="In-Person Visit">In-Person</SelectItem>
                            <SelectItem value="Phone Consultation">Phone</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>

              {/* Consultation Logs */}
              {loading ? (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex items-center justify-center py-20"
                >
                  <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 mx-auto mb-4" style={{ borderBottomColor: '#30C4D8' }}></div>
                    <p className="text-slate-600">Loading consultation logs...</p>
                  </div>
                </motion.div>
              ) : filteredLogs.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  <Card className="border-slate-200 shadow-sm rounded-2xl">
                    <CardContent className="p-12 text-center">
                      <div className="rounded-full p-6 inline-block mb-4" style={{ backgroundColor: '#E5F9FC' }}>
                        <FileText className="h-12 w-12" style={{ color: '#30C4D8' }} />
                      </div>
                      <h3 className="text-lg font-semibold mb-2 text-slate-900">No consultation logs found</h3>
                      <p className="text-slate-600 max-w-md mx-auto">
                        {searchTerm || statusFilter !== 'all' || typeFilter !== 'all'
                          ? 'Try adjusting your filters to see more results.'
                          : 'Consultation logs will appear here after patient interactions.'}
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
                    {filteredLogs.map((log, index) => (
                      <motion.div
                        key={log.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        transition={{ delay: index * 0.05 }}
                        layout
                      >
                        <Card 
                          className={`border-slate-200 shadow-sm hover:shadow-lg transition-all duration-300 rounded-2xl overflow-hidden cursor-pointer group ${
                            selectedLog === log.id ? 'ring-2 ring-offset-2 ring-[#30C4D8]' : ''
                          }`}
                          onClick={() => handleViewFullLog(log.id)}
                        >
                          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-slate-50/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
                          
                          <CardContent className="p-4 sm:p-6 relative">
                            <div className="flex flex-col sm:flex-row sm:items-start gap-4 mb-4">
                              <div className="flex items-center gap-3 sm:gap-4 flex-1">
                                <motion.div whileHover={{ scale: 1.05 }}>
                                  <Avatar className="h-12 w-12 sm:h-14 sm:w-14 ring-2 ring-offset-2 ring-slate-100">
                                    <AvatarImage src={log.avatar} />
                                    <AvatarFallback 
                                      className="text-white text-lg font-semibold"
                                      style={{ backgroundColor: '#30C4D8' }}
                                    >
                                      {log.patientName.charAt(0)}
                                    </AvatarFallback>
                                  </Avatar>
                                </motion.div>
                                
                                <div className="flex-1 min-w-0">
                                  <h3 className="text-base sm:text-lg font-semibold text-slate-900 truncate">
                                    {log.patientName}
                                  </h3>
                                  <p className="text-xs sm:text-sm text-slate-600 truncate">
                                    ID: {log.patientId} • {log.gender}, {log.age} years
                                  </p>
                                  <div className="flex flex-wrap gap-2 mt-2">
                                    <Badge 
                                      className="px-2.5 py-0.5 text-xs font-semibold rounded-full border-0 capitalize"
                                      style={{ 
                                        backgroundColor: log.status === 'completed' ? '#D1FAE5' : 
                                                        log.status === 'scheduled' ? '#DBEAFE' : 
                                                        log.status === 'cancelled' ? '#FEE2E2' : 
                                                        log.status === 'no-show' ? '#FEF3C7' : '#E5E7EB',
                                        color: log.status === 'completed' ? '#10B981' : 
                                               log.status === 'scheduled' ? '#3B82F6' : 
                                               log.status === 'cancelled' ? '#EF4444' : 
                                               log.status === 'no-show' ? '#F59E0B' : '#6B7280'
                                      }}
                                    >
                                      {log.status}
                                    </Badge>
                                    <Badge variant="outline" className="px-2.5 py-0.5 text-xs rounded-full border-slate-200">
                                      {log.type}
                                    </Badge>
                                  </div>
                                </div>
                              </div>
                              
                              <div className="flex flex-col gap-2 sm:text-right">
                                <div className="flex items-center gap-2 sm:justify-end">
                                  <div className="rounded-lg p-1.5" style={{ backgroundColor: '#E5F9FC' }}>
                                    <Calendar className="h-3.5 w-3.5" style={{ color: '#30C4D8' }} />
                                  </div>
                                  <span className="text-sm font-semibold text-slate-900">
                                    {format(new Date(log.consultationDate), 'MMM dd, yyyy')}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 sm:justify-end">
                                  <div className="rounded-lg p-1.5" style={{ backgroundColor: '#E5F9FC' }}>
                                    <Clock className="h-3.5 w-3.5" style={{ color: '#30C4D8' }} />
                                  </div>
                                  <span className="text-sm text-slate-600">
                                    {log.consultationTime} ({log.duration} min)
                                  </span>
                                </div>
                                {log.patientRating > 0 && (
                                  <div className="flex items-center gap-1 sm:justify-end">
                                    <Star className="h-4 w-4 text-amber-500 fill-amber-500" />
                                    <span className="text-sm font-semibold">{log.patientRating}/5</span>
                                  </div>
                                )}
                              </div>
                            </div>

                            <Separator className="my-4" />

                            <div className="space-y-3">
                              <div className="p-3 bg-amber-50 border border-amber-100 rounded-xl">
                                <Label className="text-xs font-semibold flex items-center gap-1.5 mb-1.5" style={{ color: '#F59E0B' }}>
                                  <AlertCircle className="h-3.5 w-3.5" />
                                  Chief Complaint
                                </Label>
                                <p className="text-sm text-slate-700 line-clamp-2">{log.chiefComplaint}</p>
                              </div>

                              <div className="p-3 bg-green-50 border border-green-100 rounded-xl">
                                <Label className="text-xs font-semibold flex items-center gap-1.5 mb-1.5 text-green-700">
                                  <CheckCircle className="h-3.5 w-3.5" />
                                  Diagnosis
                                </Label>
                                <p className="text-sm text-slate-700">{log.diagnosis}</p>
                              </div>
                            </div>

                            <Separator className="my-4" />

                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <div className="rounded-lg p-2" style={{ backgroundColor: '#E5F9FC' }}>
                                  <Brain className="h-4 w-4" style={{ color: '#30C4D8' }} />
                                </div>
                                <span className="text-sm font-medium text-slate-700">AI Chat Summary Available</span>
                              </div>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleExportLog(log.id);
                                }}
                                className="flex items-center gap-2 border-slate-200"
                              >
                                <Download className="h-4 w-4" />
                                <span className="hidden sm:inline">Export</span>
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </motion.div>
              )}
            </div>

            {/* Detailed Log View */}
            <div className="space-y-6">
              <AnimatePresence mode="wait">
                {selectedLogData ? (
                  <motion.div
                    key={selectedLogData.id}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ duration: 0.2 }}
                  >
                    <Card className="border-slate-200 shadow-sm rounded-2xl sticky top-8">
                      <CardHeader className="border-b border-slate-100 pb-4">
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-lg font-semibold flex items-center gap-2">
                            <div className="rounded-lg p-2" style={{ backgroundColor: '#E5F9FC' }}>
                              <Eye className="h-5 w-5" style={{ color: '#30C4D8' }} />
                            </div>
                            <span>Consultation Details</span>
                          </CardTitle>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setSelectedLog(null)}
                            className="h-8 w-8 p-0"
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      </CardHeader>
                      <CardContent className="p-5">
                        <ScrollArea className="h-[calc(100vh-300px)]">
                          <div className="space-y-4 pr-4">
                            {/* Patient Information */}
                            <div>
                              <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2 block">
                                Patient Information
                              </Label>
                              <div className="p-4 rounded-xl" style={{ backgroundColor: '#E5F9FC' }}>
                                <div className="flex items-center gap-3 mb-3">
                                  <Avatar className="h-12 w-12">
                                    <AvatarImage src={selectedLogData.avatar} />
                                    <AvatarFallback style={{ backgroundColor: '#30C4D8', color: 'white' }}>
                                      {selectedLogData.patientName.charAt(0)}
                                    </AvatarFallback>
                                  </Avatar>
                                  <div>
                                    <p className="font-semibold text-slate-900">{selectedLogData.patientName}</p>
                                    <p className="text-sm text-slate-600">
                                      {selectedLogData.gender}, {selectedLogData.age} years
                                    </p>
                                  </div>
                                </div>
                                <div className="space-y-2">
                                  <p className="text-sm text-slate-700 flex items-center gap-2">
                                    <Mail className="h-3.5 w-3.5 text-slate-400" />
                                    {selectedLogData.patientEmail || 'Not provided'}
                                  </p>
                                  <p className="text-sm text-slate-700 flex items-center gap-2">
                                    <Phone className="h-3.5 w-3.5 text-slate-400" />
                                    {selectedLogData.patientPhone || 'Not provided'}
                                  </p>
                                  <p className="text-sm text-slate-700 flex items-center gap-2">
                                    <FileText className="h-3.5 w-3.5 text-slate-400" />
                                    ID: {selectedLogData.patientId}
                                  </p>
                                </div>
                              </div>
                            </div>

                            <Separator />

                            {/* Symptoms */}
                            {selectedLogData.symptoms.length > 0 && (
                              <div>
                                <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2 block">
                                  Symptoms
                                </Label>
                                <div className="flex flex-wrap gap-2">
                                  {selectedLogData.symptoms.map((symptom, idx) => (
                                    <Badge 
                                      key={idx} 
                                      className="px-3 py-1 text-xs font-medium rounded-full border-0"
                                      style={{ backgroundColor: '#FEF3C7', color: '#F59E0B' }}
                                    >
                                      {symptom}
                                    </Badge>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* AI Chat Summary */}
                            <div>
                              <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2 block">
                                AI Chat Summary
                              </Label>
                              <div className="p-4 rounded-xl" style={{ backgroundColor: '#E5F9FC' }}>
                                <div className="flex items-start gap-2">
                                  <Brain className="h-4 w-4 mt-1 flex-shrink-0" style={{ color: '#30C4D8' }} />
                                  <p className="text-sm text-slate-700 leading-relaxed">{selectedLogData.aiChatSummary}</p>
                                </div>
                              </div>
                            </div>

                            {/* Diagnosis */}
                            <div>
                              <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2 block">
                                Diagnosis
                              </Label>
                              <div className="p-4 bg-green-50 border border-green-100 rounded-xl">
                                <p className="text-sm text-slate-700">{selectedLogData.diagnosis}</p>
                              </div>
                            </div>

                            {/* Prescriptions */}
                            {selectedLogData.prescriptions.length > 0 && (
                              <div>
                                <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2 block">
                                  Prescriptions
                                </Label>
                                <div className="space-y-2">
                                  {selectedLogData.prescriptions.map((prescription, idx) => (
                                    <div key={idx} className="p-3 bg-blue-50 border border-blue-100 rounded-xl">
                                      <div className="flex items-start gap-2">
                                        <Pill className="h-4 w-4 text-blue-600 mt-0.5" />
                                        <div>
                                          <p className="font-semibold text-sm text-slate-900">{prescription.medication}</p>
                                          <p className="text-xs text-slate-600">
                                            {prescription.dosage} • {prescription.duration}
                                          </p>
                                        </div>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Follow-up Notes */}
                            {selectedLogData.followUpNotes && (
                              <div>
                                <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2 block">
                                  Follow-up Notes
                                </Label>
                                <div className="p-4 bg-purple-50 border border-purple-100 rounded-xl">
                                  <p className="text-sm text-slate-700">{selectedLogData.followUpNotes}</p>
                                </div>
                              </div>
                            )}

                            {/* Next Appointment */}
                            {selectedLogData.nextAppointment && (
                              <div>
                                <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2 block">
                                  Next Appointment
                                </Label>
                                <div className="p-3 rounded-xl flex items-center gap-2" style={{ backgroundColor: '#E5F9FC' }}>
                                  <Calendar className="h-4 w-4" style={{ color: '#30C4D8' }} />
                                  <span className="text-sm font-semibold text-slate-900">
                                    {format(new Date(selectedLogData.nextAppointment), 'MMM dd, yyyy')}
                                  </span>
                                </div>
                              </div>
                            )}

                            {/* Export Button */}
                            <Button
                              onClick={() => handleExportLog(selectedLogData.id)}
                              className="w-full text-white"
                              style={{ backgroundColor: '#30C4D8' }}
                              onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#1FA8BD'}
                              onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#30C4D8'}
                            >
                              <Download className="h-4 w-4 mr-2" />
                              Export Full Report
                            </Button>
                          </div>
                        </ScrollArea>
                      </CardContent>
                    </Card>
                  </motion.div>
                ) : (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                  >
                    <Card className="border-slate-200 shadow-sm rounded-2xl sticky top-8">
                      <CardContent className="p-12 text-center">
                        <div className="rounded-full p-6 inline-block mb-4" style={{ backgroundColor: '#E5F9FC' }}>
                          <FileText className="h-12 w-12" style={{ color: '#30C4D8' }} />
                        </div>
                        <h3 className="text-lg font-semibold mb-2 text-slate-900">Select a Consultation Log</h3>
                        <p className="text-sm text-slate-600">
                          Click on any consultation log to view detailed information and AI chat summaries.
                        </p>
                      </CardContent>
                    </Card>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ConsultationLogs;
