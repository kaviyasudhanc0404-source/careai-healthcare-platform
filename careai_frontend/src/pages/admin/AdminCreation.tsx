import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Card, CardContent, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useAuth } from '@/contexts/AuthContext';
import { ArrowLeft, User, Mail, Shield, Plus, AlertTriangle, CheckCircle, Users, Trash2, Ban, Unlock } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api';

interface Admin {
  _id: string;
  name: string;
  email: string;
  role: string;
  superAdmin?: boolean;
  createdAt: string;
  isBlocked?: boolean;
  avatar?: string;
}

const AdminCreation: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [admins, setAdmins] = useState<Admin[]>([]);
  const [loadingAdmins, setLoadingAdmins] = useState(true);
  
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    fetchAdmins();
  }, []);

  const fetchAdmins = async () => {
    try {
      setLoadingAdmins(true);
      const response = await apiFetch<{ admins: Admin[] }>('/api/admin/admins');
      setAdmins(response.admins || []);
    } catch (error) {
      console.error('Failed to fetch admins:', error);
      toast.error('Failed to load admin list');
    } finally {
      setLoadingAdmins(false);
    }
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.name.trim()) {
      newErrors.name = 'Name is required';
    }

    if (!formData.email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Please enter a valid email address';
    }

    if (!formData.password) {
      newErrors.password = 'Password is required';
    } else if (formData.password.length < 8) {
      newErrors.password = 'Password must be at least 8 characters long';
    }

    if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    setIsLoading(true);
    try {
      await apiFetch('/api/admin/create', {
        method: 'POST',
        body: JSON.stringify({
          name: formData.name,
          email: formData.email,
          password: formData.password
        })
      });
      
      toast.success(`Admin account created successfully for ${formData.name}`);
      
      // Reset form
      setFormData({
        name: '',
        email: '',
        password: '',
        confirmPassword: '',
      });
      setShowForm(false);
      
      // Refresh admin list
      fetchAdmins();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to create admin account');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteAdmin = async (adminId: string, adminName: string) => {
    if (adminId === user?.id) {
      toast.error('You cannot delete your own account');
      return;
    }

    if (!confirm(`Are you sure you want to delete admin account for ${adminName}?`)) {
      return;
    }

    try {
      await apiFetch(`/api/admin/admins/${adminId}`, {
        method: 'DELETE'
      });
      
      toast.success('Admin account deleted successfully');
      fetchAdmins();
    } catch (error) {
      toast.error('Failed to delete admin account');
    }
  };

  const handleBlockAdmin = async (adminId: string, adminName: string, currentStatus: boolean) => {
    if (adminId === user?.id) {
      toast.error('You cannot block your own account');
      return;
    }

    const action = currentStatus ? 'unblock' : 'block';
    if (!confirm(`Are you sure you want to ${action} ${adminName}?`)) {
      return;
    }

    try {
      await apiFetch(`/api/admin/admins/${adminId}/block`, {
        method: 'PUT',
        body: JSON.stringify({ isBlocked: !currentStatus })
      });
      
      toast.success(`Admin ${action}ed successfully`);
      fetchAdmins();
    } catch (error) {
      toast.error(`Failed to ${action} admin`);
    }
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-purple-50/20">
      {/* Enhanced Header */}
      <motion.div 
        className="bg-white border-b shadow-sm"
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <div className="container-medical py-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate('/admin/dashboard')}
                className="text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-all"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Dashboard
              </Button>
              <div className="hidden sm:block w-px h-10 bg-slate-200"></div>
              <div>
                <h1 className="text-2xl md:text-3xl font-bold text-slate-800">
                  Admin Management
                </h1>
                <p className="text-sm text-slate-600 mt-1">Create and manage administrator accounts</p>
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      <div className="container-medical py-8 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto">
          {!showForm ? (
            <div className="space-y-6">
              {/* Modern Combined Layout */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
              >
                <Card className="medical-card border-0 shadow-xl overflow-hidden">
                  <div className="bg-gradient-to-r from-primary to-cyan-600 p-6 sm:p-8 text-white">
                    <div className="flex items-center justify-between flex-wrap gap-4">
                      <div className="flex items-center gap-3 sm:gap-4">
                        <div className="w-12 h-12 sm:w-14 sm:h-14 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center shadow-lg">
                          <Shield className="h-6 w-6 sm:h-7 sm:w-7" />
                        </div>
                        <div>
                          <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-white">Admin Control Center</h2>
                          <p className="text-white/80 text-xs sm:text-sm mt-1">Manage administrative accounts and permissions</p>
                        </div>
                      </div>
                    </div>
                  </div>
                  <CardContent className="p-4 sm:p-6 lg:p-8 bg-gradient-to-br from-slate-50 to-blue-50/30">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
                      {/* Current Admin Card */}
                      <div className="relative group">
                        <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-cyan-600/20 rounded-2xl blur-xl opacity-0 group-hover:opacity-100 transition-opacity"></div>
                        <div className="relative bg-white rounded-2xl p-4 sm:p-6 shadow-lg hover:shadow-xl transition-all border border-slate-200/50">
                          <div className="flex items-start justify-between mb-4">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 sm:w-12 sm:h-12 bg-gradient-to-br from-primary to-cyan-600 rounded-xl flex items-center justify-center shadow-md">
                                <User className="h-5 w-5 sm:h-6 sm:w-6 text-white" />
                              </div>
                              <div>
                                <p className="text-xs font-semibold text-primary uppercase tracking-wide">Current Session</p>
                                <p className="text-xs sm:text-sm text-slate-600">Logged in as</p>
                              </div>
                            </div>
                            <span className="px-2 sm:px-3 py-1 bg-gradient-to-r from-primary to-cyan-600 text-white text-xs font-bold rounded-full shadow-sm">
                              Active
                            </span>
                          </div>
                          <div className="space-y-3 pt-4 border-t">
                            <div>
                              <p className="text-xs text-slate-500 font-medium mb-1">Administrator Name</p>
                              <p className="font-bold text-lg sm:text-xl text-slate-800 truncate">{user?.name}</p>
                            </div>
                            <div>
                              <p className="text-xs text-slate-500 font-medium mb-1">Email Address</p>
                              <p className="text-xs sm:text-sm text-slate-700 flex items-center gap-2 break-all">
                                <Mail className="h-4 w-4 text-primary flex-shrink-0" />
                                {user?.email}
                              </p>
                            </div>
                            <div className="pt-3">
                              <div className="inline-flex items-center gap-2 px-3 sm:px-4 py-2 bg-gradient-to-r from-primary/10 to-cyan-600/10 rounded-xl border border-primary/20">
                                <Shield className="h-4 w-4 text-primary" />
                                <span className="text-xs sm:text-sm font-bold text-primary">{user?.superAdmin ? 'Super Administrator' : 'Administrator'}</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Create Admin Card - Only for Super Admin */}
                      {user?.superAdmin && (
                      <div className="relative group">
                        <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-cyan-600/20 rounded-2xl blur-xl opacity-0 group-hover:opacity-100 transition-opacity"></div>
                        <div className="relative bg-gradient-to-br from-white to-blue-50/50 rounded-2xl p-4 sm:p-6 shadow-lg hover:shadow-xl transition-all border border-slate-200/50 h-full flex flex-col justify-center">
                          <div className="text-center space-y-3 sm:space-y-4">
                            <div className="relative mx-auto w-16 h-16 sm:w-20 sm:h-20">
                              <div className="absolute inset-0 bg-primary/30 blur-2xl rounded-full"></div>
                              <div className="relative w-16 h-16 sm:w-20 sm:h-20 bg-gradient-to-br from-primary to-cyan-600 rounded-2xl flex items-center justify-center shadow-xl transform group-hover:scale-110 transition-transform">
                                <Plus className="h-8 w-8 sm:h-10 sm:w-10 text-white" />
                              </div>
                            </div>
                            <div>
                              <h3 className="text-lg sm:text-xl md:text-2xl font-bold text-slate-800 mb-2">Add New Administrator</h3>
                              <p className="text-slate-600 text-xs sm:text-sm leading-relaxed px-2">
                                Create a new admin account with full system privileges to manage users and oversee operations
                              </p>
                            </div>
                            <Button 
                              size="lg"
                              onClick={() => setShowForm(true)}
                              className="bg-gradient-to-r from-primary to-cyan-600 hover:from-primary/90 hover:to-cyan-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 rounded-xl h-10 sm:h-12 px-6 sm:px-8 w-full group text-sm sm:text-base"
                            >
                              <Plus className="h-4 w-4 sm:h-5 sm:w-5 mr-2 group-hover:rotate-90 transition-transform" />
                              <span className="font-semibold">Create Admin Account</span>
                            </Button>
                          </div>
                        </div>
                      </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>

              {/* Enhanced Warning Alert */}
              <motion.div
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.4, delay: 0.2 }}
              >
                <Alert className="border-0 bg-gradient-to-r from-amber-50 to-orange-50 shadow-lg">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 bg-amber-100 rounded-lg flex items-center justify-center flex-shrink-0">
                      <AlertTriangle className="h-5 w-5 text-amber-600" />
                    </div>
                    <AlertDescription className="text-amber-900">
                      <strong className="font-bold block mb-2">Important Security Notice:</strong>
                      <p className="text-sm leading-relaxed">
                        Only create admin accounts for trusted individuals. Admin accounts have full access to the system including user management, 
                        doctor approvals, and sensitive data. All admin actions are logged for security purposes.
                      </p>
                    </AlertDescription>
                  </div>
                </Alert>
              </motion.div>

              {/* Admin List */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.3 }}
              >
                <Card className="medical-card border-0 shadow-xl overflow-hidden">
                  <div className="bg-gradient-to-r from-primary to-cyan-600 p-6 text-white">
                    <div className="flex items-center justify-between flex-wrap gap-3">
                      <CardTitle className="flex items-center text-white text-xl sm:text-2xl">
                        <div className="w-10 h-10 sm:w-12 sm:h-12 bg-white/20 backdrop-blur-sm rounded-lg flex items-center justify-center mr-3">
                          <Users className="h-5 w-5 sm:h-6 sm:w-6" />
                        </div>
                        All Administrators
                      </CardTitle>
                      <div className="flex items-center gap-2">
                        <span className="px-4 py-2 bg-white/20 backdrop-blur-sm rounded-full text-white text-sm font-semibold shadow-lg">
                          {admins.length} {admins.length === 1 ? 'Admin' : 'Admins'}
                        </span>
                      </div>
                    </div>
                  </div>
                  <CardContent className="p-4 sm:p-6 lg:p-8 bg-gradient-to-br from-slate-50 to-blue-50/30">
                    {loadingAdmins ? (
                      <div className="flex flex-col items-center justify-center py-16">
                        <div className="relative">
                          <div className="w-12 h-12 border-4 border-primary/20 rounded-full"></div>
                          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin absolute top-0"></div>
                        </div>
                        <p className="text-slate-500 mt-4 text-sm font-medium">Loading administrators...</p>
                      </div>
                    ) : admins.length === 0 ? (
                      <div className="text-center py-16 text-slate-500">
                        <div className="relative mx-auto w-20 h-20 mb-4">
                          <div className="absolute inset-0 bg-slate-200 rounded-full blur-xl opacity-50"></div>
                          <div className="relative w-20 h-20 bg-white rounded-full flex items-center justify-center shadow-lg border-2 border-slate-200">
                            <Users className="h-10 w-10 text-slate-400" />
                          </div>
                        </div>
                        <p className="text-lg font-semibold text-slate-700 mb-1">No administrators found</p>
                        <p className="text-sm text-slate-500">Create your first admin account to get started</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {admins.map((admin, index) => (
                          <motion.div
                            key={admin._id}
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ 
                              duration: 0.3, 
                              delay: index * 0.05,
                              type: "spring",
                              stiffness: 100
                            }}
                            className="group relative"
                          >
                            {/* Hover glow effect */}
                            <div className="absolute -inset-0.5 bg-gradient-to-r from-primary/20 to-cyan-600/20 rounded-2xl blur opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                            
                            <div className={`relative bg-white rounded-2xl p-4 sm:p-5 shadow-md hover:shadow-xl transition-all duration-300 border-l-4 ${
                              admin.isBlocked ? 'border-red-500 opacity-75' : 'border-primary'
                            }`}>
                              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                                {/* Avatar Section */}
                                <div className="relative flex-shrink-0 self-center sm:self-auto">
                                  <div className={`w-16 h-16 sm:w-20 sm:h-20 rounded-full flex items-center justify-center shadow-lg transition-all duration-300 overflow-hidden ${
                                    admin.isBlocked 
                                      ? 'bg-gradient-to-br from-gray-400 to-gray-500' 
                                      : 'bg-gradient-to-br from-primary to-cyan-600 group-hover:shadow-xl'
                                  }`}>
                                    {admin.avatar ? (
                                      <img 
                                        src={admin.avatar} 
                                        alt={admin.name}
                                        className="w-full h-full object-cover"
                                      />
                                    ) : (
                                      <User className="h-8 w-8 sm:h-10 sm:w-10 text-white" />
                                    )}
                                  </div>
                                  {admin._id === user?.id && (
                                    <div className="absolute -top-1 -right-1 w-6 h-6 bg-green-500 rounded-full border-3 border-white shadow-md flex items-center justify-center">
                                      <CheckCircle className="h-4 w-4 text-white" />
                                    </div>
                                  )}
                                  {admin.isBlocked && (
                                    <div className="absolute -bottom-1 -right-1 w-6 h-6 bg-red-500 rounded-full border-3 border-white shadow-md flex items-center justify-center">
                                      <Ban className="h-3.5 w-3.5 text-white" />
                                    </div>
                                  )}
                                </div>

                                {/* Info Section */}
                                <div className="flex-1 min-w-0 w-full sm:w-auto">
                                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-2">
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-center gap-2 flex-wrap justify-center sm:justify-start">
                                        <h4 className={`font-bold text-base sm:text-lg truncate ${
                                          admin.isBlocked ? 'text-gray-500' : 'text-slate-800 group-hover:text-primary'
                                        } transition-colors`}>
                                          {admin.name}
                                        </h4>
                                        {admin._id === user?.id && (
                                          <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-green-100 text-green-700 text-xs font-bold rounded-full">
                                            <CheckCircle className="h-3 w-3" />
                                            You
                                          </span>
                                        )}
                                        {admin.isBlocked && (
                                          <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-red-100 text-red-700 text-xs font-bold rounded-full">
                                            <Ban className="h-3 w-3" />
                                            Blocked
                                          </span>
                                        )}
                                      </div>
                                      <div className="flex items-center gap-2 mt-1.5 justify-center sm:justify-start">
                                        <Mail className={`h-4 w-4 flex-shrink-0 ${admin.isBlocked ? 'text-gray-400' : 'text-primary'}`} />
                                        <p className={`text-xs sm:text-sm truncate ${admin.isBlocked ? 'text-gray-500' : 'text-slate-600'}`}>
                                          {admin.email}
                                        </p>
                                      </div>
                                    </div>
                                  </div>

                                  {/* Footer with date and badge */}
                                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-3 mt-3">
                                    <div className="flex items-center gap-3 text-xs justify-center sm:justify-start">
                                      <span className={admin.isBlocked ? 'text-gray-400' : 'text-slate-500'}>
                                        Joined: <span className="font-semibold">{new Date(admin.createdAt).toLocaleDateString('en-US', {
                                          year: 'numeric',
                                          month: 'short',
                                          day: 'numeric'
                                        })}</span>
                                      </span>
                                    </div>
                                    
                                    {admin.superAdmin && (
                                      <div className="flex items-center justify-center sm:justify-end gap-1.5 px-3 py-1.5 bg-gradient-to-r from-primary/10 to-cyan-600/10 rounded-full border border-primary/20">
                                        <Shield className="h-3.5 w-3.5 text-primary" />
                                        <span className="text-xs font-bold text-primary whitespace-nowrap">Super Admin</span>
                                      </div>
                                    )}
                                  </div>
                                </div>

                                {/* Action Buttons */}
                                {user?.superAdmin && admin._id !== user?.id && !admin.superAdmin && (
                                  <div className="flex items-center justify-center sm:justify-end gap-2 flex-shrink-0 w-full sm:w-auto">
                                    <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => handleBlockAdmin(admin._id, admin.name, admin.isBlocked || false)}
                                        className={`rounded-lg transition-all duration-200 h-9 px-3 text-xs sm:text-sm ${
                                          admin.isBlocked
                                            ? 'text-green-600 hover:text-white hover:bg-green-600'
                                            : 'text-orange-600 hover:text-white hover:bg-orange-600'
                                        }`}
                                        title={admin.isBlocked ? 'Unblock admin' : 'Block admin'}
                                      >
                                        {admin.isBlocked ? (
                                          <>
                                            <Unlock className="h-4 w-4 mr-1.5" />
                                            <span className="font-semibold">Unblock</span>
                                          </>
                                        ) : (
                                          <>
                                            <Ban className="h-4 w-4 mr-1.5" />
                                            <span className="font-semibold">Block</span>
                                          </>
                                        )}
                                      </Button>
                                    </motion.div>
                                    <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => handleDeleteAdmin(admin._id, admin.name)}
                                        className="text-red-600 hover:text-white hover:bg-red-600 rounded-lg transition-all duration-200 h-9 w-9 p-0"
                                        title="Delete admin"
                                      >
                                        <Trash2 className="h-4 w-4" />
                                      </Button>
                                    </motion.div>
                                  </div>
                                )}
                              </div>
                            </div>
                          </motion.div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            </div>
          ) : (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
            >
              <Card className="medical-card border-0 shadow-2xl overflow-hidden">
                <div className="bg-gradient-to-r from-primary to-cyan-600 p-6 text-white">
                  <CardTitle className="flex items-center text-white text-xl">
                    <div className="w-10 h-10 bg-white/20 backdrop-blur-sm rounded-lg flex items-center justify-center mr-3">
                      <Plus className="h-5 w-5" />
                    </div>
                    Create New Administrator
                  </CardTitle>
                </div>
                <CardContent className="p-6 md:p-8 bg-gradient-to-br from-slate-50 to-blue-50/30">
                  <form onSubmit={handleSubmit} className="space-y-6">
                    {/* Name Field */}
                    <motion.div 
                      className="space-y-2"
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.3, delay: 0.1 }}
                    >
                      <Label htmlFor="name" className="text-sm font-bold text-slate-700 flex items-center gap-2">
                        <User className="h-4 w-4" />
                        Full Name
                      </Label>
                      <Input
                        id="name"
                        type="text"
                        placeholder="Enter full name"
                        value={formData.name}
                        onChange={(e) => handleInputChange('name', e.target.value)}
                        className={`h-11 rounded-xl border-2 transition-all ${errors.name ? 'border-red-400 focus:border-red-500' : 'border-slate-200 focus:border-primary'}`}
                      />
                      {errors.name && (
                        <p className="text-sm text-red-600 flex items-center gap-1">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          {errors.name}
                        </p>
                      )}
                    </motion.div>

                    {/* Email Field */}
                    <motion.div 
                      className="space-y-2"
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.3, delay: 0.2 }}
                    >
                      <Label htmlFor="email" className="text-sm font-bold text-slate-700 flex items-center gap-2">
                        <Mail className="h-4 w-4" />
                        Email Address
                      </Label>
                      <Input
                        id="email"
                        type="email"
                        placeholder="Enter email address"
                        value={formData.email}
                        onChange={(e) => handleInputChange('email', e.target.value)}
                        className={`h-11 rounded-xl border-2 transition-all ${errors.email ? 'border-red-400 focus:border-red-500' : 'border-slate-200 focus:border-primary'}`}
                      />
                      {errors.email && (
                        <p className="text-sm text-red-600 flex items-center gap-1">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          {errors.email}
                        </p>
                      )}
                    </motion.div>

                    {/* Password Fields */}
                    <motion.div 
                      className="grid grid-cols-1 md:grid-cols-2 gap-4"
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.3, delay: 0.3 }}
                    >
                      <div className="space-y-2">
                        <Label htmlFor="password" className="text-sm font-bold text-slate-700 flex items-center gap-2">
                          <Shield className="h-4 w-4" />
                          Password
                        </Label>
                        <Input
                          id="password"
                          type="password"
                          placeholder="Create password"
                          value={formData.password}
                          onChange={(e) => handleInputChange('password', e.target.value)}
                          className={`h-11 rounded-xl border-2 transition-all ${errors.password ? 'border-red-400 focus:border-red-500' : 'border-slate-200 focus:border-primary'}`}
                        />
                        {errors.password && (
                          <p className="text-sm text-red-600 flex items-center gap-1">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            {errors.password}
                          </p>
                        )}
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="confirmPassword" className="text-sm font-bold text-slate-700 flex items-center gap-2">
                          <CheckCircle className="h-4 w-4" />
                          Confirm Password
                        </Label>
                        <Input
                          id="confirmPassword"
                          type="password"
                          placeholder="Confirm password"
                          value={formData.confirmPassword}
                          onChange={(e) => handleInputChange('confirmPassword', e.target.value)}
                          className={`h-11 rounded-xl border-2 transition-all ${errors.confirmPassword ? 'border-red-400 focus:border-red-500' : 'border-slate-200 focus:border-primary'}`}
                        />
                        {errors.confirmPassword && (
                          <p className="text-sm text-red-600 flex items-center gap-1">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            {errors.confirmPassword}
                          </p>
                        )}
                      </div>
                    </motion.div>

                    {/* Enhanced Confirmation Alert */}
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3, delay: 0.5 }}
                    >
                      <Alert className="border-0 bg-gradient-to-r from-cyan-50 to-blue-50 shadow-md">
                        <div className="flex items-start gap-3">
                          <div className="w-10 h-10 bg-cyan-100 rounded-lg flex items-center justify-center flex-shrink-0">
                            <CheckCircle className="h-5 w-5 text-primary" />
                          </div>
                          <AlertDescription className="text-slate-800">
                            <strong className="font-bold block mb-2">Administrator Privileges:</strong>
                            <ul className="space-y-1.5 text-sm">
                              <li className="flex items-start gap-2">
                                <span className="text-primary mt-0.5">•</span>
                                <span>Managing all user accounts and permissions</span>
                              </li>
                              <li className="flex items-start gap-2">
                                <span className="text-primary mt-0.5">•</span>
                                <span>Approving doctor certifications and profiles</span>
                              </li>
                              <li className="flex items-start gap-2">
                                <span className="text-primary mt-0.5">•</span>
                                <span>Access to sensitive platform data and analytics</span>
                              </li>
                              <li className="flex items-start gap-2">
                                <span className="text-primary mt-0.5">•</span>
                                <span>System configuration and security settings</span>
                              </li>
                            </ul>
                          </AlertDescription>
                        </div>
                      </Alert>
                    </motion.div>

                    {/* Enhanced Form Actions */}
                    <motion.div 
                      className="flex flex-col sm:flex-row justify-end gap-3 pt-4"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.3, delay: 0.6 }}
                    >
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setShowForm(false)}
                        disabled={isLoading}
                        className="h-11 rounded-xl border-2 hover:bg-slate-100 transition-all w-full sm:w-auto"
                      >
                        Cancel
                      </Button>
                      <Button
                        type="submit"
                        disabled={isLoading}
                        className="h-11 bg-gradient-to-r from-primary to-cyan-600 hover:from-primary/90 hover:to-cyan-700 text-white shadow-lg hover:shadow-xl transition-all rounded-xl w-full sm:w-auto"
                      >
                        {isLoading ? (
                          <>
                            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
                            <span>Creating...</span>
                          </>
                        ) : (
                          <>
                            <Plus className="h-4 w-4 mr-2" />
                            <span>Create Admin</span>
                          </>
                        )}
                      </Button>
                    </motion.div>
                  </form>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminCreation;