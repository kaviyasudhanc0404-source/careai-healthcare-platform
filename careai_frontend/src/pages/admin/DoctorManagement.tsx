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
import DoctorReviewModal from '@/components/DoctorReviewModal';
import { toast } from 'sonner';
import {
  ArrowLeft,
  Search,
  Filter,
  CheckCircle,
  Eye,
  Ban,
  Trash2,
  User,
  Mail,
  Phone,
  MapPin,
  Calendar,
  Star,
  Stethoscope,
  Clock,
  Award,
  AlertTriangle,
  Shield
} from 'lucide-react';
import { apiFetch } from '@/lib/api';

interface Doctor {
  _id: string;
  id: string;
  name: string;
  email: string;
  avatar?: string;
  specialization?: string;
  experience?: number;
  rating: number;
  fee?: number;
  isApproved?: boolean;
  isBlocked?: boolean;
  profileCompleted?: boolean;
  createdAt?: string;
  phone?: string;
  address?: string;
  bio?: string;
  education?: string;
  certifications?: string[];
  languages?: string[];
  consultationTypes?: string[];
  maxPatientsPerDay?: number;
  availability?: Array<{
    day: string;
    enabled: boolean;
    start: string;
    end: string;
  }>;
  dateOfBirth?: string;
  gender?: string;
  upiId?: string;
  totalReviews?: number;
  user?: {
    _id?: string;
    name: string;
    email: string;
  };
}

const DoctorManagement: React.FC = () => {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [filteredDoctors, setFilteredDoctors] = useState<Doctor[]>([]);
  const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false);
  const [filter, setFilter] = useState<'all' | 'approved' | 'pending' | 'blocked'>('all');
  const [loading, setLoading] = useState(true);
  
  // Modal states for block, remove, and review actions
  const [isBlockModalOpen, setIsBlockModalOpen] = useState(false);
  const [isRemoveModalOpen, setIsRemoveModalOpen] = useState(false);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [actionTargetDoctor, setActionTargetDoctor] = useState<Doctor | null>(null);

  // Mark page as viewed to clear badge
  useEffect(() => {
    localStorage.setItem('admin_lastViewed_doctors', new Date().toISOString());
  }, []);

  useEffect(() => {
    fetchDoctors();
  }, []);

  useEffect(() => {
    filterDoctors();
  }, [searchTerm, filter, doctors]);

  const fetchDoctors = async () => {
    try {
      setLoading(true);
      // Add timestamp to prevent caching
      const response = await apiFetch<{ doctors: Doctor[] }>(`/api/admin/doctors?t=${Date.now()}`);
      const doctorsWithDefaults = (response.doctors || []).map(d => ({
        ...d,
        _id: d.id || d._id,
        isApproved: d.isApproved ?? false,
        isBlocked: d.isBlocked ?? false,
        profileCompleted: d.profileCompleted ?? false,
        createdAt: d.createdAt || new Date().toISOString()
      }));
      setDoctors(doctorsWithDefaults);
    } catch (error) {
      toast.error('Failed to fetch doctors');
      setDoctors([]);
    } finally {
      setLoading(false);
    }
  };

  const filterDoctors = () => {
    let filtered = doctors;

    // Apply search filter
    if (searchTerm) {
      filtered = filtered.filter(doctor =>
        doctor.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        doctor.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (doctor.specialization && doctor.specialization.toLowerCase().includes(searchTerm.toLowerCase()))
      );
    }

    // Apply status filter
    if (filter === 'approved') {
      filtered = filtered.filter(d => d.isApproved && !d.isBlocked);
    } else if (filter === 'pending') {
      filtered = filtered.filter(d => !d.isApproved);
    } else if (filter === 'blocked') {
      filtered = filtered.filter(d => d.isBlocked);
    }

    setFilteredDoctors(filtered);
  };

  const handleApprove = async (doctorId: string) => {
    const doctor = doctors.find(d => d._id === doctorId);
    if (!doctor) return;

    // Open review modal instead of direct approval
    setActionTargetDoctor(doctor);
    setIsReviewModalOpen(true);
  };

  const handleReviewSubmit = async (approved: boolean, reason: string) => {
    if (!actionTargetDoctor) return;

    try {
      // The backend emails and notifies the doctor
      await apiFetch(`/api/admin/doctors/${actionTargetDoctor._id}/approve`, { 
        method: 'PUT',
        body: JSON.stringify({ approved, reason })
      });

      toast.success(`Doctor ${approved ? 'approved' : 'disapproved'} successfully! Email and notification sent.`);
      fetchDoctors();
    } catch (error: any) {
      console.error('Approval error:', error);
      toast.error(`Failed to ${approved ? 'approve' : 'disapprove'} doctor: ${error.message || 'Unknown error'}`);
    }
  };

  const handleBlock = async (doctorId: string, currentlyBlocked: boolean | undefined) => {
    const doctor = doctors.find(d => d._id === doctorId);
    if (!doctor) return;

    const isCurrentlyBlocked = currentlyBlocked ?? false;
    
    // If unblocking, do it directly without modal
    if (isCurrentlyBlocked) {
      try {
        await apiFetch(`/api/admin/doctors/${doctorId}/block`, { 
          method: 'PUT',
          body: JSON.stringify({ blocked: false })
        });
        toast.success('Doctor unblocked successfully');
        fetchDoctors();
      } catch (error: any) {
        console.error('Unblock error:', error);
        toast.error(`Failed to unblock doctor: ${error.message || 'Unknown error'}`);
      }
    } else {
      // If blocking, open modal to get reason
      setActionTargetDoctor(doctor);
      setIsBlockModalOpen(true);
    }
  };

  const handleBlockConfirm = async (reason: string) => {
    if (!actionTargetDoctor) return;

    try {
      await apiFetch(`/api/admin/doctors/${actionTargetDoctor._id}/block`, { 
        method: 'PUT',
        body: JSON.stringify({ blocked: true, reason })
      });
      toast.success('Doctor blocked successfully and notification email sent');
      fetchDoctors();
    } catch (error: any) {
      console.error('Block error:', error);
      toast.error(`Failed to block doctor: ${error.message || 'Unknown error'}`);
      throw error;
    }
  };

  const handleRemove = async (doctorId: string) => {
    const doctor = doctors.find(d => d._id === doctorId);
    if (!doctor) return;

    setActionTargetDoctor(doctor);
    setIsRemoveModalOpen(true);
  };

  const handleRemoveConfirm = async (reason: string) => {
    if (!actionTargetDoctor) return;

    try {
      await apiFetch(`/api/admin/doctors/${actionTargetDoctor._id}`, { 
        method: 'DELETE',
        body: JSON.stringify({ reason })
      });
      toast.success('Doctor removed successfully and notification email sent');
      fetchDoctors();
    } catch (error) {
      toast.error('Failed to remove doctor');
      throw error;
    }
  };

  const handleViewDetails = (doctor: Doctor) => {
    setSelectedDoctor(doctor);
    setIsViewDialogOpen(true);
  };

  const getStatusBadge = (doctor: Doctor) => {
    if (doctor.isBlocked ?? false) {
      return <Badge variant="destructive" className="flex items-center gap-1"><Ban className="h-3 w-3" />Blocked</Badge>;
    }
    if (!(doctor.isApproved ?? false)) {
      if (doctor.profileCompleted) {
        return <Badge variant="secondary" className="flex items-center gap-1 bg-yellow-100 text-yellow-800"><Clock className="h-3 w-3" />Pending Approval</Badge>;
      } else {
        return <Badge variant="outline" className="flex items-center gap-1 text-orange-600 border-orange-600"><AlertTriangle className="h-3 w-3" />Profile Incomplete</Badge>;
      }
    }
    return <Badge className="bg-green-500 flex items-center gap-1"><CheckCircle className="h-3 w-3" />Approved</Badge>;
  };

  const stats = {
    total: doctors.length,
    approved: doctors.filter(d => d.isApproved && !d.isBlocked).length,
    pending: doctors.filter(d => !d.isApproved).length,
    blocked: doctors.filter(d => d.isBlocked).length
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
                    <Stethoscope className="h-6 w-6 text-white" />
                  </div>
                  <div>
                    <h1 className="text-2xl md:text-3xl font-bold text-foreground">Doctor Management</h1>
                    <p className="text-sm text-muted-foreground">Manage, approve, and monitor doctors</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      <div className="container-medical py-8">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6 mb-8">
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
                    <p className="text-xs md:text-sm font-medium text-blue-600/70">Total Doctors</p>
                    <p className="text-3xl md:text-4xl font-bold text-blue-700">{stats.total}</p>
                    <p className="text-xs text-muted-foreground">All registered</p>
                  </div>
                  <div className="relative">
                    <div className="absolute inset-0 bg-blue-500/20 blur-xl rounded-full"></div>
                    <div className="relative bg-gradient-to-br from-blue-500 to-blue-600 p-4 rounded-2xl shadow-lg">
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
            transition={{ delay: 0.2 }}
            whileHover={{ y: -4, transition: { duration: 0.2 } }}
          >
            <Card className="medical-card overflow-hidden border-0 shadow-lg hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-green-50 via-white to-green-50/30">
              <CardContent className="p-5 md:p-6">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <p className="text-xs md:text-sm font-medium text-green-600/70">Approved</p>
                    <p className="text-3xl md:text-4xl font-bold text-green-700">{stats.approved}</p>
                    <p className="text-xs text-muted-foreground">Active doctors</p>
                  </div>
                  <div className="relative">
                    <div className="absolute inset-0 bg-green-500/20 blur-xl rounded-full"></div>
                    <div className="relative bg-gradient-to-br from-green-500 to-green-600 p-4 rounded-2xl shadow-lg">
                      <CheckCircle className="h-7 w-7 md:h-8 md:w-8 text-white" />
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
            <Card className="medical-card overflow-hidden border-0 shadow-lg hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-yellow-50 via-white to-yellow-50/30">
              <CardContent className="p-5 md:p-6">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <p className="text-xs md:text-sm font-medium text-yellow-600/70">Pending</p>
                    <p className="text-3xl md:text-4xl font-bold text-yellow-700">{stats.pending}</p>
                    <p className="text-xs text-muted-foreground">Awaiting review</p>
                  </div>
                  <div className="relative">
                    <div className="absolute inset-0 bg-yellow-500/20 blur-xl rounded-full"></div>
                    <div className="relative bg-gradient-to-br from-yellow-500 to-yellow-600 p-4 rounded-2xl shadow-lg">
                      <Clock className="h-7 w-7 md:h-8 md:w-8 text-white" />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, y: 20 }} 
            animate={{ opacity: 1, y: 0 }} 
            transition={{ delay: 0.4 }}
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
          transition={{ delay: 0.5 }}
        >
          <Card className="medical-card mb-6 border-0 shadow-lg overflow-hidden">
            <CardContent className="p-4 md:p-6">
              <div className="flex flex-col lg:flex-row gap-4">
                <div className="relative flex-1">
                  <div className="absolute left-4 top-1/2 -translate-y-1/2">
                    <Search className="h-5 w-5 text-primary/40" />
                  </div>
                  <Input
                    placeholder="Search by name, email, or specialization..."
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
                    <Filter className="h-4 w-4 mr-2" />
                    All <span className="ml-1.5 font-bold">({stats.total})</span>
                  </Button>
                  <Button
                    variant={filter === 'approved' ? 'default' : 'outline'}
                    size="default"
                    onClick={() => setFilter('approved')}
                    className={`rounded-xl font-semibold px-4 md:px-6 transition-all duration-300 ${
                      filter === 'approved' 
                        ? 'bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 shadow-lg shadow-green-500/30' 
                        : 'hover:bg-green-50 hover:text-green-700 hover:border-green-300'
                    }`}
                  >
                    <CheckCircle className="h-4 w-4 mr-2" />
                    Approved <span className="ml-1.5 font-bold">({stats.approved})</span>
                  </Button>
                  <Button
                    variant={filter === 'pending' ? 'default' : 'outline'}
                    size="default"
                    onClick={() => setFilter('pending')}
                    className={`rounded-xl font-semibold px-4 md:px-6 transition-all duration-300 ${
                      filter === 'pending' 
                        ? 'bg-gradient-to-r from-yellow-600 to-orange-600 hover:from-yellow-700 hover:to-orange-700 shadow-lg shadow-yellow-500/30' 
                        : 'hover:bg-yellow-50 hover:text-yellow-700 hover:border-yellow-300'
                    }`}
                  >
                    <Clock className="h-4 w-4 mr-2" />
                    Pending <span className="ml-1.5 font-bold">({stats.pending})</span>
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
                    <Ban className="h-4 w-4 mr-2" />
                    Blocked <span className="ml-1.5 font-bold">({stats.blocked})</span>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Doctors List */}
        <Card className="medical-card">
          <CardHeader>
            <CardTitle>Registered Doctors</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-12">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
                <p className="text-muted-foreground mt-4">Loading doctors...</p>
              </div>
            ) : filteredDoctors.length === 0 ? (
              <div className="text-center py-12">
                <Stethoscope className="h-16 w-16 mx-auto text-muted-foreground/30 mb-4" />
                <p className="text-muted-foreground text-lg">No doctors found</p>
                <p className="text-sm text-muted-foreground mt-2">
                  {searchTerm ? 'Try adjusting your search' : 'No doctors registered yet'}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <AnimatePresence>
                  {filteredDoctors.map((doctor, index) => (
                    <motion.div
                      key={doctor._id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -20 }}
                      transition={{ delay: index * 0.05 }}
                      whileHover={{ scale: 1.01, transition: { duration: 0.2 } }}
                      className="group relative border-0 rounded-2xl p-3 md:px-4 md:py-3 hover:shadow-xl shadow-md transition-all duration-300 bg-gradient-to-br from-white via-blue-50/30 to-purple-50/30 overflow-hidden backdrop-blur-sm"
                    >
                      {/* Animated gradient background */}
                      <div className="absolute inset-0 bg-gradient-to-r from-blue-500/0 via-purple-500/5 to-cyan-500/0 opacity-0 group-hover:opacity-100 transition-all duration-500" />
                      <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent rounded-3xl" />
                      
                      {/* Shimmer effect on hover */}
                      <div className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000 bg-gradient-to-r from-transparent via-white/10 to-transparent" />
                      
                      <div className="relative flex flex-col gap-3">
                        {/* Doctor Info Section */}
                        <div className="flex items-start gap-2 md:gap-3">
                          <div className="relative flex-shrink-0">
                            <div className="absolute inset-0 bg-gradient-to-br from-primary/30 to-secondary/30 rounded-2xl blur-xl opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
                            <Avatar className="relative h-12 w-12 sm:h-14 sm:w-14 md:h-16 md:w-16 border-3 border-white shadow-lg ring-2 ring-primary/10 group-hover:ring-primary/40 group-hover:scale-105 transition-all duration-300">
                              <AvatarImage src={doctor.avatar} className="object-cover" />
                              <AvatarFallback className="text-base sm:text-lg md:text-xl font-bold bg-gradient-to-br from-blue-600 via-purple-600 to-cyan-600 text-white">
                                {doctor.name.charAt(0)}
                              </AvatarFallback>
                            </Avatar>
                            {/* Online indicator */}
                            <div className="absolute -bottom-0.5 -right-0.5 h-3 w-3 sm:h-3.5 sm:w-3.5 bg-green-500 border-2 border-white rounded-full"></div>
                          </div>
                          
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2 mb-1.5">
                              <div className="flex-1 min-w-0">
                                <h3 className="font-bold text-sm sm:text-base md:text-lg lg:text-xl truncate bg-gradient-to-r from-slate-900 to-slate-700 bg-clip-text text-transparent group-hover:from-primary group-hover:to-secondary transition-all duration-300">
                                  {doctor.name}
                                </h3>
                                <div className="flex items-center gap-1.5 mt-0.5">
                                  <div className="bg-gradient-to-r from-primary/10 to-secondary/10 rounded-md px-2 py-0.5">
                                    <p className="text-xs sm:text-sm font-semibold text-primary flex items-center gap-1 sm:gap-1.5">
                                      <Stethoscope className="h-3 w-3 sm:h-3.5 sm:w-3.5 md:h-4 md:w-4" />
                                      <span className="truncate">{doctor.specialization || 'Not specified'}</span>
                                    </p>
                                  </div>
                                </div>
                              </div>
                              <div className="flex-shrink-0">
                                {getStatusBadge(doctor)}
                              </div>
                            </div>
                            
                            <div className="space-y-1.5 text-sm">
                              <div className="flex items-center gap-1.5 text-muted-foreground bg-slate-50 rounded-md px-2 py-1.5 group-hover:bg-blue-50/50 transition-colors">
                                <div className="bg-gradient-to-br from-blue-500 to-blue-600 p-1 rounded-md flex-shrink-0">
                                  <Mail className="h-3 w-3 text-white" />
                                </div>
                                <span className="truncate text-xs sm:text-sm font-medium">{doctor.email}</span>
                              </div>
                              
                              <div className="flex flex-wrap items-center gap-1.5">
                                <div className="flex items-center gap-1 bg-gradient-to-r from-blue-50 to-cyan-50 rounded-md px-1.5 py-1">
                                  <Award className="h-3 w-3 text-blue-600" />
                                  <span className="font-semibold text-blue-700 text-xs">{doctor.experience || 0} years</span>
                                </div>
                                <div className="flex items-center gap-1 bg-gradient-to-r from-yellow-50 to-orange-50 rounded-md px-1.5 py-1">
                                  <Star className="h-3 w-3 fill-yellow-500 text-yellow-500" />
                                  <span className="font-semibold text-yellow-700 text-xs">{doctor.rating?.toFixed(1) || '0.0'}</span>
                                </div>
                                <div className="flex items-center gap-1 bg-gradient-to-r from-green-50 to-emerald-50 rounded-md px-1.5 py-1">
                                  <span className="text-sm font-bold text-green-600">₹</span>
                                  <span className="font-semibold text-green-700 text-xs">{doctor.fee || 0}</span>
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
                            onClick={() => handleViewDetails(doctor)}
                            className="group/btn h-7 border border-blue-200 bg-gradient-to-r from-blue-50 to-cyan-50 hover:from-blue-100 hover:to-cyan-100 hover:border-blue-400 text-blue-700 hover:text-blue-800 transition-all duration-300 rounded-lg font-medium shadow-sm hover:shadow-md flex-shrink-0 px-2 text-xs"
                          >
                            <Eye className="h-3 w-3 mr-1 group-hover/btn:scale-110 transition-transform" />
                            <span>View Details</span>
                          </Button>

                          {!doctor.isApproved && doctor.profileCompleted && (
                            <Button
                              variant="default"
                              size="sm"
                              onClick={() => handleApprove(doctor._id)}
                              className="h-7 bg-gradient-to-r from-green-600 via-emerald-600 to-green-600 hover:from-green-700 hover:via-emerald-700 hover:to-green-700 border-0 shadow-md shadow-green-500/30 hover:shadow-lg hover:shadow-green-500/40 transition-all duration-300 rounded-lg font-medium flex-shrink-0 px-2 text-xs"
                              title="Review and approve/disapprove this doctor's profile"
                            >
                              <CheckCircle className="h-3 w-3 mr-1" />
                              <span className="hidden xs:inline">Review Profile</span>
                              <span className="xs:hidden">Review</span>
                            </Button>
                          )}
                          
                          {!doctor.isApproved && !doctor.profileCompleted && (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled
                              className="h-7 border border-orange-300 bg-orange-50 text-orange-600 cursor-not-allowed opacity-70 rounded-lg font-medium flex-shrink-0 px-2 text-xs"
                              title="Doctor must complete profile before approval"
                            >
                              <AlertTriangle className="h-3 w-3 mr-1" />
                              <span>Incomplete</span>
                            </Button>
                          )}

                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleBlock(doctor._id, doctor.isBlocked ?? false)}
                            className={`h-7 border transition-all duration-300 rounded-lg font-medium shadow-sm hover:shadow-md flex-shrink-0 px-2 text-xs ${
                              (doctor.isBlocked ?? false)
                                ? 'border-green-200 bg-gradient-to-r from-green-50 to-emerald-50 hover:from-green-100 hover:to-emerald-100 text-green-700 hover:text-green-800 hover:border-green-400'
                                : 'border-yellow-200 bg-gradient-to-r from-yellow-50 to-orange-50 hover:from-yellow-100 hover:to-orange-100 text-yellow-700 hover:text-yellow-800 hover:border-yellow-400'
                            }`}
                          >
                            <Ban className="h-3 w-3 mr-1" />
                            <span>{(doctor.isBlocked ?? false) ? 'Unblock' : 'Block'}</span>
                          </Button>

                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleRemove(doctor._id)}
                            className="h-7 border border-red-200 bg-gradient-to-r from-red-50 to-rose-50 hover:from-red-100 hover:to-rose-100 hover:border-red-400 text-red-700 hover:text-red-800 transition-all duration-300 rounded-lg font-medium shadow-sm hover:shadow-md flex-shrink-0 px-2 text-xs"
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

      {/* View Doctor Details Dialog */}
      <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
        <DialogContent className="sm:max-w-3xl max-h-[92vh] overflow-hidden p-0 gap-0 flex flex-col">
          {selectedDoctor && (
            <>
              {/* Header with gradient background */}
              <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white p-4 sm:p-5 flex-shrink-0">
                <div className="flex items-start gap-3 sm:gap-4">
                  <Avatar className="h-16 w-16 sm:h-20 sm:w-20 border-4 border-white shadow-xl flex-shrink-0">
                    <AvatarImage src={selectedDoctor.avatar} />
                    <AvatarFallback className="text-2xl sm:text-3xl bg-white text-blue-600">
                      {selectedDoctor.name.charAt(0)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <h2 className="text-xl sm:text-2xl font-bold mb-1 truncate">{selectedDoctor.name}</h2>
                    <p className="text-blue-100 text-sm sm:text-base mb-2">{selectedDoctor.specialization || 'Specialist'}</p>
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      {getStatusBadge(selectedDoctor)}
                      <Badge variant="secondary" className="bg-white/20 text-white border-white/30 text-xs">
                        <Star className="h-3 w-3 mr-1 fill-yellow-300 text-yellow-300" />
                        {selectedDoctor.rating?.toFixed(1) || '0.0'}
                        {selectedDoctor.totalReviews !== undefined && selectedDoctor.totalReviews > 0 && (
                          <span className="ml-1 opacity-80">({selectedDoctor.totalReviews})</span>
                        )}
                      </Badge>
                      <Badge variant="secondary" className="bg-white/20 text-white border-white/30 text-xs">
                        <Award className="h-3 w-3 mr-1" />
                        {selectedDoctor.experience || 0}y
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
                            <p className="text-xs sm:text-sm font-medium break-all">{selectedDoctor.email}</p>
                          </div>
                        </div>
                        <div className="flex items-start gap-2 sm:gap-3">
                          <div className="p-1.5 sm:p-2 bg-green-50 rounded-lg flex-shrink-0">
                            <Phone className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-green-600" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs text-muted-foreground mb-0.5">Phone Number</p>
                            <p className="text-xs sm:text-sm font-medium">{selectedDoctor.phone || 'Not provided'}</p>
                          </div>
                        </div>
                        <div className="flex items-start gap-2 sm:gap-3 sm:col-span-2">
                          <div className="p-1.5 sm:p-2 bg-purple-50 rounded-lg flex-shrink-0">
                            <MapPin className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-purple-600" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-muted-foreground mb-0.5">Address</p>
                            <p className="text-xs sm:text-sm font-medium break-words">{selectedDoctor.address || 'Not provided'}</p>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Professional Details */}
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base sm:text-lg flex items-center gap-2">
                        <Stethoscope className="h-4 w-4 sm:h-5 sm:w-5 text-purple-600" />
                        Professional Details
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-0">
                      <div className="grid sm:grid-cols-2 gap-3 sm:gap-4">
                        <div className="flex items-start gap-2 sm:gap-3">
                          <div className="p-1.5 sm:p-2 bg-purple-50 rounded-lg flex-shrink-0">
                            <Stethoscope className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-purple-600" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs text-muted-foreground mb-0.5">Specialization</p>
                            <p className="text-xs sm:text-sm font-medium">{selectedDoctor.specialization || 'Not provided'}</p>
                          </div>
                        </div>
                        <div className="flex items-start gap-2 sm:gap-3">
                          <div className="p-1.5 sm:p-2 bg-orange-50 rounded-lg flex-shrink-0">
                            <Award className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-orange-600" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs text-muted-foreground mb-0.5">Experience</p>
                            <p className="text-xs sm:text-sm font-medium">{selectedDoctor.experience || 0} years</p>
                          </div>
                        </div>
                        <div className="flex items-start gap-2 sm:gap-3">
                          <div className="p-1.5 sm:p-2 bg-green-50 rounded-lg flex-shrink-0">
                            <span className="text-xs sm:text-sm font-bold text-green-600">₹</span>
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs text-muted-foreground mb-0.5">Consultation Fee</p>
                            <p className="text-xs sm:text-sm font-medium">₹{selectedDoctor.fee || 0}</p>
                          </div>
                        </div>
                        <div className="flex items-start gap-2 sm:gap-3">
                          <div className="p-1.5 sm:p-2 bg-yellow-50 rounded-lg flex-shrink-0">
                            <Star className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-yellow-600 fill-yellow-600" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs text-muted-foreground mb-0.5">Rating</p>
                            <div className="flex items-center gap-2">
                              <p className="text-xs sm:text-sm font-medium">{selectedDoctor.rating?.toFixed(1) || '0.0'} / 5.0</p>
                              {selectedDoctor.totalReviews !== undefined && selectedDoctor.totalReviews > 0 && (
                                <Badge variant="secondary" className="text-xs bg-yellow-50 text-yellow-700">
                                  {selectedDoctor.totalReviews} {selectedDoctor.totalReviews === 1 ? 'review' : 'reviews'}
                                </Badge>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Bio */}
                  {selectedDoctor.bio && (
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-base sm:text-lg flex items-center gap-2">
                          <User className="h-4 w-4 sm:h-5 sm:w-5 text-blue-600" />
                          Bio
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="pt-0">
                        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">
                          {selectedDoctor.bio}
                        </p>
                      </CardContent>
                    </Card>
                  )}

                  {/* Personal Information */}
                  {(selectedDoctor.gender || selectedDoctor.dateOfBirth || selectedDoctor.upiId) && (
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-base sm:text-lg flex items-center gap-2">
                          <User className="h-4 w-4 sm:h-5 sm:w-5 text-slate-600" />
                          Personal Information
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="pt-0">
                        <div className="grid sm:grid-cols-2 gap-3 sm:gap-4">
                          {selectedDoctor.gender && (
                            <div className="flex items-start gap-2 sm:gap-3">
                              <div className="p-1.5 sm:p-2 bg-indigo-50 rounded-lg flex-shrink-0">
                                <User className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-indigo-600" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs text-muted-foreground mb-0.5">Gender</p>
                                <p className="text-xs sm:text-sm font-medium capitalize">{selectedDoctor.gender}</p>
                              </div>
                            </div>
                          )}
                          {selectedDoctor.dateOfBirth && (
                            <div className="flex items-start gap-2 sm:gap-3">
                              <div className="p-1.5 sm:p-2 bg-pink-50 rounded-lg flex-shrink-0">
                                <Calendar className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-pink-600" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs text-muted-foreground mb-0.5">Date of Birth</p>
                                <p className="text-xs sm:text-sm font-medium">
                                  {new Date(selectedDoctor.dateOfBirth).toLocaleDateString('en-US', { 
                                    month: 'long', 
                                    day: 'numeric',
                                    year: 'numeric'
                                  })}
                                </p>
                              </div>
                            </div>
                          )}
                          {selectedDoctor.upiId && (
                            <div className="flex items-start gap-2 sm:gap-3">
                              <div className="p-1.5 sm:p-2 bg-teal-50 rounded-lg flex-shrink-0">
                                <span className="text-xs sm:text-sm font-bold text-teal-600">₹</span>
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-xs text-muted-foreground mb-0.5">UPI ID</p>
                                <p className="text-xs sm:text-sm font-medium font-mono break-all">{selectedDoctor.upiId}</p>
                              </div>
                            </div>
                          )}
                          {selectedDoctor.dateOfBirth && (
                            <div className="flex items-start gap-2 sm:gap-3">
                              <div className="p-1.5 sm:p-2 bg-cyan-50 rounded-lg flex-shrink-0">
                                <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-cyan-600" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs text-muted-foreground mb-0.5">Age</p>
                                <p className="text-xs sm:text-sm font-medium">
                                  {(() => {
                                    const birthDate = new Date(selectedDoctor.dateOfBirth);
                                    const today = new Date();
                                    let age = today.getFullYear() - birthDate.getFullYear();
                                    const monthDiff = today.getMonth() - birthDate.getMonth();
                                    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
                                      age--;
                                    }
                                    return `${age} years`;
                                  })()}
                                </p>
                              </div>
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Education */}
                  {selectedDoctor.education && (
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-base sm:text-lg flex items-center gap-2">
                          <Award className="h-4 w-4 sm:h-5 sm:w-5 text-indigo-600" />
                          Education
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="pt-0">
                        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">
                          {selectedDoctor.education}
                        </p>
                      </CardContent>
                    </Card>
                  )}

                  {/* Certifications */}
                  {selectedDoctor.certifications && selectedDoctor.certifications.length > 0 && (
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-base sm:text-lg flex items-center gap-2">
                          <Shield className="h-4 w-4 sm:h-5 sm:w-5 text-green-600" />
                          Certifications
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="pt-0">
                        <div className="flex flex-wrap gap-1.5 sm:gap-2">
                          {selectedDoctor.certifications.map((cert, index) => (
                            <Badge key={index} variant="secondary" className="bg-green-50 text-green-700 border-green-200 text-xs">
                              {cert}
                            </Badge>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Languages */}
                  {selectedDoctor.languages && selectedDoctor.languages.length > 0 && (
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-base sm:text-lg flex items-center gap-2">
                          <span className="text-base sm:text-lg">🗣️</span>
                          Languages
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="pt-0">
                        <div className="flex flex-wrap gap-1.5 sm:gap-2">
                          {selectedDoctor.languages.map((lang, index) => (
                            <Badge key={index} variant="secondary" className="bg-blue-50 text-blue-700 border-blue-200 text-xs">
                              {lang}
                            </Badge>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Consultation Types */}
                  {selectedDoctor.consultationTypes && selectedDoctor.consultationTypes.length > 0 && (
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-base sm:text-lg flex items-center gap-2">
                          <span className="text-base sm:text-lg">💬</span>
                          Consultation Types
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="pt-0">
                        <div className="flex flex-wrap gap-1.5 sm:gap-2">
                          {selectedDoctor.consultationTypes.map((type, index) => (
                            <Badge 
                              key={index} 
                              variant="secondary" 
                              className={`text-xs ${
                                type === 'video' 
                                  ? 'bg-blue-50 text-blue-700 border-blue-200' 
                                  : 'bg-purple-50 text-purple-700 border-purple-200'
                              }`}
                            >
                              {type === 'video' ? '📹 Video Call' : '🏥 In-Person Visit'}
                            </Badge>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Patient Capacity */}
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base sm:text-lg flex items-center gap-2">
                        <User className="h-4 w-4 sm:h-5 sm:w-5 text-green-600" />  
                        Patient Capacity
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-0">
                      <div className="flex items-center gap-2 p-3 bg-green-50 rounded-lg">
                        <span className="text-2xl font-bold text-green-700">{selectedDoctor.maxPatientsPerDay || 8}</span>
                        <span className="text-sm text-green-600">patients per day (Fixed)</span>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Availability Schedule */}
                  {selectedDoctor.availability && selectedDoctor.availability.length > 0 && (
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-base sm:text-lg flex items-center gap-2">
                          <Calendar className="h-4 w-4 sm:h-5 sm:w-5 text-indigo-600" />
                          Weekly Availability
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="pt-0">
                        <div className="space-y-2">
                          {selectedDoctor.availability.map((schedule, index) => (
                            <div 
                              key={index} 
                              className={`flex items-center justify-between p-2 rounded-lg ${
                                schedule.enabled 
                                  ? 'bg-green-50 border border-green-200' 
                                  : 'bg-slate-50 border border-slate-200'
                              }`}
                            >
                              <span className={`text-xs sm:text-sm font-medium capitalize ${
                                schedule.enabled ? 'text-green-700' : 'text-slate-400'
                              }`}>
                                {schedule.day}
                              </span>
                              {schedule.enabled ? (
                                <div className="flex items-center gap-2 text-xs sm:text-sm">
                                  <Clock className="h-3 w-3 text-green-600" />
                                  <span className="text-green-700 font-medium">
                                    {schedule.start} - {schedule.end}
                                  </span>
                                </div>
                              ) : (
                                <Badge variant="secondary" className="text-xs bg-slate-200 text-slate-500">
                                  Unavailable
                                </Badge>
                              )}
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}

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
                          <span className="text-xs sm:text-sm text-muted-foreground">Profile</span>
                          <Badge variant={selectedDoctor.profileCompleted ? "default" : "secondary"} className="text-xs">
                            {selectedDoctor.profileCompleted ? 'Complete' : 'Incomplete'}
                          </Badge>
                        </div>
                        <div className="flex items-center justify-between p-2 sm:p-3 bg-slate-50 rounded-lg">
                          <span className="text-xs sm:text-sm text-muted-foreground">Approval</span>
                          <Badge variant={selectedDoctor.isApproved ? "default" : "secondary"} className="text-xs">
                            {selectedDoctor.isApproved ? 'Approved' : 'Pending'}
                          </Badge>
                        </div>
                        <div className="flex items-center justify-between p-2 sm:p-3 bg-slate-50 rounded-lg">
                          <span className="text-xs sm:text-sm text-muted-foreground">Status</span>
                          <Badge variant={selectedDoctor.isBlocked ? "destructive" : "default"} className="text-xs">
                            {selectedDoctor.isBlocked ? 'Blocked' : 'Active'}
                          </Badge>
                        </div>
                        <div className="flex items-center justify-between p-2 sm:p-3 bg-slate-50 rounded-lg">
                          <span className="text-xs sm:text-sm text-muted-foreground">Joined</span>
                          <span className="text-xs sm:text-sm font-medium">
                            {new Date(selectedDoctor.createdAt || Date.now()).toLocaleDateString('en-US', { 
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

      {/* Block Doctor Modal */}
      <ActionReasonModal
        isOpen={isBlockModalOpen}
        onClose={() => setIsBlockModalOpen(false)}
        onConfirm={handleBlockConfirm}
        action="block"
        doctorName={actionTargetDoctor?.name || ''}
        doctorEmail={actionTargetDoctor?.email || ''}
      />

      {/* Remove Doctor Modal */}
      <ActionReasonModal
        isOpen={isRemoveModalOpen}
        onClose={() => setIsRemoveModalOpen(false)}
        onConfirm={handleRemoveConfirm}
        action="remove"
        doctorName={actionTargetDoctor?.name || ''}
        doctorEmail={actionTargetDoctor?.email || ''}
      />

      {/* Doctor Review Modal */}
      {actionTargetDoctor && (
        <DoctorReviewModal
          isOpen={isReviewModalOpen}
          onClose={() => setIsReviewModalOpen(false)}
          doctor={actionTargetDoctor}
          onSubmit={handleReviewSubmit}
        />
      )}
    </div>
  );
};

export default DoctorManagement;
