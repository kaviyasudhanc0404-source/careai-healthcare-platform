import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ActionReasonModal } from '@/components/ActionReasonModal';
import { toast } from 'sonner';
import {
  ArrowLeft,
  Search,
  User,
  Mail,
  Phone,
  Calendar,
  Trash2,
  Eye,
  Ban,
  Users,
  Clock,
  Shield,
  MapPin
} from 'lucide-react';
import { apiFetch } from '@/lib/api';

interface Patient {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  avatar?: string;
  dateOfBirth?: string;
  address?: string;
  isBlocked: boolean;
  createdAt: string;
}

const PatientManagement: React.FC = () => {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [patients, setPatients] = useState<Patient[]>([]);
  const [filteredPatients, setFilteredPatients] = useState<Patient[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false);
  const [filter, setFilter] = useState<'all' | 'active' | 'blocked'>('all');
  const [loading, setLoading] = useState(true);

  // Mark page as viewed to clear badge
  useEffect(() => {
    localStorage.setItem('admin_lastViewed_patients', new Date().toISOString());
  }, []);
  
  // Modal states for block and remove actions
  const [isBlockModalOpen, setIsBlockModalOpen] = useState(false);
  const [isRemoveModalOpen, setIsRemoveModalOpen] = useState(false);
  const [actionTargetPatient, setActionTargetPatient] = useState<Patient | null>(null);

  useEffect(() => {
    fetchPatients();
  }, []);

  useEffect(() => {
    filterPatients();
  }, [searchTerm, filter, patients]);

  const fetchPatients = async () => {
    try {
      setLoading(true);
      // Add timestamp to prevent caching
      const response = await apiFetch<{ users: Patient[] }>(`/api/admin/patients?t=${Date.now()}`);
      setPatients(response.users || []);
    } catch (error) {
      toast.error('Failed to fetch patients');
      setPatients([]);
    } finally {
      setLoading(false);
    }
  };

  const filterPatients = () => {
    let filtered = patients;

    // Apply search filter
    if (searchTerm) {
      filtered = filtered.filter(patient =>
        patient.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        patient.email.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Apply status filter
    if (filter === 'active') {
      filtered = filtered.filter(p => !p.isBlocked);
    } else if (filter === 'blocked') {
      filtered = filtered.filter(p => p.isBlocked);
    }

    setFilteredPatients(filtered);
  };

  const handleBlock = async (patientId: string, currentlyBlocked: boolean | undefined) => {
    const patient = patients.find(p => p._id === patientId);
    if (!patient) return;

    const isCurrentlyBlocked = currentlyBlocked ?? false;
    
    // If unblocking, do it directly without modal
    if (isCurrentlyBlocked) {
      try {
        await apiFetch(`/api/admin/patients/${patientId}/block`, { 
          method: 'PUT',
          body: JSON.stringify({ blocked: false })
        });
        toast.success('Patient unblocked successfully');
        fetchPatients();
      } catch (error: any) {
        console.error('Unblock error:', error);
        toast.error(`Failed to unblock patient: ${error.message || 'Unknown error'}`);
      }
    } else {
      // If blocking, open modal to get reason
      setActionTargetPatient(patient);
      setIsBlockModalOpen(true);
    }
  };

  const handleBlockConfirm = async (reason: string) => {
    if (!actionTargetPatient) return;

    try {
      await apiFetch(`/api/admin/patients/${actionTargetPatient._id}/block`, { 
        method: 'PUT',
        body: JSON.stringify({ blocked: true, reason })
      });
      toast.success('Patient blocked successfully and notification email sent');
      fetchPatients();
    } catch (error: any) {
      console.error('Block error:', error);
      toast.error(`Failed to block patient: ${error.message || 'Unknown error'}`);
      throw error;
    }
  };

  const handleRemove = async (patientId: string) => {
    const patient = patients.find(p => p._id === patientId);
    if (!patient) return;

    setActionTargetPatient(patient);
    setIsRemoveModalOpen(true);
  };

  const handleRemoveConfirm = async (reason: string) => {
    if (!actionTargetPatient) return;

    try {
      await apiFetch(`/api/admin/patients/${actionTargetPatient._id}`, { 
        method: 'DELETE',
        body: JSON.stringify({ reason })
      });
      toast.success('Patient removed successfully and notification email sent');
      fetchPatients();
    } catch (error) {
      toast.error('Failed to remove patient');
      throw error;
    }
  };

  const handleViewDetails = (patient: Patient) => {
    setSelectedPatient(patient);
    setIsViewDialogOpen(true);
  };

  const getStatusBadge = (patient: Patient) => {
    if (patient.isBlocked ?? false) {
      return <Badge variant="destructive">Blocked</Badge>;
    }
    return <Badge className="bg-green-500">Active</Badge>;
  };

  const stats = {
    total: patients.length,
    active: patients.filter(p => !p.isBlocked).length,
    blocked: patients.filter(p => p.isBlocked).length
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-gradient-to-r from-primary/10 via-secondary/10 to-primary/10 border-b border-border"
      >
        <div className="container-medical py-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex items-center space-x-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate('/admin/dashboard')}
                className="text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back
              </Button>
              <div>
                <div className="flex items-center gap-3">
                  <div className="bg-gradient-hero p-2 rounded-xl">
                    <Users className="h-6 w-6 text-white" />
                  </div>
                  <div>
                    <h1 className="text-2xl md:text-3xl font-bold text-foreground">Patient Management</h1>
                    <p className="text-sm text-muted-foreground">Manage and monitor patients</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      <div className="container-medical py-8">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6 mb-8">
          <motion.div 
            initial={{ opacity: 0, y: 20 }} 
            animate={{ opacity: 1, y: 0 }} 
            transition={{ delay: 0.1 }}
            whileHover={{ y: -4, transition: { duration: 0.2 } }}
          >
            <Card className="medical-card overflow-hidden border-0 shadow-lg hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-blue-50 via-white to-blue-50/30">
              <CardContent className="p-5 md:p-6">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <p className="text-xs md:text-sm font-medium text-blue-600/70">Total Patients</p>
                    <p className="text-3xl md:text-4xl font-bold text-blue-700">{stats.total}</p>
                    <p className="text-xs text-muted-foreground">All registered</p>
                  </div>
                  <div className="relative">
                    <div className="absolute inset-0 bg-blue-500/20 blur-xl rounded-full"></div>
                    <div className="relative bg-gradient-to-br from-blue-500 to-blue-600 p-4 rounded-2xl shadow-lg">
                      <Users className="h-7 w-7 md:h-8 md:w-8 text-white" />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, y: 20 }} 
            animate={{ opacity: 1, y: 0 }} 
            transition={{ delay: 0.2 }}
            whileHover={{ y: -4, transition: { duration: 0.2 } }}
          >
            <Card className="medical-card overflow-hidden border-0 shadow-lg hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-green-50 via-white to-green-50/30">
              <CardContent className="p-5 md:p-6">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <p className="text-xs md:text-sm font-medium text-green-600/70">Active</p>
                    <p className="text-3xl md:text-4xl font-bold text-green-700">{stats.active}</p>
                    <p className="text-xs text-muted-foreground">Active patients</p>
                  </div>
                  <div className="relative">
                    <div className="absolute inset-0 bg-green-500/20 blur-xl rounded-full"></div>
                    <div className="relative bg-gradient-to-br from-green-500 to-green-600 p-4 rounded-2xl shadow-lg">
                      <User className="h-7 w-7 md:h-8 md:w-8 text-white" />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, y: 20 }} 
            animate={{ opacity: 1, y: 0 }} 
            transition={{ delay: 0.3 }}
            whileHover={{ y: -4, transition: { duration: 0.2 } }}
          >
            <Card className="medical-card overflow-hidden border-0 shadow-lg hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-red-50 via-white to-red-50/30">
              <CardContent className="p-5 md:p-6">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <p className="text-xs md:text-sm font-medium text-red-600/70">Blocked</p>
                    <p className="text-3xl md:text-4xl font-bold text-red-700">{stats.blocked}</p>
                    <p className="text-xs text-muted-foreground">Restricted access</p>
                  </div>
                  <div className="relative">
                    <div className="absolute inset-0 bg-red-500/20 blur-xl rounded-full"></div>
                    <div className="relative bg-gradient-to-br from-red-500 to-red-600 p-4 rounded-2xl shadow-lg">
                      <Ban className="h-7 w-7 md:h-8 md:w-8 text-white" />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Search and Filter */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
        >
          <Card className="medical-card mb-6 border-0 shadow-lg overflow-hidden">
            <CardContent className="p-4 md:p-6">
              <div className="flex flex-col lg:flex-row gap-4">
                <div className="relative flex-1">
                  <div className="absolute left-4 top-1/2 -translate-y-1/2">
                    <Search className="h-5 w-5 text-primary/40" />
                  </div>
                  <Input
                    placeholder="Search by name or email..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-12 h-12 border-2 border-border/50 focus:border-primary/50 rounded-xl text-base transition-all duration-300 hover:border-primary/30"
                  />
                </div>
                <div className="flex gap-2 flex-wrap">
                  <Button
                    variant={filter === 'all' ? 'default' : 'outline'}
                    size="default"
                    onClick={() => setFilter('all')}
                    className={`rounded-xl font-semibold px-4 md:px-6 transition-all duration-300 ${
                      filter === 'all' 
                        ? 'bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 shadow-lg shadow-blue-500/30' 
                        : 'hover:bg-blue-50 hover:text-blue-700 hover:border-blue-300'
                    }`}
                  >
                    All <span className="ml-1.5 font-bold">({stats.total})</span>
                  </Button>
                  <Button
                    variant={filter === 'active' ? 'default' : 'outline'}
                    size="default"
                    onClick={() => setFilter('active')}
                    className={`rounded-xl font-semibold px-4 md:px-6 transition-all duration-300 ${
                      filter === 'active' 
                        ? 'bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 shadow-lg shadow-green-500/30' 
                        : 'hover:bg-green-50 hover:text-green-700 hover:border-green-300'
                    }`}
                  >
                    Active <span className="ml-1.5 font-bold">({stats.active})</span>
                  </Button>
                  <Button
                    variant={filter === 'blocked' ? 'default' : 'outline'}
                    size="default"
                    onClick={() => setFilter('blocked')}
                    className={`rounded-xl font-semibold px-4 md:px-6 transition-all duration-300 ${
                      filter === 'blocked' 
                        ? 'bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 shadow-lg shadow-red-500/30' 
                        : 'hover:bg-red-50 hover:text-red-700 hover:border-red-300'
                    }`}
                  >
                    Blocked <span className="ml-1.5 font-bold">({stats.blocked})</span>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Patients List */}
        <Card className="medical-card">
          <CardHeader>
            <CardTitle>Registered Patients</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-12">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
                <p className="text-muted-foreground mt-4">Loading patients...</p>
              </div>
            ) : filteredPatients.length === 0 ? (
              <div className="text-center py-12">
                <Users className="h-16 w-16 mx-auto text-muted-foreground/30 mb-4" />
                <p className="text-muted-foreground text-lg">No patients found</p>
                <p className="text-sm text-muted-foreground mt-2">
                  {searchTerm ? 'Try adjusting your search' : 'No patients registered yet'}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <AnimatePresence>
                  {filteredPatients.map((patient, index) => (
                    <motion.div
                      key={patient._id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -20 }}
                      transition={{ delay: index * 0.05 }}
                      whileHover={{ scale: 1.01, transition: { duration: 0.2 } }}
                      className="group relative border-0 rounded-2xl p-3 md:p-4 hover:shadow-xl shadow-md transition-all duration-300 bg-gradient-to-br from-white via-blue-50/30 to-purple-50/30 overflow-hidden backdrop-blur-sm"
                    >
                      {/* Animated gradient background */}
                      <div className="absolute inset-0 bg-gradient-to-r from-blue-500/0 via-purple-500/5 to-cyan-500/0 opacity-0 group-hover:opacity-100 transition-all duration-500" />
                      <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent rounded-2xl" />
                      
                      {/* Shimmer effect on hover */}
                      <div className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000 bg-gradient-to-r from-transparent via-white/10 to-transparent" />
                      
                      <div className="relative flex flex-col gap-3">
                        {/* Patient Info */}
                        <div className="flex items-start gap-3 md:gap-4">
                          <div className="relative flex-shrink-0">
                            <div className="absolute inset-0 bg-gradient-to-br from-primary/30 to-secondary/30 rounded-2xl blur-xl opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
                            <Avatar className="relative h-14 w-14 sm:h-16 sm:w-16 md:h-18 md:w-18 border-3 border-white shadow-lg ring-2 ring-primary/10 group-hover:ring-primary/40 group-hover:scale-105 transition-all duration-300">
                              <AvatarImage src={patient.avatar} className="object-cover" />
                              <AvatarFallback className="text-lg sm:text-xl md:text-2xl font-bold bg-gradient-to-br from-blue-600 via-purple-600 to-cyan-600 text-white">
                                {patient.name.charAt(0)}
                              </AvatarFallback>
                            </Avatar>
                            {/* Online indicator */}
                            <div className="absolute -bottom-0.5 -right-0.5 h-3 w-3 sm:h-3.5 sm:w-3.5 bg-green-500 border-2 border-white rounded-full"></div>
                          </div>
                          
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2 mb-1.5">
                              <h3 className="font-bold text-sm sm:text-base md:text-lg lg:text-xl truncate bg-gradient-to-r from-slate-900 to-slate-700 bg-clip-text text-transparent group-hover:from-primary group-hover:to-secondary transition-all duration-300">
                                {patient.name}
                              </h3>
                              <div className="flex-shrink-0">
                                {getStatusBadge(patient)}
                              </div>
                            </div>
                            
                            <div className="space-y-1.5 text-sm">
                              <div className="flex items-center gap-2 text-muted-foreground bg-slate-50 rounded-md px-2 py-1.5 group-hover:bg-blue-50/50 transition-colors">
                                <div className="bg-gradient-to-br from-blue-500 to-blue-600 p-1 rounded-md flex-shrink-0">
                                  <Mail className="h-3 w-3 text-white" />
                                </div>
                                <span className="truncate text-xs sm:text-sm font-medium">{patient.email}</span>
                              </div>
                              
                              <div className="flex flex-wrap items-center gap-1.5">
                                {patient.phone && (
                                  <div className="flex items-center gap-1 bg-gradient-to-r from-green-50 to-emerald-50 rounded-md px-2 py-1">
                                    <Phone className="h-3 w-3 text-green-600" />
                                    <span className="font-semibold text-green-700 text-xs">{patient.phone}</span>
                                  </div>
                                )}
                                <div className="flex items-center gap-1 bg-gradient-to-r from-purple-50 to-pink-50 rounded-md px-2 py-1">
                                  <Calendar className="h-3 w-3 text-purple-600" />
                                  <span className="font-semibold text-purple-700 text-xs">Joined {new Date(patient.createdAt).toLocaleDateString()}</span>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Action Buttons - Always Horizontal */}
                        <div className="flex flex-wrap items-center justify-end gap-1.5 pt-2 border-t border-slate-200/50">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleViewDetails(patient)}
                            className="group/btn h-7 border border-blue-200 bg-gradient-to-r from-blue-50 to-cyan-50 hover:from-blue-100 hover:to-cyan-100 hover:border-blue-400 text-blue-700 hover:text-blue-800 transition-all duration-300 rounded-lg font-medium shadow-sm hover:shadow-md flex-shrink-0 px-2.5 text-xs"
                          >
                            <Eye className="h-3 w-3 mr-1 group-hover/btn:scale-110 transition-transform" />
                            <span>View</span>
                          </Button>

                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleBlock(patient._id, patient.isBlocked ?? false)}
                            className={`h-7 border transition-all duration-300 rounded-lg font-medium shadow-sm hover:shadow-md flex-shrink-0 px-2.5 text-xs ${
                              (patient.isBlocked ?? false)
                                ? 'border-green-200 bg-gradient-to-r from-green-50 to-emerald-50 hover:from-green-100 hover:to-emerald-100 text-green-700 hover:text-green-800 hover:border-green-400'
                                : 'border-yellow-200 bg-gradient-to-r from-yellow-50 to-orange-50 hover:from-yellow-100 hover:to-orange-100 text-yellow-700 hover:text-yellow-800 hover:border-yellow-400'
                            }`}
                          >
                            <Ban className="h-3 w-3 mr-1" />
                            <span>{(patient.isBlocked ?? false) ? 'Unblock' : 'Block'}</span>
                          </Button>

                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleRemove(patient._id)}
                            className="h-7 border border-red-200 bg-gradient-to-r from-red-50 to-rose-50 hover:from-red-100 hover:to-rose-100 hover:border-red-400 text-red-700 hover:text-red-800 transition-all duration-300 rounded-lg font-medium shadow-sm hover:shadow-md flex-shrink-0 px-2.5 text-xs"
                          >
                            <Trash2 className="h-3 w-3 mr-1" />
                            <span>Remove</span>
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
      </div>

      {/* View Patient Details Dialog */}
      <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
        <DialogContent className="sm:max-w-3xl max-h-[92vh] overflow-hidden p-0 gap-0 flex flex-col">
          {selectedPatient && (
            <>
              {/* Header with gradient background */}
              <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white p-4 sm:p-5 flex-shrink-0">
                <div className="flex items-start gap-3 sm:gap-4">
                  <Avatar className="h-16 w-16 sm:h-20 sm:w-20 border-4 border-white shadow-xl flex-shrink-0">
                    <AvatarImage src={selectedPatient.avatar} />
                    <AvatarFallback className="text-2xl sm:text-3xl bg-white text-blue-600">
                      {selectedPatient.name.charAt(0)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <h2 className="text-xl sm:text-2xl font-bold mb-1 truncate">{selectedPatient.name}</h2>
                    <p className="text-blue-100 text-sm sm:text-base mb-2">Patient</p>
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      {getStatusBadge(selectedPatient)}
                      {selectedPatient.dateOfBirth && (
                        <Badge variant="secondary" className="bg-white/20 text-white border-white/30 text-xs">
                          <Calendar className="h-3 w-3 mr-1" />
                          {(() => {
                            const dob = new Date(selectedPatient.dateOfBirth);
                            const today = new Date();
                            let age = today.getFullYear() - dob.getFullYear();
                            const monthDiff = today.getMonth() - dob.getMonth();
                            if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
                              age--;
                            }
                            return `${age}y`;
                          })()}
                        </Badge>
                      )}
                      <Badge variant="secondary" className="bg-white/20 text-white border-white/30 text-xs">
                        <Clock className="h-3 w-3 mr-1" />
                        {new Date(selectedPatient.createdAt).toLocaleDateString('en-US', { 
                          month: 'short', 
                          year: 'numeric'
                        })}
                      </Badge>
                    </div>
                  </div>
                </div>
              </div>

              {/* Scrollable content */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-5 min-h-0">
                <div className="space-y-3 sm:space-y-4 pb-2">
                  {/* Contact Information */}
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base sm:text-lg flex items-center gap-2">
                        <Mail className="h-4 w-4 sm:h-5 sm:w-5 text-blue-600" />
                        Contact Information
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-0">
                      <div className="grid sm:grid-cols-2 gap-3 sm:gap-4">
                        <div className="flex items-start gap-2 sm:gap-3">
                          <div className="p-1.5 sm:p-2 bg-blue-50 rounded-lg flex-shrink-0">
                            <Mail className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-blue-600" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs text-muted-foreground mb-0.5">Email Address</p>
                            <p className="text-xs sm:text-sm font-medium break-all">{selectedPatient.email}</p>
                          </div>
                        </div>
                        {selectedPatient.phone && (
                          <div className="flex items-start gap-2 sm:gap-3">
                            <div className="p-1.5 sm:p-2 bg-green-50 rounded-lg flex-shrink-0">
                              <Phone className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-green-600" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs text-muted-foreground mb-0.5">Phone Number</p>
                              <p className="text-xs sm:text-sm font-medium">{selectedPatient.phone}</p>
                            </div>
                          </div>
                        )}
                        {selectedPatient.address && (
                          <div className="flex items-start gap-2 sm:gap-3 sm:col-span-2">
                            <div className="p-1.5 sm:p-2 bg-purple-50 rounded-lg flex-shrink-0">
                              <MapPin className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-purple-600" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-muted-foreground mb-0.5">Address</p>
                              <p className="text-xs sm:text-sm font-medium break-words">{selectedPatient.address}</p>
                            </div>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>

                  {/* Personal Details */}
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base sm:text-lg flex items-center gap-2">
                        <User className="h-4 w-4 sm:h-5 sm:w-5 text-purple-600" />
                        Personal Details
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-0">
                      <div className="grid sm:grid-cols-2 gap-3 sm:gap-4">
                        {selectedPatient.dateOfBirth && (
                          <>
                            <div className="flex items-start gap-2 sm:gap-3">
                              <div className="p-1.5 sm:p-2 bg-blue-50 rounded-lg flex-shrink-0">
                                <Calendar className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-blue-600" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs text-muted-foreground mb-0.5">Date of Birth</p>
                                <p className="text-xs sm:text-sm font-medium">
                                  {new Date(selectedPatient.dateOfBirth).toLocaleDateString('en-US', {
                                    month: 'long',
                                    day: 'numeric',
                                    year: 'numeric'
                                  })}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-start gap-2 sm:gap-3">
                              <div className="p-1.5 sm:p-2 bg-orange-50 rounded-lg flex-shrink-0">
                                <User className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-orange-600" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs text-muted-foreground mb-0.5">Age</p>
                                <p className="text-xs sm:text-sm font-medium">
                                  {(() => {
                                    const dob = new Date(selectedPatient.dateOfBirth);
                                    const today = new Date();
                                    let age = today.getFullYear() - dob.getFullYear();
                                    const monthDiff = today.getMonth() - dob.getMonth();
                                    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
                                      age--;
                                    }
                                    return `${age} years old`;
                                  })()}
                                </p>
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    </CardContent>
                  </Card>

                  {/* Account Status */}
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base sm:text-lg flex items-center gap-2">
                        <Shield className="h-4 w-4 sm:h-5 sm:w-5 text-slate-600" />
                        Account Status
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-0">
                      <div className="grid sm:grid-cols-2 gap-2 sm:gap-3">
                        <div className="flex items-center justify-between p-2 sm:p-3 bg-slate-50 rounded-lg">
                          <span className="text-xs sm:text-sm text-muted-foreground">Status</span>
                          <Badge variant={selectedPatient.isBlocked ? "destructive" : "default"} className="text-xs">
                            {selectedPatient.isBlocked ? 'Blocked' : 'Active'}
                          </Badge>
                        </div>
                        <div className="flex items-center justify-between p-2 sm:p-3 bg-slate-50 rounded-lg">
                          <span className="text-xs sm:text-sm text-muted-foreground">Joined</span>
                          <span className="text-xs sm:text-sm font-medium">
                            {new Date(selectedPatient.createdAt).toLocaleDateString('en-US', { 
                              month: 'short', 
                              day: 'numeric',
                              year: '2-digit'
                            })}
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Block Patient Modal */}
      <ActionReasonModal
        isOpen={isBlockModalOpen}
        onClose={() => setIsBlockModalOpen(false)}
        onConfirm={handleBlockConfirm}
        action="block"
        doctorName={actionTargetPatient?.name || ''}
        doctorEmail={actionTargetPatient?.email || ''}
        userType="patient"
      />

      {/* Remove Patient Modal */}
      <ActionReasonModal
        isOpen={isRemoveModalOpen}
        onClose={() => setIsRemoveModalOpen(false)}
        onConfirm={handleRemoveConfirm}
        action="remove"
        doctorName={actionTargetPatient?.name || ''}
        doctorEmail={actionTargetPatient?.email || ''}
        userType="patient"
      />
    </div>
  );
};

export default PatientManagement;

