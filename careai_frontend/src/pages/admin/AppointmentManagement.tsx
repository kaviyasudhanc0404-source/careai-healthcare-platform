import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { apiFetch } from '@/lib/api';
import { toast } from 'sonner';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  ArrowLeft,
  Search,
  Filter,
  Calendar,
  Clock,
  User,
  Stethoscope,
  AlertCircle,
  TrendingUp,
  CheckCircle2,
  XCircle,
  Eye,
  Trash2,
  Edit,
  Download,
  RefreshCw,
  FileText
} from 'lucide-react';

const AppointmentManagement: React.FC = () => {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState('all');

  // Mark page as viewed to clear badge
  useEffect(() => {
    localStorage.setItem('admin_lastViewed_appointments', new Date().toISOString());
  }, []);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedAppointment, setSelectedAppointment] = useState<any>(null);
  const [isStatusDialogOpen, setIsStatusDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isDetailsDialogOpen, setIsDetailsDialogOpen] = useState(false);
  const [appointmentToDelete, setAppointmentToDelete] = useState<string | null>(null);
  const [newStatus, setNewStatus] = useState('');

  useEffect(() => {
    fetchAppointments();
  }, []);

  const fetchAppointments = async () => {
    try {
      setLoading(true);
      const response = await apiFetch<{ appointments: any[] }>('/api/admin/appointments');
      setAppointments(response.appointments || []);
    } catch (error) {
      toast.error('Failed to fetch appointments');
      setAppointments([]);
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async () => {
    if (!selectedAppointment || !newStatus) return;
    
    try {
      await apiFetch(`/api/admin/appointments/${selectedAppointment._id}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status: newStatus })
      });
      toast.success('Appointment status updated');
      setIsStatusDialogOpen(false);
      fetchAppointments();
    } catch (error) {
      toast.error('Failed to update status');
    }
  };

  const handleDeleteAppointment = async (appointmentId: string) => {
    try {
      await apiFetch(`/api/admin/appointments/${appointmentId}`, { method: 'DELETE' });
      toast.success('Appointment deleted successfully');
      setIsDeleteDialogOpen(false);
      setAppointmentToDelete(null);
      fetchAppointments();
    } catch (error) {
      toast.error('Failed to delete appointment');
    }
  };

  const openDeleteDialog = (appointmentId: string) => {
    setAppointmentToDelete(appointmentId);
    setIsDeleteDialogOpen(true);
  };

  const openDetailsDialog = (appointment: any) => {
    setSelectedAppointment(appointment);
    setIsDetailsDialogOpen(true);
  };

  const getFilteredAppointments = () => {
    let filtered = appointments;

    // Filter by search term
    if (searchTerm) {
      filtered = filtered.filter(appt => 
        appt.patientName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        appt.patient?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        appt.doctor?.user?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        appt.doctor?.specialization?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Filter by tab
    const today = new Date().toISOString().split('T')[0];
    if (activeTab === 'today') {
      filtered = filtered.filter(appt => appt.preferredDate === today);
    } else if (activeTab === 'upcoming') {
      filtered = filtered.filter(appt => 
        (appt.status === 'pending' || appt.status === 'confirmed') && 
        appt.preferredDate >= today
      );
    } else if (activeTab === 'completed') {
      filtered = filtered.filter(appt => appt.status === 'completed');
    } else if (activeTab === 'cancelled') {
      filtered = filtered.filter(appt => appt.status === 'cancelled' || appt.status === 'declined');
    }

    return filtered;
  };

  const filteredAppointments = getFilteredAppointments();
  const todayCount = appointments.filter(a => a.preferredDate === new Date().toISOString().split('T')[0]).length;
  const upcomingCount = appointments.filter(a => (a.status === 'pending' || a.status === 'confirmed')).length;
  const completedCount = appointments.filter(a => a.status === 'completed').length;
  const cancelledCount = appointments.filter(a => a.status === 'cancelled' || a.status === 'declined').length;

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending': return { variant: 'secondary' as const, text: 'Pending' };
      case 'confirmed': return { variant: 'default' as const, text: 'Confirmed' };
      case 'completed': return { variant: 'outline' as const, text: 'Completed' };
      case 'cancelled': return { variant: 'destructive' as const, text: 'Cancelled' };
      case 'declined': return { variant: 'destructive' as const, text: 'Declined' };
      default: return { variant: 'secondary' as const, text: status };
    }
  };

  return (
    <motion.div 
      className="min-h-screen bg-background flex overflow-hidden w-full"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <div className="flex-1 w-full overflow-x-hidden">
        {/* Header */}
        <motion.div
          className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 shadow-sm"
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.3, delay: 0.1 }}
        >
          <div className="flex h-16 items-center justify-between px-4 pt-14 md:pt-0">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate('/admin/dashboard')}
                className="hover:bg-primary/10 transition-colors"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                <span className="hidden sm:inline">Back</span>
              </Button>
              <div>
                <h1 className="text-xl md:text-2xl lg:text-3xl font-bold bg-gradient-to-r from-foreground to-foreground/60 bg-clip-text text-transparent">
                  All Appointments
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground mt-0.5 hidden sm:block">
                  Manage and track all patient consultations
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={fetchAppointments}
                className="hidden sm:flex"
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                Refresh
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={fetchAppointments}
                className="sm:hidden"
              >
                <RefreshCw className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </motion.div>

        <div className="w-full py-4 px-4 space-y-4 overflow-hidden">
          {/* Summary Cards - Enhanced */}
          <motion.div 
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.2 }}
          >
            <motion.div 
              whileHover={{ y: -4, scale: 1.02 }} 
              transition={{ type: "spring", stiffness: 300 }}
            >
              <Card className="medical-card border-0 shadow-lg hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-blue-50 via-white to-blue-50/30 overflow-hidden min-h-[140px]">
                <CardContent className="p-5 h-full">
                  <div className="flex items-center justify-between h-full">
                    <div className="space-y-2">
                      <p className="text-sm font-medium text-blue-600/70">Today's Total</p>
                      <p className="text-4xl font-bold text-blue-700">{todayCount}</p>
                      <p className="text-xs text-muted-foreground">Scheduled for today</p>
                    </div>
                    <div className="relative">
                      <div className="absolute inset-0 bg-blue-500/20 blur-xl rounded-full"></div>
                      <div className="relative bg-gradient-to-br from-blue-500 to-blue-600 p-4 rounded-xl shadow-lg">
                        <Calendar className="h-7 w-7 text-white" />
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div 
              whileHover={{ y: -4, scale: 1.02 }} 
              transition={{ type: "spring", stiffness: 300 }}
            >
              <Card className="medical-card border-0 shadow-lg hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-green-50 via-white to-green-50/30 overflow-hidden min-h-[140px]">
                <CardContent className="p-5 h-full">
                  <div className="flex items-center justify-between h-full">
                    <div className="space-y-2">
                      <p className="text-sm font-medium text-green-600/70">Upcoming</p>
                      <p className="text-4xl font-bold text-green-700">{upcomingCount}</p>
                      <p className="text-xs text-muted-foreground">Pending & confirmed</p>
                    </div>
                    <div className="relative">
                      <div className="absolute inset-0 bg-green-500/20 blur-xl rounded-full"></div>
                      <div className="relative bg-gradient-to-br from-green-500 to-green-600 p-4 rounded-xl shadow-lg">
                        <TrendingUp className="h-7 w-7 text-white" />
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div 
              whileHover={{ y: -4, scale: 1.02 }} 
              transition={{ type: "spring", stiffness: 300 }}
            >
              <Card className="medical-card border-0 shadow-lg hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-indigo-50 via-white to-indigo-50/30 overflow-hidden min-h-[140px]">
                <CardContent className="p-5 h-full">
                  <div className="flex items-center justify-between h-full">
                    <div className="space-y-2">
                      <p className="text-sm font-medium text-indigo-600/70">Completed</p>
                      <p className="text-4xl font-bold text-indigo-700">{completedCount}</p>
                      <p className="text-xs text-muted-foreground">Successfully completed</p>
                    </div>
                    <div className="relative">
                      <div className="absolute inset-0 bg-indigo-500/20 blur-xl rounded-full"></div>
                      <div className="relative bg-gradient-to-br from-indigo-500 to-indigo-600 p-4 rounded-xl shadow-lg">
                        <CheckCircle2 className="h-7 w-7 text-white" />
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div 
              whileHover={{ y: -4, scale: 1.02 }} 
              transition={{ type: "spring", stiffness: 300 }}
            >
              <Card className="medical-card border-0 shadow-lg hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-red-50 via-white to-red-50/30 overflow-hidden min-h-[140px]">
                <CardContent className="p-5 h-full">
                  <div className="flex items-center justify-between h-full">
                    <div className="space-y-2">
                      <p className="text-sm font-medium text-red-600/70">Cancelled</p>
                      <p className="text-4xl font-bold text-red-700">{cancelledCount}</p>
                      <p className="text-xs text-muted-foreground">Cancelled or declined</p>
                    </div>
                    <div className="relative">
                      <div className="absolute inset-0 bg-red-500/20 blur-xl rounded-full"></div>
                      <div className="relative bg-gradient-to-br from-red-500 to-red-600 p-4 rounded-xl shadow-lg">
                        <XCircle className="h-7 w-7 text-white" />
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.3 }}
          >
            <Card className="medical-card w-full overflow-hidden shadow-lg border rounded-xl">
              <CardHeader className="p-6 bg-gradient-to-r from-blue-50/50 via-purple-50/30 to-pink-50/20">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-600 to-purple-600 flex items-center justify-center shadow-md">
                      <Calendar className="h-6 w-6 text-white" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold text-slate-800">
                        All Appointments
                      </h2>
                      <p className="text-sm text-slate-500">
                        {filteredAppointments.length} appointments found
                      </p>
                    </div>
                  </div>
                  
                  <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto">
                    <div className="relative flex-1 lg:flex-initial min-w-[250px]">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="Search by patient, doctor, or specialization..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-10 h-11 shadow-sm border focus:border-primary transition-all bg-white rounded-xl"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <Button variant="outline" size="default" className="shadow-sm hover:bg-primary hover:text-white transition-all flex-1 sm:flex-initial rounded-xl">
                        <Filter className="h-4 w-4 sm:mr-2" />
                        <span className="hidden sm:inline">Filter</span>
                      </Button>
                      <Button variant="outline" size="default" className="shadow-sm hover:bg-primary hover:text-white transition-all flex-1 sm:flex-initial rounded-xl">
                        <Download className="h-4 w-4 sm:mr-2" />
                        <span className="hidden sm:inline">Export</span>
                      </Button>
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0 bg-white">
                <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                  <div className="px-4 md:px-6 pt-3 border-b bg-gradient-to-r from-slate-50/50 to-blue-50/30">
                    <TabsList className="grid w-full grid-cols-5 h-11 bg-transparent border-0 p-0 gap-1">
                      <TabsTrigger 
                        value="all" 
                        className="rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-600 data-[state=active]:to-purple-600 data-[state=active]:text-white data-[state=active]:shadow-md transition-all"
                      >
                        <div className="flex flex-col sm:flex-row items-center gap-1">
                          <span className="text-xs sm:text-sm font-medium">All</span>
                          <span className="text-xs font-bold">({appointments.length})</span>
                        </div>
                      </TabsTrigger>
                      <TabsTrigger 
                        value="today" 
                        className="rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-600 data-[state=active]:to-blue-700 data-[state=active]:text-white data-[state=active]:shadow-md transition-all"
                      >
                        <div className="flex flex-col sm:flex-row items-center gap-1">
                          <span className="text-xs sm:text-sm font-medium">Today</span>
                          <span className="text-xs font-bold">({todayCount})</span>
                        </div>
                      </TabsTrigger>
                      <TabsTrigger 
                        value="upcoming" 
                        className="rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-green-600 data-[state=active]:to-emerald-600 data-[state=active]:text-white data-[state=active]:shadow-md transition-all"
                      >
                        <div className="flex flex-col sm:flex-row items-center gap-1">
                          <span className="text-xs sm:text-sm font-medium">Upcoming</span>
                          <span className="text-xs font-bold">({upcomingCount})</span>
                        </div>
                      </TabsTrigger>
                      <TabsTrigger 
                        value="completed" 
                        className="rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-indigo-600 data-[state=active]:to-blue-700 data-[state=active]:text-white data-[state=active]:shadow-md transition-all"
                      >
                        <div className="flex flex-col sm:flex-row items-center gap-1">
                          <span className="text-xs sm:text-sm font-medium">Completed</span>
                          <span className="text-xs font-bold">({completedCount})</span>
                        </div>
                      </TabsTrigger>
                      <TabsTrigger 
                        value="cancelled" 
                        className="rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-red-600 data-[state=active]:to-rose-600 data-[state=active]:text-white data-[state=active]:shadow-md transition-all"
                      >
                        <div className="flex flex-col sm:flex-row items-center gap-1">
                          <span className="text-xs sm:text-sm font-medium">Cancelled</span>
                          <span className="text-xs font-bold">({cancelledCount})</span>
                        </div>
                      </TabsTrigger>
                    </TabsList>
                  </div>

                  <TabsContent value={activeTab} className="mt-0 p-6 pt-4 bg-gradient-to-br from-slate-50/50 to-blue-50/20">
                    <AnimatePresence mode="wait">
                      {loading ? (
                        <motion.div
                          key="loading"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="text-center py-20"
                        >
                          <div className="relative inline-flex items-center justify-center w-20 h-20 mb-6">
                            <div className="absolute inset-0 border-4 border-blue-200 rounded-full"></div>
                            <div className="absolute inset-0 border-4 border-t-transparent border-blue-600 rounded-full animate-spin"></div>
                            <Calendar className="h-8 w-8 text-blue-600" />
                          </div>
                          <p className="text-muted-foreground font-medium text-base">Loading appointments...</p>
                        </motion.div>
                      ) : filteredAppointments.length === 0 ? (
                        <motion.div
                          key="empty"
                          initial={{ opacity: 0, scale: 0.95 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.95 }}
                          className="text-center py-20"
                        >
                          <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-br from-slate-100 to-blue-100 mb-6 shadow-lg">
                            <Calendar className="h-10 w-10 text-slate-500" />
                          </div>
                          <h3 className="text-xl font-bold mb-3 text-slate-700">No appointments found</h3>
                          <p className="text-muted-foreground text-sm max-w-md mx-auto leading-relaxed">
                            {appointments.length === 0 
                              ? 'No appointments in the system yet. Appointments will appear here once patients book consultations.' 
                              : 'No appointments match your current filters. Try adjusting your search or filter criteria.'}
                          </p>
                        </motion.div>
                      ) : (
                        <motion.div
                          key="table"
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                          transition={{ duration: 0.3 }}
                          className="w-full rounded-xl border-2 border-slate-200 bg-white overflow-hidden shadow-lg"
                        >
                          <div className="w-full overflow-x-auto">
                            <Table className="w-full table-auto">
                            <TableHeader>
                              <TableRow className="bg-gradient-to-r from-slate-100 to-blue-100/50 hover:from-slate-100 hover:to-blue-100/50 border-b-2 border-slate-200">
                                <TableHead className="font-bold text-slate-700 whitespace-nowrap py-4">Patient</TableHead>
                                <TableHead className="font-bold text-slate-700 whitespace-nowrap py-4">Doctor</TableHead>
                                <TableHead className="font-bold text-slate-700 whitespace-nowrap py-4">Date & Time</TableHead>
                                <TableHead className="font-bold text-slate-700 whitespace-nowrap py-4">Type</TableHead>
                                <TableHead className="font-bold text-slate-700 whitespace-nowrap py-4">Status</TableHead>
                                <TableHead className="text-right font-bold text-slate-700 whitespace-nowrap py-4">Actions</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {filteredAppointments.map((appointment, index) => {
                                const statusBadge = getStatusBadge(appointment.status);
                                return (
                                <motion.tr
                                  key={appointment._id}
                                  initial={{ opacity: 0, x: -20 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  transition={{ duration: 0.3, delay: index * 0.05 }}
                                  className="hover:bg-gradient-to-r hover:from-blue-50/50 hover:to-purple-50/30 transition-all duration-200 border-b border-slate-100 last:border-0 group"
                                >
                                  <TableCell className="py-5">
                                    <div className="flex items-center gap-3">
                                      <div className="relative w-11 h-11 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex items-center justify-center flex-shrink-0 shadow-md group-hover:shadow-lg transition-shadow">
                                        <User className="h-5 w-5 text-white" />
                                      </div>
                                      <div>
                                        <p className="font-semibold text-sm text-slate-800">
                                          {appointment.patientName || appointment.patient?.name || 'Unknown'}
                                        </p>
                                        <p className="text-xs text-slate-500 font-medium">ID: {appointment.patient?._id?.slice(-6) || 'N/A'}</p>
                                      </div>
                                    </div>
                                  </TableCell>
                                  <TableCell className="py-5">
                                    <div className="flex items-center gap-3">
                                      <div className="relative w-11 h-11 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl flex items-center justify-center flex-shrink-0 shadow-md group-hover:shadow-lg transition-shadow">
                                        <Stethoscope className="h-5 w-5 text-white" />
                                      </div>
                                      <div>
                                        <p className="font-semibold text-sm text-slate-800">
                                          {appointment.doctor?.user?.name || 'Unknown'}
                                        </p>
                                        <p className="text-xs text-slate-500 font-medium">
                                          {appointment.doctor?.specialization || 'N/A'}
                                        </p>
                                      </div>
                                    </div>
                                  </TableCell>
                                  <TableCell className="py-5">
                                    <div className="space-y-2">
                                      <div className="flex items-center gap-2 bg-slate-50 rounded-lg px-3 py-1.5">
                                        <Calendar className="h-4 w-4 text-blue-600 flex-shrink-0" />
                                        <p className="font-semibold text-sm whitespace-nowrap text-slate-700">
                                          {appointment.preferredDate}
                                        </p>
                                      </div>
                                      <div className="flex items-center gap-2 bg-slate-50 rounded-lg px-3 py-1.5">
                                        <Clock className="h-4 w-4 text-purple-600 flex-shrink-0" />
                                        <p className="text-sm text-slate-600 whitespace-nowrap font-medium">
                                          {appointment.preferredTime}
                                        </p>
                                      </div>
                                    </div>
                                  </TableCell>
                                  <TableCell className="py-5">
                                    <Badge 
                                      variant="outline" 
                                      className="capitalize text-xs whitespace-nowrap font-semibold border-2 px-3 py-1 shadow-sm bg-gradient-to-r from-slate-50 to-blue-50"
                                    >
                                      {appointment.consultationType || 'N/A'}
                                    </Badge>
                                  </TableCell>
                                  <TableCell className="py-5">
                                    <Badge 
                                      variant={statusBadge.variant} 
                                      className="text-xs whitespace-nowrap font-bold shadow-md px-3 py-1.5 border-2"
                                    >
                                      {statusBadge.text}
                                    </Badge>
                                  </TableCell>
                                  <TableCell className="text-right py-5">
                                    <div className="flex items-center justify-end gap-2">
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => openDetailsDialog(appointment)}
                                        className="h-9 w-9 p-0 hover:bg-blue-100 hover:text-blue-700 transition-all rounded-lg shadow-sm border border-transparent hover:border-blue-200"
                                        title="View Details"
                                      >
                                        <Eye className="h-4 w-4" />
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => {
                                          setSelectedAppointment(appointment);
                                          setNewStatus(appointment.status);
                                          setIsStatusDialogOpen(true);
                                        }}
                                        className="h-9 w-9 p-0 hover:bg-purple-100 hover:text-purple-700 transition-all rounded-lg shadow-sm border border-transparent hover:border-purple-200"
                                        title="Change Status"
                                      >
                                        <Edit className="h-4 w-4" />
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => openDeleteDialog(appointment._id)}
                                        className="h-9 w-9 p-0 hover:bg-red-100 hover:text-red-700 transition-all rounded-lg shadow-sm border border-transparent hover:border-red-200"
                                        title="Delete"
                                      >
                                        <Trash2 className="h-4 w-4" />
                                      </Button>
                                    </div>
                                  </TableCell>
                                </motion.tr>
                              );
                              })}
                            </TableBody>
                          </Table>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Status Change Dialog - Enhanced */}
        <Dialog open={isStatusDialogOpen} onOpenChange={setIsStatusDialogOpen}>
          <DialogContent className="sm:max-w-[500px] max-w-[95vw] p-0 overflow-hidden border-0 shadow-2xl">
            <div className="bg-gradient-to-r from-blue-600 to-purple-600 p-6 text-white">
              <DialogHeader>
                <DialogTitle className="text-2xl font-bold flex items-center gap-3">
                  <div className="w-10 h-10 bg-white/20 backdrop-blur-sm rounded-lg flex items-center justify-center">
                    <Edit className="h-5 w-5" />
                  </div>
                  Change Appointment Status
                </DialogTitle>
                <DialogDescription className="text-blue-100 mt-2">
                  Update the status for <span className="font-semibold text-white">{selectedAppointment?.patientName || selectedAppointment?.patient?.name}</span>
                </DialogDescription>
              </DialogHeader>
            </div>
            
            <div className="p-6 space-y-6 bg-gradient-to-br from-slate-50 to-blue-50/30">
              <div className="space-y-3">
                <Label htmlFor="status" className="text-sm font-bold text-slate-700 flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4" />
                  Select New Status
                </Label>
                <Select value={newStatus} onValueChange={setNewStatus}>
                  <SelectTrigger id="status" className="w-full h-12 bg-white border-2 hover:border-primary transition-all shadow-sm">
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">
                      <div className="flex items-center gap-3 py-1">
                        <div className="w-8 h-8 bg-yellow-100 rounded-lg flex items-center justify-center">
                          <Clock className="h-4 w-4 text-yellow-600" />
                        </div>
                        <div>
                          <div className="font-semibold">Pending</div>
                          <div className="text-xs text-muted-foreground">Awaiting confirmation</div>
                        </div>
                      </div>
                    </SelectItem>
                    <SelectItem value="confirmed">
                      <div className="flex items-center gap-3 py-1">
                        <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                          <CheckCircle2 className="h-4 w-4 text-green-600" />
                        </div>
                        <div>
                          <div className="font-semibold">Confirmed</div>
                          <div className="text-xs text-muted-foreground">Appointment confirmed</div>
                        </div>
                      </div>
                    </SelectItem>
                    <SelectItem value="completed">
                      <div className="flex items-center gap-3 py-1">
                        <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                          <CheckCircle2 className="h-4 w-4 text-blue-600" />
                        </div>
                        <div>
                          <div className="font-semibold">Completed</div>
                          <div className="text-xs text-muted-foreground">Session finished</div>
                        </div>
                      </div>
                    </SelectItem>
                    <SelectItem value="cancelled">
                      <div className="flex items-center gap-3 py-1">
                        <div className="w-8 h-8 bg-red-100 rounded-lg flex items-center justify-center">
                          <XCircle className="h-4 w-4 text-red-600" />
                        </div>
                        <div>
                          <div className="font-semibold">Cancelled</div>
                          <div className="text-xs text-muted-foreground">Cancelled by user</div>
                        </div>
                      </div>
                    </SelectItem>
                    <SelectItem value="declined">
                      <div className="flex items-center gap-3 py-1">
                        <div className="w-8 h-8 bg-red-100 rounded-lg flex items-center justify-center">
                          <AlertCircle className="h-4 w-4 text-red-600" />
                        </div>
                        <div>
                          <div className="font-semibold">Declined</div>
                          <div className="text-xs text-muted-foreground">Request declined</div>
                        </div>
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            
            <DialogFooter className="p-6 pt-0 flex-col sm:flex-row gap-3 bg-gradient-to-br from-slate-50 to-blue-50/30">
              <Button 
                variant="outline" 
                onClick={() => setIsStatusDialogOpen(false)} 
                className="w-full sm:w-auto h-11 border-2 hover:bg-slate-100"
              >
                Cancel
              </Button>
              <Button 
                onClick={handleStatusChange} 
                className="w-full sm:w-auto h-11 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 shadow-lg"
              >
                Update Status
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation Dialog - Enhanced */}
        <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
          <DialogContent className="sm:max-w-[450px] max-w-[95vw] p-0 overflow-hidden border-0 shadow-2xl">
            <div className="bg-gradient-to-r from-red-600 to-rose-600 p-6 text-white">
              <DialogHeader>
                <DialogTitle className="text-2xl font-bold flex items-center gap-3">
                  <div className="w-10 h-10 bg-white/20 backdrop-blur-sm rounded-lg flex items-center justify-center">
                    <AlertCircle className="h-5 w-5" />
                  </div>
                  Confirm Deletion
                </DialogTitle>
                <DialogDescription className="text-red-100 mt-2">
                  Are you sure you want to delete this appointment? This action cannot be undone.
                </DialogDescription>
              </DialogHeader>
            </div>
            
            <div className="p-6 space-y-6 bg-gradient-to-br from-red-50/50 to-rose-50/30">
              <div className="bg-white border-2 border-red-200 rounded-xl p-5 space-y-3">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    <AlertCircle className="h-5 w-5 text-red-600" />
                  </div>
                  <div className="space-y-2">
                    <h4 className="font-bold text-slate-800">Warning: Permanent Action</h4>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      This will permanently remove the appointment from the system. The patient and doctor will not be notified automatically.
                    </p>
                  </div>
                </div>
              </div>
            </div>
            
            <DialogFooter className="p-6 pt-0 flex-col sm:flex-row gap-3 bg-gradient-to-br from-red-50/50 to-rose-50/30">
              <Button 
                variant="outline" 
                onClick={() => {
                  setIsDeleteDialogOpen(false);
                  setAppointmentToDelete(null);
                }} 
                className="w-full sm:w-auto h-11 border-2 hover:bg-slate-100"
              >
                Cancel
              </Button>
              <Button 
                variant="destructive" 
                onClick={() => appointmentToDelete && handleDeleteAppointment(appointmentToDelete)} 
                className="w-full sm:w-auto h-11 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 shadow-lg"
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Delete Appointment
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Appointment Details Dialog - Enhanced */}
        <Dialog open={isDetailsDialogOpen} onOpenChange={setIsDetailsDialogOpen}>
          <DialogContent className="sm:max-w-3xl max-h-[92vh] overflow-hidden p-0 gap-0 flex flex-col">
            {selectedAppointment && (
              <>
                {/* Header with gradient */}
                <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white p-6 flex-shrink-0">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-2xl font-bold">Appointment Details</h2>
                    <Badge 
                      variant={getStatusBadge(selectedAppointment.status).variant}
                      className="bg-white/20 text-white border-white/30"
                    >
                      {getStatusBadge(selectedAppointment.status).text}
                    </Badge>
                  </div>
                  <p className="text-blue-100 text-sm">
                    Appointment ID: {selectedAppointment._id?.slice(-8).toUpperCase() || 'N/A'}
                  </p>
                </div>

                {/* Scrollable content */}
                <div className="flex-1 overflow-y-auto p-6 space-y-4">
                  {/* Patient & Doctor Cards */}
                  <div className="grid md:grid-cols-2 gap-4">
                    <Card className="border-l-4 border-l-blue-500">
                      <CardHeader className="pb-3">
                        <CardTitle className="text-base flex items-center gap-2">
                          <User className="h-5 w-5 text-blue-600" />
                          Patient Information
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <div>
                          <p className="text-xs text-muted-foreground mb-1">Name</p>
                          <p className="font-semibold">{selectedAppointment.patientName || selectedAppointment.patient?.name || 'Unknown'}</p>
                        </div>
                        {selectedAppointment.patient?._id && (
                          <div>
                            <p className="text-xs text-muted-foreground mb-1">Patient ID</p>
                            <p className="font-mono text-sm">{selectedAppointment.patient._id.slice(-6)}</p>
                          </div>
                        )}
                      </CardContent>
                    </Card>

                    <Card className="border-l-4 border-l-purple-500">
                      <CardHeader className="pb-3">
                        <CardTitle className="text-base flex items-center gap-2">
                          <Stethoscope className="h-5 w-5 text-purple-600" />
                          Doctor Information
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <div>
                          <p className="text-xs text-muted-foreground mb-1">Name</p>
                          <p className="font-semibold">{selectedAppointment.doctor?.user?.name || 'Unknown'}</p>
                        </div>
                        {selectedAppointment.doctor?.specialization && (
                          <div>
                            <p className="text-xs text-muted-foreground mb-1">Specialization</p>
                            <Badge variant="secondary">{selectedAppointment.doctor.specialization}</Badge>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </div>

                  {/* Appointment Details Card */}
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base flex items-center gap-2">
                        <Calendar className="h-5 w-5 text-green-600" />
                        Appointment Schedule
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="grid sm:grid-cols-2 gap-4">
                        <div className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg">
                          <div className="p-2 bg-blue-100 rounded-lg">
                            <Calendar className="h-4 w-4 text-blue-600" />
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground mb-1">Date</p>
                            <p className="font-semibold">{selectedAppointment.preferredDate}</p>
                          </div>
                        </div>
                        <div className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg">
                          <div className="p-2 bg-purple-100 rounded-lg">
                            <Clock className="h-4 w-4 text-purple-600" />
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground mb-1">Time</p>
                            <p className="font-semibold">{selectedAppointment.preferredTime}</p>
                          </div>
                        </div>
                        <div className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg">
                          <div className="p-2 bg-green-100 rounded-lg">
                            <FileText className="h-4 w-4 text-green-600" />
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground mb-1">Type</p>
                            <p className="font-semibold capitalize">{selectedAppointment.consultationType || 'N/A'}</p>
                          </div>
                        </div>
                        <div className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg">
                          <div className="p-2 bg-orange-100 rounded-lg">
                            <CheckCircle2 className="h-4 w-4 text-orange-600" />
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground mb-1">Status</p>
                            <Badge variant={getStatusBadge(selectedAppointment.status).variant} className="mt-1">
                              {getStatusBadge(selectedAppointment.status).text}
                            </Badge>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Notes Section */}
                  {selectedAppointment.notes && (
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-base flex items-center gap-2">
                          <FileText className="h-5 w-5 text-slate-600" />
                          Additional Notes
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <p className="text-sm bg-slate-50 p-4 rounded-lg whitespace-pre-wrap leading-relaxed">
                          {selectedAppointment.notes}
                        </p>
                      </CardContent>
                    </Card>
                  )}

                  {/* Quick Actions */}
                  <Card className="bg-gradient-to-br from-slate-50 to-slate-100">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base">Quick Actions</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setIsDetailsDialogOpen(false);
                            setNewStatus(selectedAppointment.status);
                            setIsStatusDialogOpen(true);
                          }}
                          className="flex items-center gap-2"
                        >
                          <Edit className="h-4 w-4" />
                          Change Status
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setIsDetailsDialogOpen(false);
                            setAppointmentToDelete(selectedAppointment._id);
                            setIsDeleteDialogOpen(true);
                          }}
                          className="flex items-center gap-2 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                          Delete Appointment
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Footer */}
                <div className="border-t p-4 bg-slate-50">
                  <Button 
                    onClick={() => setIsDetailsDialogOpen(false)} 
                    className="w-full sm:w-auto bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700"
                  >
                    Close Details
                  </Button>
                </div>
              </>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </motion.div>
  );
};

export default AppointmentManagement;