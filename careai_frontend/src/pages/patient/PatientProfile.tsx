import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useAuth } from '@/contexts/AuthContext';
import { apiFetch } from '@/lib/api';
import { toast } from 'sonner';
import PatientSidebar from '@/components/patient/PatientSidebar';
import NotificationDropdown from '@/components/NotificationDropdown';
import Cropper from 'react-easy-crop';
import { useNavigate } from 'react-router-dom';
import {
  User,
  Mail,
  Phone,
  MapPin,
  Calendar,
  Edit2,
  Save,
  X,
  Shield,
  Activity,
  Heart,
  TrendingUp,
  Camera,
  Lock,
  CheckCircle2,
  Clock,
  Award,
  FileText,
  Droplet,
  AlertCircle,
  UserCircle2,
  ArrowLeft
} from 'lucide-react';

const PatientProfile: React.FC = () => {
  const { user, updateUser } = useAuth();
  const navigate = useNavigate();
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [showImageDialog, setShowImageDialog] = useState(false);
  const [symptomChecksCount, setSymptomChecksCount] = useState(0);
  const [consultationsCount, setConsultationsCount] = useState(0);
  const [healthScore, setHealthScore] = useState(0);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);
  
  // Password reset state
  const [showPasswordDialog, setShowPasswordDialog] = useState(false);
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  
  const [formData, setFormData] = useState({
    name: user?.name || '',
    email: user?.email || '',
    username: user?.username || '',
    phone: user?.phone || '',
    dateOfBirth: user?.dateOfBirth || '',
    address: user?.address || '',
    bloodType: user?.bloodType || '',
    allergies: user?.allergies || '',
    emergencyContact: user?.emergencyContact || '',
    gender: user?.gender || '',
    avatar: user?.avatar || ''
  });

  useEffect(() => {
    fetchProfile();
    fetchHealthStatistics();
  }, []);

  const fetchHealthStatistics = async () => {
    try {
      // Fetch appointments to count consultations
      const appointmentsData = await apiFetch<{ appointments: any[] }>('/api/appointments/me');
      const appointments = appointmentsData.appointments || [];
      
      // Count completed consultations
      const completedConsultations = appointments.filter((apt: any) => apt.status === 'completed').length;
      setConsultationsCount(completedConsultations);
      
      // Count AI symptom checker conversations (saved on the server)
      const { sessions } = await apiFetch<{ sessions: unknown[] }>('/api/rag/sessions');
      const symptomCount = sessions.length;
      setSymptomChecksCount(symptomCount);
      
      // Calculate health score based on profile completeness and activity
      const profileFields = [
        formData.phone,
        formData.dateOfBirth,
        formData.address,
        formData.bloodType,
        formData.gender,
        formData.emergencyContact
      ];
      const completedFields = profileFields.filter(field => field && field.trim() !== '').length;
      const profileScore = Math.round((completedFields / profileFields.length) * 50);
      
      // Activity score based on consultations and symptom checks
      const activityScore = Math.min(50, (completedConsultations * 10) + (symptomCount * 5));
      
      const totalScore = profileScore + activityScore;
      setHealthScore(totalScore);
    } catch (error) {
      console.error('Error fetching health statistics:', error);
      // Keep default values of 0
    }
  };

  useEffect(() => {
    // Update form data when user context changes
    if (user && !loading) {
      setFormData(prev => ({
        name: prev.name || user.name || '',
        email: prev.email || user.email || '',
        username: prev.username || user.username || '',
        phone: prev.phone || user.phone || '',
        dateOfBirth: prev.dateOfBirth || user.dateOfBirth || '',
        address: prev.address || user.address || '',
        bloodType: prev.bloodType || user.bloodType || '',
        allergies: prev.allergies || user.allergies || '',
        emergencyContact: prev.emergencyContact || user.emergencyContact || '',
        gender: prev.gender || user.gender || '',
        avatar: prev.avatar || user.avatar || ''
      }));
      setAvatarPreview(user.avatar || null);
      // Refresh statistics when user data changes
      fetchHealthStatistics();
    }
  }, [user]);

  // Image cropping functions
  const createImage = (url: string): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
      const image = new Image();
      image.addEventListener('load', () => resolve(image));
      image.addEventListener('error', (error) => reject(error));
      image.setAttribute('crossOrigin', 'anonymous');
      image.src = url;
    });

  const getCroppedImg = async (
    imageSrc: string,
    pixelCrop: any
  ): Promise<string> => {
    const image = await createImage(imageSrc);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      throw new Error('Failed to get canvas context');
    }

    // Set canvas size to the crop area
    canvas.width = 300;
    canvas.height = 300;

    // Draw the cropped image
    ctx.drawImage(
      image,
      pixelCrop.x,
      pixelCrop.y,
      pixelCrop.width,
      pixelCrop.height,
      0,
      0,
      300,
      300
    );

    return canvas.toDataURL('image/jpeg', 0.95);
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Validate file type
      if (!file.type.startsWith('image/')) {
        toast.error('Please select an image file');
        return;
      }

      // Validate file size (max 5MB)
      if (file.size > 5 * 1024 * 1024) {
        toast.error('Image size should be less than 5MB');
        return;
      }

      const reader = new FileReader();
      reader.onloadend = () => {
        setSelectedImage(reader.result as string);
        setShowImageDialog(true);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAvatarClick = () => {
    if (avatarPreview) {
      setSelectedImage(avatarPreview);
      setShowImageDialog(true);
    }
  };

  const onCropComplete = React.useCallback((_: any, croppedAreaPixels: any) => {
    setCroppedAreaPixels(croppedAreaPixels);
  }, []);

  const handleSaveCroppedImage = async () => {
    try {
      if (selectedImage && croppedAreaPixels) {
        const croppedImage = await getCroppedImg(selectedImage, croppedAreaPixels);
        setAvatarPreview(croppedImage);
        setFormData(prev => ({ ...prev, avatar: croppedImage }));
        setShowImageDialog(false);
        setSelectedImage(null);
        toast.success('Profile photo updated');
      }
    } catch (error) {
      console.error('Error cropping image:', error);
      toast.error('Failed to crop image');
    }
  };

  const handleRemovePhoto = () => {
    setAvatarPreview(null);
    setFormData(prev => ({ ...prev, avatar: '' }));
    setShowImageDialog(false);
    setSelectedImage(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    toast.success('Profile photo removed');
  };

  const fetchProfile = async () => {
    try {
      setLoading(true);
      const response = await apiFetch<{ user: any }>('/api/auth/me');
      const userData = response.user;
      
      // Format date properly for input[type="date"]
      const formattedDate = userData.dateOfBirth 
        ? new Date(userData.dateOfBirth).toISOString().split('T')[0] 
        : '';
      
      const profileData = {
        name: userData.name || '',
        email: userData.email || '',
        username: userData.username || '',
        phone: userData.phone || '',
        dateOfBirth: formattedDate,
        address: userData.address || '',
        bloodType: userData.bloodType || '',
        allergies: userData.allergies || '',
        emergencyContact: userData.emergencyContact || '',
        gender: userData.gender || '',
        avatar: userData.avatar || ''
      };
      
      setFormData(profileData);
      setAvatarPreview(userData.avatar || null);
    } catch (error) {
      console.error('Failed to load profile:', error);
      toast.error('Failed to load profile');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      // Prepare the data to send to the backend
      const dataToSend = {
        ...formData,
        // Ensure avatar is included if it was updated
        avatar: avatarPreview || formData.avatar || ''
      };
      
      const response = await apiFetch<{ user: any }>('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify(dataToSend)
      });
      
      // Update auth context with all new user data
      updateUser({
        name: response.user.name,
        email: response.user.email,
        username: response.user.username,
        phone: response.user.phone,
        dateOfBirth: response.user.dateOfBirth,
        bloodType: response.user.bloodType,
        allergies: response.user.allergies,
        emergencyContact: response.user.emergencyContact,
        gender: response.user.gender,
        avatar: response.user.avatar
      } as any);
      
      toast.success('Profile updated successfully');
      setIsEditing(false);
      // Refresh profile to ensure we have the latest data
      await fetchProfile();
    } catch (error: any) {
      toast.error(error.message || 'Failed to update profile');
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      toast.error('New passwords do not match');
      return;
    }
    
    if (passwordData.newPassword.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }
    
    try {
      await apiFetch('/api/auth/change-password', {
        method: 'PUT',
        body: JSON.stringify({
          currentPassword: passwordData.currentPassword,
          newPassword: passwordData.newPassword
        })
      });
      
      toast.success('Password changed successfully');
      setShowPasswordDialog(false);
      setPasswordData({
        currentPassword: '',
        newPassword: '',
        confirmPassword: ''
      });
    } catch (error: any) {
      toast.error(error.message || 'Failed to change password');
    }
  };

  const handleCancel = () => {
    fetchProfile();
    setIsEditing(false);
  };

  const healthStats = [
    { 
      label: 'Symptom Checks', 
      value: symptomChecksCount.toString(), 
      icon: Activity, 
      color: 'text-blue-500',
      bgGradient: 'from-blue-500/10 to-blue-500/5',
      iconBg: 'bg-blue-500/10'
    },
    { 
      label: 'Consultations', 
      value: consultationsCount.toString(), 
      icon: Heart, 
      color: 'text-rose-500',
      bgGradient: 'from-rose-500/10 to-rose-500/5',
      iconBg: 'bg-rose-500/10'
    },
    { 
      label: 'Health Score', 
      value: `${healthScore}%`, 
      icon: TrendingUp, 
      color: 'text-green-500',
      bgGradient: 'from-green-500/10 to-green-500/5',
      iconBg: 'bg-green-500/10'
    }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-slate-50/30 flex">
      <PatientSidebar />
      
      <div className="flex-1 ml-0 md:ml-64">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8">
          {/* Back Button */}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(-1)}
            className="mb-6 -ml-2 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>

          {/* Notification Icon - Top Right */}
          <div className="flex items-center justify-end mb-4">
            <NotificationDropdown />
          </div>
          
          {/* Enhanced Header - Responsive */}
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="mb-6 md:mb-8"
          >
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mb-2">
              Profile Settings
            </h1>
            <p className="text-base md:text-lg text-slate-600 dark:text-slate-400">
              Manage your personal information and health data
            </p>
          </motion.div>

          {loading ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
              <p className="text-slate-600 dark:text-slate-400">Loading profile...</p>
            </div>
          ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6 lg:gap-8">
            {/* Main Content */}
            <div className="lg:col-span-2 space-y-4 md:space-y-6">
              {/* Profile Overview Card */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.1 }}
              >
                <Card className="rounded-2xl border-slate-200/60 dark:border-slate-800 shadow-sm hover:shadow-md transition-shadow">
                  <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between space-y-3 sm:space-y-0 pb-4">
                    <CardTitle className="text-lg md:text-xl font-bold text-slate-900 dark:text-slate-100">
                      Personal Information
                    </CardTitle>
                    {!isEditing ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setIsEditing(true)}
                        className="w-full sm:w-auto h-10 md:h-11 rounded-xl border-2 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                      >
                        <Edit2 className="h-4 w-4 mr-2" />
                        Edit Profile
                      </Button>
                    ) : (
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleCancel}
                          className="flex-1 sm:flex-none h-10 rounded-xl border-2"
                        >
                          <X className="h-4 w-4 mr-2" />
                          Cancel
                        </Button>
                        <Button
                          size="sm"
                          onClick={handleSubmit}
                          className="flex-1 sm:flex-none h-10 rounded-xl bg-gradient-to-r from-primary to-primary/90 font-semibold shadow-lg hover:shadow-xl hover:scale-[1.02] transition-all"
                        >
                          <Save className="h-4 w-4 mr-2" />
                          Save
                        </Button>
                      </div>
                    )}
                  </CardHeader>
                  <CardContent className="space-y-6 p-4 md:p-6">
                    <form onSubmit={handleSubmit} className="space-y-4">
                      {/* Avatar Section - Enhanced */}
                      <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
                        <div 
                          className="relative cursor-pointer group flex-shrink-0"
                          onClick={handleAvatarClick}
                        >
                          {avatarPreview ? (
                            <img
                              src={avatarPreview}
                              alt="Profile"
                              className="w-20 h-20 md:w-24 md:h-24 rounded-full object-cover ring-4 ring-primary/20 group-hover:ring-primary/40 group-hover:scale-105 transition-all duration-200"
                            />
                          ) : (
                            <div className="w-20 h-20 md:w-24 md:h-24 rounded-full bg-gradient-to-br from-primary to-primary/80 flex items-center justify-center text-white text-2xl md:text-3xl font-bold ring-4 ring-primary/20 group-hover:ring-primary/40 group-hover:scale-105 transition-all duration-200">
                              {user?.name?.charAt(0).toUpperCase() || 'P'}
                            </div>
                          )}
                          <div className="absolute inset-0 rounded-full bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <Camera className="h-6 w-6 md:h-7 md:w-7 text-white" />
                          </div>
                        </div>
                        <div className="flex-1 text-center sm:text-left">
                          <h3 className="text-lg md:text-xl font-bold text-slate-900 dark:text-slate-100 mb-1">
                            {formData.name || formData.username}
                          </h3>
                          <p className="text-sm md:text-base text-slate-600 dark:text-slate-400 mb-2">
                            {formData.email}
                          </p>
                          {isEditing && (
                            <div className="flex flex-wrap justify-center sm:justify-start gap-2 mt-3">
                              <input
                                type="file"
                                ref={fileInputRef}
                                onChange={handlePhotoChange}
                                accept="image/*"
                                className="hidden"
                              />
                              <Button 
                                type="button"
                                variant="link" 
                                size="sm" 
                                className="h-auto text-xs md:text-sm font-semibold text-primary hover:text-primary/80"
                                onClick={() => fileInputRef.current?.click()}
                              >
                                <Camera className="h-3.5 w-3.5 mr-1.5" />
                                Change Photo
                              </Button>
                              {avatarPreview && (
                                <Button 
                                  type="button"
                                  variant="link" 
                                  size="sm" 
                                  className="h-auto text-xs md:text-sm font-semibold text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300"
                                  onClick={handleRemovePhoto}
                                >
                                  <X className="h-3.5 w-3.5 mr-1.5" />
                                  Remove
                                </Button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Form Fields - Responsive */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="name" className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                            Patient Name
                          </Label>
                          <div className="relative">
                            <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                            <Input
                              id="name"
                              value={formData.name}
                              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                              disabled={!isEditing}
                              placeholder="Enter your full name"
                              className="pl-10 h-11 rounded-xl border-slate-200 dark:border-slate-700 focus:border-primary focus:ring-2 focus:ring-primary/20"
                            />
                          </div>
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="username" className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                            Username
                          </Label>
                          <div className="relative">
                            <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                            <Input
                              id="username"
                              value={formData.username}
                              onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                              disabled={!isEditing}
                              placeholder="Choose a username"
                              className="pl-10 h-11 rounded-xl border-slate-200 dark:border-slate-700 focus:border-primary focus:ring-2 focus:ring-primary/20"
                            />
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400">You can use this to login</p>
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="email" className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                            Email Address
                          </Label>
                          <div className="relative">
                            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                            <Input
                              id="email"
                              type="email"
                              value={formData.email}
                              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                              disabled={!isEditing}
                              placeholder="your.email@example.com"
                              className="pl-10 h-11 rounded-xl border-slate-200 dark:border-slate-700 focus:border-primary focus:ring-2 focus:ring-primary/20"
                            />
                          </div>
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="phone" className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                            Phone Number
                          </Label>
                          <div className="relative">
                            <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                            <Input
                              id="phone"
                              type="tel"
                              value={formData.phone}
                              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                              disabled={!isEditing}
                              placeholder="+91 XXXXX XXXXX"
                              className="pl-10 h-11 rounded-xl border-slate-200 dark:border-slate-700 focus:border-primary focus:ring-2 focus:ring-primary/20"
                            />
                          </div>
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="dob" className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                            Date of Birth
                          </Label>
                          <div className="relative">
                            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                            <Input
                              id="dob"
                              type="date"
                              value={formData.dateOfBirth ? new Date(formData.dateOfBirth).toISOString().split('T')[0] : ''}
                              onChange={(e) => setFormData({ ...formData, dateOfBirth: e.target.value })}
                              disabled={!isEditing}
                              placeholder="dd-mm-yyyy"
                              className="pl-10 h-11 rounded-xl border-slate-200 dark:border-slate-700 focus:border-primary focus:ring-2 focus:ring-primary/20"
                            />
                          </div>
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="gender" className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                            Gender
                          </Label>
                          <Select 
                            value={formData.gender} 
                            onValueChange={(value) => setFormData({ ...formData, gender: value })}
                            disabled={!isEditing}
                          >
                            <SelectTrigger className="h-11 rounded-xl border-slate-200 dark:border-slate-700">
                              <SelectValue placeholder="Select gender" />
                            </SelectTrigger>
                            <SelectContent className="rounded-xl">
                              <SelectItem value="male">Male</SelectItem>
                              <SelectItem value="female">Female</SelectItem>
                              <SelectItem value="other">Other</SelectItem>
                              <SelectItem value="prefer-not-to-say">Prefer not to say</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-2 md:col-span-2">
                          <Label htmlFor="address" className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                            Address
                          </Label>
                          <div className="relative">
                            <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                            <Input
                              id="address"
                              value={formData.address}
                              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                              disabled={!isEditing}
                              placeholder="Enter your full address"
                              className="pl-10 h-11 rounded-xl border-slate-200 dark:border-slate-700 focus:border-primary focus:ring-2 focus:ring-primary/20"
                            />
                          </div>
                        </div>
                      </div>
                    </form>
                  </CardContent>
                </Card>
              </motion.div>

              {/* Medical Information - Enhanced */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.2 }}
              >
                <Card className="rounded-2xl border-slate-200/60 dark:border-slate-800 shadow-lg hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-white via-white to-red-50/20 dark:from-slate-900 dark:via-slate-900 dark:to-red-900/5">
                  <CardHeader className="pb-4 border-b border-slate-100 dark:border-slate-800">
                    <CardTitle className="flex items-center gap-2 text-lg md:text-xl font-bold text-slate-900 dark:text-slate-100">
                      <div className="p-2 rounded-xl bg-gradient-to-br from-red-500/20 to-red-500/10">
                        <FileText className="h-5 w-5 text-red-500" />
                      </div>
                      Medical Information
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4 p-4 md:p-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="bloodType" className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-300">
                          <Droplet className="h-4 w-4 text-red-500" />
                          Blood Type
                        </Label>
                        <Select 
                          value={formData.bloodType} 
                          onValueChange={(value) => setFormData({ ...formData, bloodType: value })}
                          disabled={!isEditing}
                        >
                          <SelectTrigger className="h-11 rounded-xl border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-red-500/20">
                            <SelectValue placeholder="Select blood type" />
                          </SelectTrigger>
                          <SelectContent className="rounded-xl">
                            <SelectItem value="A+">A+</SelectItem>
                            <SelectItem value="A-">A-</SelectItem>
                            <SelectItem value="B+">B+</SelectItem>
                            <SelectItem value="B-">B-</SelectItem>
                            <SelectItem value="AB+">AB+</SelectItem>
                            <SelectItem value="AB-">AB-</SelectItem>
                            <SelectItem value="O+">O+</SelectItem>
                            <SelectItem value="O-">O-</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="emergencyContact" className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-300">
                          <AlertCircle className="h-4 w-4 text-orange-500" />
                          Emergency Contact
                        </Label>
                        <div className="relative">
                          <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                          <Input
                            id="emergencyContact"
                            type="tel"
                            value={formData.emergencyContact}
                            onChange={(e) => setFormData({ ...formData, emergencyContact: e.target.value })}
                            disabled={!isEditing}
                            placeholder="+91 XXXXX XXXXX"
                            className="pl-10 h-11 rounded-xl border-slate-200 dark:border-slate-700 focus:border-primary focus:ring-2 focus:ring-primary/20"
                          />
                        </div>
                      </div>

                      <div className="space-y-2 md:col-span-2">
                        <Label htmlFor="allergies" className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                          Known Allergies
                        </Label>
                        <Input
                          id="allergies"
                          value={formData.allergies}
                          onChange={(e) => setFormData({ ...formData, allergies: e.target.value })}
                          disabled={!isEditing}
                          placeholder="List any known allergies (e.g., Penicillin, Peanuts)"
                          className="h-11 rounded-xl border-slate-200 dark:border-slate-700 focus:border-primary focus:ring-2 focus:ring-primary/20"
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            </div>

            {/* Sidebar - Responsive */}
            <div className="space-y-4 md:space-y-6">
              {/* Health Statistics - Enhanced */}
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.4, delay: 0.3 }}
              >
                <Card className="rounded-2xl border-slate-200/60 dark:border-slate-800 shadow-lg hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-white via-white to-slate-50/50 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900/50">
                  <CardHeader className="pb-4 border-b border-slate-100 dark:border-slate-800">
                    <CardTitle className="flex items-center gap-2 text-lg md:text-xl font-bold text-slate-900 dark:text-slate-100">
                      <div className="p-2 rounded-xl bg-gradient-to-br from-primary/20 to-primary/10">
                        <Activity className="h-5 w-5 text-primary" />
                      </div>
                      Health Statistics
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 p-4 md:p-6">
                    {healthStats.map((stat, index) => (
                      <motion.div
                        key={stat.label}
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.3, delay: 0.4 + index * 0.1 }}
                        className={`relative overflow-hidden p-4 bg-gradient-to-br ${stat.bgGradient} rounded-2xl border border-slate-100 dark:border-slate-800 hover:shadow-md hover:scale-[1.02] transition-all duration-200 cursor-pointer group`}
                      >
                        <div className="flex items-center justify-between relative z-10">
                          <div className="flex items-center gap-3">
                            <div className={`p-3 rounded-xl ${stat.iconBg} shadow-sm group-hover:scale-110 transition-transform duration-200`}>
                              <stat.icon className={`h-5 w-5 ${stat.color}`} />
                            </div>
                            <span className="text-sm md:text-base font-semibold text-slate-700 dark:text-slate-300">
                              {stat.label}
                            </span>
                          </div>
                          <span className={`text-2xl md:text-3xl font-bold ${stat.color}`}>
                            {stat.value}
                          </span>
                        </div>
                        <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-white/40 to-transparent dark:from-white/5 rounded-full -translate-y-12 translate-x-12 opacity-50 group-hover:opacity-100 transition-opacity"></div>
                      </motion.div>
                    ))}
                  </CardContent>
                </Card>
              </motion.div>

              {/* Account Status - Enhanced */}
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.4, delay: 0.5 }}
              >
                <Card className="rounded-2xl border-slate-200/60 dark:border-slate-800 shadow-lg hover:shadow-xl transition-all duration-300 bg-gradient-to-br from-white via-white to-purple-50/30 dark:from-slate-900 dark:via-slate-900 dark:to-purple-900/10">
                  <CardHeader className="pb-4 border-b border-slate-100 dark:border-slate-800">
                    <CardTitle className="flex items-center gap-2 text-lg md:text-xl font-bold text-slate-900 dark:text-slate-100">
                      <div className="p-2 rounded-xl bg-gradient-to-br from-purple-500/20 to-purple-500/10">
                        <Award className="h-5 w-5 text-purple-500" />
                      </div>
                      Account Status
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 p-4 md:p-6">
                    {/* Account Type */}
                    <motion.div 
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.6 }}
                      className="flex items-center justify-between p-4 bg-white dark:bg-slate-800/50 rounded-xl shadow-sm hover:shadow-md transition-shadow border border-slate-100 dark:border-slate-800"
                    >
                      <div className="flex items-center gap-2.5">
                        <UserCircle2 className="h-4.5 w-4.5 text-slate-400" />
                        <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Account Type</span>
                      </div>
                      <Badge className="rounded-full px-3 py-1.5 bg-gradient-to-r from-primary to-primary/80 text-white font-semibold border-0 shadow-sm">
                        Patient
                      </Badge>
                    </motion.div>

                    {/* Member Since */}
                    <motion.div 
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.7 }}
                      className="flex items-center justify-between p-4 bg-white dark:bg-slate-800/50 rounded-xl shadow-sm hover:shadow-md transition-shadow border border-slate-100 dark:border-slate-800"
                    >
                      <div className="flex items-center gap-2.5">
                        <Clock className="h-4.5 w-4.5 text-slate-400" />
                        <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Member Since</span>
                      </div>
                      <span className="text-sm font-bold text-slate-900 dark:text-slate-100">Jan 2024</span>
                    </motion.div>

                    {/* Account Status */}
                    <motion.div 
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.8 }}
                      className="flex items-center justify-between p-4 bg-white dark:bg-slate-800/50 rounded-xl shadow-sm hover:shadow-md transition-shadow border border-slate-100 dark:border-slate-800"
                    >
                      <div className="flex items-center gap-2.5">
                        <Shield className="h-4.5 w-4.5 text-slate-400" />
                        <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Status</span>
                      </div>
                      <Badge className="rounded-full px-3 py-1.5 bg-gradient-to-r from-green-500 to-emerald-500 text-white font-semibold border-0 shadow-sm flex items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Active
                      </Badge>
                    </motion.div>

                    {/* Email Verification */}
                    <motion.div 
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.9 }}
                      className="flex items-center justify-between p-4 bg-white dark:bg-slate-800/50 rounded-xl shadow-sm hover:shadow-md transition-shadow border border-slate-100 dark:border-slate-800"
                    >
                      <div className="flex items-center gap-2.5">
                        <Mail className="h-4.5 w-4.5 text-slate-400" />
                        <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Email Status</span>
                      </div>
                      <Badge className="rounded-full px-3 py-1.5 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 font-semibold border-0 flex items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Verified
                      </Badge>
                    </motion.div>

                    {/* Change Password Button */}
                    <motion.div 
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 1.0 }}
                      className="pt-3 border-t border-slate-100 dark:border-slate-800"
                    >
                      <Button
                        variant="outline"
                        className="w-full h-11 rounded-xl border-2 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 hover:border-primary/50 hover:scale-[1.02] transition-all duration-200 group"
                        onClick={() => setShowPasswordDialog(true)}
                      >
                        <Lock className="h-4 w-4 mr-2 group-hover:scale-110 transition-transform" />
                        Change Password
                      </Button>
                    </motion.div>
                  </CardContent>
                </Card>
              </motion.div>
            </div>
          </div>
          )}
        </div>
      </div>

      {/* Image Crop Dialog - Enhanced & Responsive */}
      <Dialog open={showImageDialog} onOpenChange={setShowImageDialog}>
        <DialogContent className="max-w-[95vw] sm:max-w-[500px] p-0 rounded-2xl overflow-hidden">
          <DialogHeader className="p-4 sm:p-6 pb-3 border-b border-slate-100 dark:border-slate-800">
            <DialogTitle className="text-lg md:text-xl font-bold text-slate-900 dark:text-slate-100">
              Edit Profile Photo
            </DialogTitle>
          </DialogHeader>
          <div className="p-4 sm:p-6 space-y-4">
            {selectedImage && (
              <div className="relative w-full h-[50vh] sm:h-[350px] bg-slate-100 dark:bg-slate-800 rounded-xl overflow-hidden">
                <Cropper
                  image={selectedImage}
                  crop={crop}
                  zoom={zoom}
                  aspect={1}
                  onCropChange={setCrop}
                  onZoomChange={setZoom}
                  onCropComplete={onCropComplete}
                  cropShape="round"
                  showGrid={false}
                />
              </div>
            )}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Zoom</Label>
                <span className="text-xs font-medium text-slate-500">{Math.round(zoom * 100)}%</span>
              </div>
              <input
                type="range"
                min={1}
                max={3}
                step={0.1}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-primary"
              />
            </div>
          </div>
          <DialogFooter className="flex-col-reverse sm:flex-row gap-2 p-4 sm:p-6 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setShowImageDialog(false);
                setSelectedImage(null);
              }}
              className="w-full sm:w-auto h-11 rounded-xl border-2"
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleSaveCroppedImage}
              className="w-full sm:w-auto h-11 rounded-xl bg-gradient-to-r from-primary to-primary/90 font-semibold shadow-lg hover:shadow-xl hover:scale-[1.02] transition-all"
            >
              Apply Photo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Password Change Dialog - Enhanced & Responsive */}
      <Dialog open={showPasswordDialog} onOpenChange={setShowPasswordDialog}>
        <DialogContent className="max-w-[95vw] sm:max-w-[500px] p-0 rounded-2xl">
          <DialogHeader className="p-4 sm:p-6 pb-3 border-b border-slate-100 dark:border-slate-800">
            <DialogTitle className="flex items-center gap-2 text-lg md:text-xl font-bold text-slate-900 dark:text-slate-100">
              <div className="p-2 rounded-xl bg-primary/10">
                <Shield className="h-5 w-5 text-primary" />
              </div>
              Change Password
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handlePasswordReset}>
            <div className="space-y-4 p-4 sm:p-6">
              <div className="space-y-2">
                <Label htmlFor="currentPassword" className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Current Password
                </Label>
                <Input
                  id="currentPassword"
                  type="password"
                  value={passwordData.currentPassword}
                  onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                  placeholder="Enter current password"
                  required
                  className="h-11 rounded-xl border-slate-200 dark:border-slate-700 focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="newPassword" className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  New Password
                </Label>
                <Input
                  id="newPassword"
                  type="password"
                  value={passwordData.newPassword}
                  onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                  placeholder="Enter new password (min 6 characters)"
                  required
                  minLength={6}
                  className="h-11 rounded-xl border-slate-200 dark:border-slate-700 focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirmPassword" className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Confirm New Password
                </Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  value={passwordData.confirmPassword}
                  onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                  placeholder="Confirm new password"
                  required
                  minLength={6}
                  className="h-11 rounded-xl border-slate-200 dark:border-slate-700 focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>
            </div>
            <DialogFooter className="flex-col-reverse sm:flex-row gap-2 p-4 sm:p-6 pt-3 border-t border-slate-100 dark:border-slate-800">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setShowPasswordDialog(false);
                  setPasswordData({
                    currentPassword: '',
                    newPassword: '',
                    confirmPassword: ''
                  });
                }}
                className="w-full sm:w-auto h-11 rounded-xl border-2"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="w-full sm:w-auto h-11 rounded-xl bg-gradient-to-r from-primary to-primary/90 font-semibold shadow-lg hover:shadow-xl hover:scale-[1.02] transition-all"
              >
                Change Password
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default PatientProfile;
