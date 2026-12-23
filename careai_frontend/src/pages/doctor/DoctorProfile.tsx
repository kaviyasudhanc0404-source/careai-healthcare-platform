import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DoctorApprovalStatus } from '@/components/DoctorApprovalStatus';
import { useAuth } from '@/contexts/AuthContext';
import { motion } from 'framer-motion';
import Cropper from 'react-easy-crop';
import {
  User,
  MapPin,
  Star,
  DollarSign,
  Shield,
  Camera,
  Save,
  ArrowLeft,
  Edit,
  Briefcase,
  Award,
  GraduationCap,
  Languages,
  AlertCircle,
  Lock
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import DoctorSidebar from '@/components/doctor/DoctorSidebar';
import NotificationDropdown from '@/components/NotificationDropdown';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api';

const DoctorProfile: React.FC = () => {
  const navigate = useNavigate();
  const { user, updateUser } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [showImageDialog, setShowImageDialog] = useState(false);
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
  
  // Profile state - Initialize with user context data
  const [profile, setProfile] = useState({
    name: user?.name || '',
    email: user?.email || '',
    username: user?.username || '',
    phone: user?.phone || '',
    dateOfBirth: '',
    gender: '',
    upiId: '',
    address: '',
    specialization: user?.specialization || '',
    experience: user?.experience || 0,
    rating: 0,
    consultationFee: user?.fee || 0,
    bio: '',
    languages: [] as string[],
    education: '',
    certifications: [] as string[],
    isApproved: false,
    isBlocked: false,
    profileCompleted: false,
    canWork: false,
    avatar: user?.avatar || '',
    createdAt: undefined as string | undefined
  });

  // Update profile when user context changes
  useEffect(() => {
    if (user) {
      setProfile(prev => ({
        ...prev,
        email: prev.email || user.email || '',
        username: prev.username || user.username || '',
        phone: prev.phone || user.phone || '',
        specialization: prev.specialization || user.specialization || '',
        experience: prev.experience || user.experience || 0,
        consultationFee: prev.consultationFee || user.fee || 0
      }));
    }
  }, [user]);

  const [newLanguage, setNewLanguage] = useState('');
  const [newCertification, setNewCertification] = useState('');

  useEffect(() => {
    fetchDoctorProfile();
  }, []);

  const fetchDoctorProfile = async () => {
    try {
      setLoading(true);
      const response = await apiFetch<{ doctor: any }>('/api/doctors/profile');
      const doctorData = response.doctor;
      
      // Only update fields that have data from API, preserve user context for empty fields
      const formattedDate = doctorData.dateOfBirth 
        ? new Date(doctorData.dateOfBirth).toISOString().split('T')[0] 
        : '';
      
      setProfile(prev => ({
        name: doctorData.name || prev.name,
        email: doctorData.email || prev.email,
        username: doctorData.username || prev.username,
        phone: doctorData.phone || prev.phone,
        dateOfBirth: formattedDate || prev.dateOfBirth,
        gender: doctorData.gender || prev.gender,
        upiId: doctorData.upiId || prev.upiId,
        address: doctorData.address || prev.address,
        specialization: doctorData.specialization || prev.specialization,
        experience: doctorData.experience || prev.experience,
        rating: doctorData.rating || prev.rating,
        consultationFee: doctorData.fee || prev.consultationFee,
        bio: doctorData.bio || prev.bio,
        languages: doctorData.languages && doctorData.languages.length > 0 ? doctorData.languages : prev.languages,
        education: doctorData.education || prev.education,
        certifications: doctorData.certifications && doctorData.certifications.length > 0 ? doctorData.certifications : prev.certifications,
        isApproved: doctorData.isApproved ?? prev.isApproved,
        isBlocked: doctorData.isBlocked ?? prev.isBlocked,
        profileCompleted: doctorData.profileCompleted ?? prev.profileCompleted,
        canWork: doctorData.isApproved ?? prev.canWork,
        avatar: doctorData.avatar || prev.avatar,
        createdAt: doctorData.createdAt || prev.createdAt
      }));

      // Update avatar preview
      if (doctorData.avatar) {
        setAvatarPreview(doctorData.avatar);
      }
      
    } catch (error: any) {
      console.error('Error fetching doctor profile:', error);
      toast.error('Failed to load profile. Using default values.');
    } finally {
      setLoading(false);
    }
  };

  const addLanguage = () => {
    if (newLanguage.trim() && !profile.languages.includes(newLanguage.trim())) {
      setProfile(prev => ({
        ...prev,
        languages: [...prev.languages, newLanguage.trim()]
      }));
      setNewLanguage('');
    }
  };

  const removeLanguage = (lang: string) => {
    setProfile(prev => ({
      ...prev,
      languages: prev.languages.filter(l => l !== lang)
    }));
  };

  const addCertification = () => {
    if (newCertification.trim() && !profile.certifications.includes(newCertification.trim())) {
      setProfile(prev => ({
        ...prev,
        certifications: [...prev.certifications, newCertification.trim()]
      }));
      setNewCertification('');
    }
  };

  const removeCertification = (cert: string) => {
    setProfile(prev => ({
      ...prev,
      certifications: prev.certifications.filter(c => c !== cert)
    }));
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

  const handlePhotoClick = () => {
    fileInputRef.current?.click();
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

      // Create preview and open crop dialog
      const reader = new FileReader();
      reader.onloadend = () => {
        setSelectedImage(reader.result as string);
        setShowImageDialog(true);
        setCrop({ x: 0, y: 0 });
        setZoom(1);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAvatarClick = () => {
    if (avatarPreview || profile.avatar || user?.avatar) {
      setSelectedImage(avatarPreview || profile.avatar || user?.avatar || '');
      setShowImageDialog(true);
      setCrop({ x: 0, y: 0 });
      setZoom(1);
    }
  };

  const onCropComplete = (croppedArea: any, croppedAreaPixels: any) => {
    setCroppedAreaPixels(croppedAreaPixels);
  };

  const createImage = (url: string): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
      const image = new Image();
      image.addEventListener('load', () => resolve(image));
      image.addEventListener('error', (error) => reject(error));
      image.src = url;
    });

  const getCroppedImg = async (imageSrc: string, pixelCrop: any): Promise<string> => {
    const image = await createImage(imageSrc);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      throw new Error('No 2d context');
    }

    // Set canvas size to desired output size
    canvas.width = 300;
    canvas.height = 300;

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

    return canvas.toDataURL('image/jpeg', 0.9);
  };

  const handleSaveCroppedImage = async () => {
    if (!selectedImage || !croppedAreaPixels) {
      toast.error('Please adjust the crop area');
      return;
    }

    try {
      const croppedImage = await getCroppedImg(selectedImage, croppedAreaPixels);
      setAvatarPreview(croppedImage);
      setProfile(prev => ({ ...prev, avatar: croppedImage }));
      setShowImageDialog(false);
      toast.success('Photo updated. Click "Save Profile" to save changes.');
    } catch (e) {
      console.error(e);
      toast.error('Failed to crop image');
    }
  };

  const handleRemovePhoto = () => {
    setAvatarPreview(null);
    setProfile(prev => ({ ...prev, avatar: '' }));
    toast.success('Photo removed. Click "Save Profile" to save changes.');
  };

  const handleProfileUpdate = async () => {
    setIsLoading(true);
    try {
      
      await apiFetch('/api/doctors/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: profile.name,
          email: profile.email,
          phone: profile.phone,
          dateOfBirth: profile.dateOfBirth,
          gender: profile.gender,
          upiId: profile.upiId,
          address: profile.address,
          specialization: profile.specialization,
          experience: profile.experience,
          fee: profile.consultationFee,
          bio: profile.bio,
          languages: profile.languages,
          education: profile.education,
          certifications: profile.certifications,
          avatar: profile.avatar
        })
      });
      
      toast.success('Profile updated successfully!');
      
      // Update AuthContext with new profile data including avatar and email
      updateUser({
        email: profile.email,
        username: profile.username,
        phone: profile.phone,
        specialization: profile.specialization,
        experience: profile.experience,
        fee: profile.consultationFee,
        avatar: profile.avatar
      });
      
      setIsEditing(false);
      fetchDoctorProfile(); // Refresh profile data
    } catch (error: any) {
      console.error('Error saving profile:', error);
      toast.error(error.message || 'Failed to update profile');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      <DoctorSidebar />
      
      <div className="flex-1 lg:ml-64 w-full">
        <div className="p-4 sm:p-6 lg:p-8 max-w-[1600px] mx-auto">
          {/* Notification Icon - Fixed Top Right */}
          <div className="flex justify-end mb-4">
            <NotificationDropdown />
          </div>
          
          {/* Header with Back Button */}
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6"
          >
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/doctor/dashboard')}
              className="mb-4 hover:bg-white"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Dashboard
            </Button>
            
            <h1 className="text-2xl md:text-3xl font-semibold text-slate-900">Doctor Profile</h1>
            <p className="text-slate-600 mt-1">Manage your professional profile and availability</p>
          </motion.div>

          {/* Approval Status Banner - Only show after loading */}
          {!loading && (
            <DoctorApprovalStatus
              isApproved={profile.isApproved ?? false}
              profileCompleted={profile.profileCompleted ?? false}
              isBlocked={profile.isBlocked ?? false}
              createdAt={profile.createdAt}
            />
          )}

          {/* Profile Header Card - Top Summary */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
          >
            <Card className="border-slate-100 shadow-sm rounded-2xl mb-6 overflow-hidden">
              <CardContent className="p-6">
                {loading ? (
                  <div className="flex items-center justify-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2" style={{ borderBottomColor: '#30C4D8' }}></div>
                  </div>
                ) : (
                  <div className="flex items-center gap-4">
                    <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                      <Avatar 
                        className="h-20 w-20 md:h-24 md:w-24 cursor-pointer shadow-md" 
                        style={{ '--tw-ring-width': '4px', '--tw-ring-color': '#E5F9FC' } as any}
                        onClick={handleAvatarClick}
                      >
                        <AvatarImage src={avatarPreview || profile.avatar || user?.avatar} />
                        <AvatarFallback className="text-white text-2xl" style={{ backgroundColor: '#30C4D8' }}>
                          {profile.name?.charAt(0) || user?.name?.charAt(0) || 'D'}
                        </AvatarFallback>
                      </Avatar>
                    </motion.div>
                    <div className="flex-1">
                      <h2 className="text-xl md:text-2xl font-semibold text-slate-900">Dr. {profile.name || user?.name || profile.username}</h2>
                      <p className="font-medium text-base md:text-lg" style={{ color: '#30C4D8' }}>{profile.specialization || 'Specialist'}</p>
                      {profile.address && (
                        <p className="text-sm text-slate-600 flex items-center gap-1 mt-2">
                          <MapPin className="h-4 w-4 shrink-0" />
                          <span className="line-clamp-1">{profile.address}</span>
                        </p>
                      )}
                      {profile.bio && (
                        <p className="text-sm text-slate-600 mt-2 line-clamp-2">{profile.bio}</p>
                      )}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>

          <div className="grid lg:grid-cols-3 gap-6">
            {/* Left Column - Main Content */}
            <div className="lg:col-span-2 space-y-6">
              {/* Basic Information */}
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
              >
                <Card className="border-slate-100 shadow-sm rounded-2xl">
                  <CardHeader className="border-b border-slate-100 pb-4">
                    <div className="flex items-center justify-between flex-wrap gap-3">
                      <div className="flex items-center gap-2">
                        <User className="h-5 w-5" style={{ color: '#30C4D8' }} />
                        <CardTitle className="text-lg font-semibold">Basic Information</CardTitle>
                      </div>
                      {!isEditing ? (
                        <Button
                          size="sm"
                          onClick={() => setIsEditing(true)}
                          style={{ backgroundColor: '#30C4D8' }}
                          className="hover:opacity-90 text-white"
                        >
                          <Edit className="h-4 w-4 mr-2" />
                          Edit Profile
                        </Button>
                      ) : (
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setIsEditing(false);
                              fetchDoctorProfile();
                            }}
                          >
                            Cancel
                          </Button>
                          <Button
                            size="sm"
                            onClick={handleProfileUpdate}
                            disabled={isLoading}
                            style={{ backgroundColor: '#30C4D8' }}
                            className="hover:opacity-90 text-white"
                          >
                            <Save className="h-4 w-4 mr-2" />
                            {isLoading ? 'Saving...' : 'Save Profile'}
                          </Button>
                        </div>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="p-5 space-y-5">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoChange}
                      className="hidden"
                    />

                    {/* Photo Upload Section */}
                    <div className="flex items-center gap-4 p-4 bg-slate-50 rounded-xl">
                      <Avatar 
                        className="h-16 w-16 cursor-pointer hover:opacity-80 transition-opacity ring-2 ring-slate-200" 
                        onClick={handleAvatarClick}
                      >
                        <AvatarImage src={avatarPreview || profile.avatar || user?.avatar} />
                        <AvatarFallback style={{ backgroundColor: '#30C4D8' }} className="text-white">
                          {user?.name?.charAt(0) || 'D'}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1">
                        <p className="text-sm font-medium text-slate-900">Profile Photo</p>
                        <p className="text-xs text-slate-600 mb-2">Upload a professional photo for your profile</p>
                        <div className="flex gap-2">
                          <Button 
                            type="button"
                            variant="outline" 
                            size="sm" 
                            onClick={handlePhotoClick}
                            disabled={!isEditing}
                            className="h-8"
                          >
                            <Camera className="h-3 w-3 mr-1.5" />
                            Change Photo
                          </Button>
                          {(avatarPreview || profile.avatar) && (
                            <Button 
                              type="button"
                              variant="outline" 
                              size="sm" 
                              onClick={handleRemovePhoto}
                              disabled={!isEditing}
                              className="h-8 text-red-600 hover:text-red-700"
                            >
                              Remove
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Form Fields */}
                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="name" className="text-sm font-medium text-slate-600">Doctor Name</Label>
                        <Input
                          id="name"
                          value={profile.name}
                          onChange={(e) => setProfile(prev => ({ ...prev, name: e.target.value }))}
                          placeholder="Enter your full name"
                          disabled={!isEditing}
                          className="rounded-xl border-slate-200 focus:ring-2 focus:border-[#30C4D8]"
                          style={{ '--tw-ring-color': '#30C4D8' } as any}
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="username" className="text-sm font-medium text-slate-600">Username</Label>
                        <Input
                          id="username"
                          value={profile.username}
                          onChange={(e) => setProfile(prev => ({ ...prev, username: e.target.value }))}
                          placeholder="Choose a username"
                          disabled={!isEditing}
                          className="rounded-xl border-slate-200 focus:ring-2 focus:border-[#30C4D8]"
                          style={{ '--tw-ring-color': '#30C4D8' } as any}
                        />
                        <p className="text-xs text-slate-500">You can use this to login</p>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="email" className="text-sm font-medium text-slate-600">Email</Label>
                        <Input
                          id="email"
                          type="email"
                          value={profile.email}
                          onChange={(e) => setProfile(prev => ({ ...prev, email: e.target.value }))}
                          disabled={!isEditing}
                          placeholder="Enter your email"
                          className="rounded-xl border-slate-200 focus:ring-2 focus:border-[#30C4D8]"
                          style={{ '--tw-ring-color': '#30C4D8' } as any}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="phone" className="text-sm font-medium text-slate-600">Phone</Label>
                        <Input
                          id="phone"
                          value={profile.phone}
                          onChange={(e) => setProfile(prev => ({ ...prev, phone: e.target.value }))}
                          placeholder="Enter phone number"
                          disabled={!isEditing}
                          className="rounded-xl border-slate-200 focus:ring-2 focus:border-[#30C4D8]"
                          style={{ '--tw-ring-color': '#30C4D8' } as any}
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="dateOfBirth" className="text-sm font-medium text-slate-600">Date of Birth</Label>
                        <Input
                          id="dateOfBirth"
                          type="date"
                          value={profile.dateOfBirth ? new Date(profile.dateOfBirth).toISOString().split('T')[0] : ''}
                          onChange={(e) => setProfile(prev => ({ ...prev, dateOfBirth: e.target.value }))}
                          disabled={!isEditing}
                          className="rounded-xl border-slate-200 focus:ring-2 focus:border-[#30C4D8]"
                          style={{ '--tw-ring-color': '#30C4D8' } as any}
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="gender" className="text-sm font-medium text-slate-600">Gender</Label>
                        <Select
                          value={profile.gender}
                          onValueChange={(value) => setProfile(prev => ({ ...prev, gender: value }))}
                          disabled={!isEditing}
                        >
                          <SelectTrigger className="rounded-xl border-slate-200 focus:ring-2 focus:border-[#30C4D8]" style={{ '--tw-ring-color': '#30C4D8' } as any}>
                            <SelectValue placeholder="Select gender" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="male">Male</SelectItem>
                            <SelectItem value="female">Female</SelectItem>
                            <SelectItem value="other">Other</SelectItem>
                            <SelectItem value="prefer-not-to-say">Prefer not to say</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="upiId" className="text-sm font-medium text-slate-600">UPI ID</Label>
                        <Input
                          id="upiId"
                          value={profile.upiId}
                          onChange={(e) => setProfile(prev => ({ ...prev, upiId: e.target.value }))}
                          placeholder="Enter UPI ID (e.g., doctor@upi)"
                          disabled={!isEditing}
                          className="rounded-xl border-slate-200 focus:ring-2 focus:border-[#30C4D8]"
                          style={{ '--tw-ring-color': '#30C4D8' } as any}
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="specialization" className="text-sm font-medium text-slate-600">Specialization</Label>
                        <Select
                          value={profile.specialization}
                          onValueChange={(value) => setProfile(prev => ({ ...prev, specialization: value }))}
                          disabled={!isEditing}
                        >
                          <SelectTrigger className="rounded-xl border-slate-200 focus:ring-2 focus:border-[#30C4D8]" style={{ '--tw-ring-color': '#30C4D8' } as any}>
                            <SelectValue placeholder="Select specialization" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="General Medicine">General Medicine</SelectItem>
                            <SelectItem value="Anesthesiology">Anesthesiology</SelectItem>
                            <SelectItem value="Cardiology">Cardiology</SelectItem>
                            <SelectItem value="Dermatology">Dermatology</SelectItem>
                            <SelectItem value="Emergency Medicine">Emergency Medicine</SelectItem>
                            <SelectItem value="Endocrinology">Endocrinology</SelectItem>
                            <SelectItem value="Family Medicine">Family Medicine</SelectItem>
                            <SelectItem value="Gastroenterology">Gastroenterology</SelectItem>
                            <SelectItem value="Geriatrics">Geriatrics</SelectItem>
                            <SelectItem value="Hematology">Hematology</SelectItem>
                            <SelectItem value="Infectious Disease">Infectious Disease</SelectItem>
                            <SelectItem value="Internal Medicine">Internal Medicine</SelectItem>
                            <SelectItem value="Nephrology">Nephrology</SelectItem>
                            <SelectItem value="Neurology">Neurology</SelectItem>
                            <SelectItem value="Neurosurgery">Neurosurgery</SelectItem>
                            <SelectItem value="Obstetrics and Gynecology">Obstetrics and Gynecology</SelectItem>
                            <SelectItem value="Oncology">Oncology</SelectItem>
                            <SelectItem value="Ophthalmology">Ophthalmology</SelectItem>
                            <SelectItem value="Orthopedics">Orthopedics</SelectItem>
                            <SelectItem value="Otolaryngology (ENT)">Otolaryngology (ENT)</SelectItem>
                            <SelectItem value="Pathology">Pathology</SelectItem>
                            <SelectItem value="Pediatrics">Pediatrics</SelectItem>
                            <SelectItem value="Physical Medicine and Rehabilitation">Physical Medicine and Rehabilitation</SelectItem>
                            <SelectItem value="Plastic Surgery">Plastic Surgery</SelectItem>
                            <SelectItem value="Psychiatry">Psychiatry</SelectItem>
                            <SelectItem value="Pulmonology">Pulmonology</SelectItem>
                            <SelectItem value="Radiology">Radiology</SelectItem>
                            <SelectItem value="Rheumatology">Rheumatology</SelectItem>
                            <SelectItem value="Sports Medicine">Sports Medicine</SelectItem>
                            <SelectItem value="Surgery">Surgery</SelectItem>
                            <SelectItem value="Urology">Urology</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="address" className="text-sm font-medium text-slate-600">Address</Label>
                      <Input
                        id="address"
                        value={profile.address}
                        onChange={(e) => setProfile(prev => ({ ...prev, address: e.target.value }))}
                        placeholder="Enter your clinic/hospital address"
                        disabled={!isEditing}
                        className="rounded-xl border-slate-200 focus:ring-2 focus:border-[#30C4D8]"
                        style={{ '--tw-ring-color': '#30C4D8' } as any}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="bio" className="text-sm font-medium text-slate-600">Bio</Label>
                      <Textarea
                        id="bio"
                        value={profile.bio}
                        onChange={(e) => setProfile(prev => ({ ...prev, bio: e.target.value }))}
                        placeholder="Tell patients about your experience and approach to healthcare..."
                        rows={4}
                        disabled={!isEditing}
                        className="rounded-xl border-slate-200 focus:ring-2 focus:border-[#30C4D8] resize-none"
                        style={{ '--tw-ring-color': '#30C4D8' } as any}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="education" className="text-sm font-medium text-slate-600">Education</Label>
                      <Textarea
                        id="education"
                        value={profile.education}
                        onChange={(e) => setProfile(prev => ({ ...prev, education: e.target.value }))}
                        placeholder="Enter your educational qualifications (e.g., MD from Harvard Medical School)"
                        rows={2}
                        disabled={!isEditing}
                        className="rounded-xl border-slate-200 focus:ring-2 focus:border-[#30C4D8] resize-none"
                        style={{ '--tw-ring-color': '#30C4D8' } as any}
                      />
                    </div>

                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="experience" className="text-sm font-medium text-slate-600">Years of Experience</Label>
                        <Input
                          id="experience"
                          type="number"
                          value={profile.experience}
                          onChange={(e) => setProfile(prev => ({ ...prev, experience: parseInt(e.target.value) }))}
                          disabled={!isEditing}
                          className="rounded-xl border-slate-200 focus:ring-2 focus:border-[#30C4D8]"
                          style={{ '--tw-ring-color': '#30C4D8' } as any}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="fee" className="text-sm font-medium text-slate-600">Consultation Fee (₹)</Label>
                        <Input
                          id="fee"
                          type="number"
                          value={profile.consultationFee}
                          onChange={(e) => setProfile(prev => ({ ...prev, consultationFee: parseInt(e.target.value) }))}
                          disabled={!isEditing}
                          className="rounded-xl border-slate-200 focus:ring-2 focus:border-[#30C4D8]"
                          style={{ '--tw-ring-color': '#30C4D8' } as any}
                        />
                      </div>
                    </div>

                    {/* Certifications */}
                    <div className="space-y-3">
                      <Label className="text-sm font-medium text-slate-600 flex items-center gap-2">
                        <Award className="h-4 w-4" style={{ color: '#30C4D8' }} />
                        Certifications
                      </Label>
                      <div className="flex gap-2">
                        <Input
                          value={newCertification}
                          onChange={(e) => setNewCertification(e.target.value)}
                          placeholder="Add certification (e.g., Board Certified Internal Medicine)"
                          onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addCertification())}
                          disabled={!isEditing}
                          className="rounded-xl border-slate-200 focus:ring-2 focus:border-[#30C4D8]"
                          style={{ '--tw-ring-color': '#30C4D8' } as any}
                        />
                        <Button 
                          type="button" 
                          onClick={addCertification} 
                          variant="outline" 
                          disabled={!isEditing}
                          className="shrink-0"
                        >
                          Add
                        </Button>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {profile.certifications.length > 0 ? (
                          profile.certifications.map((cert, index) => (
                            <motion.span
                              key={index}
                              initial={{ scale: 0.8, opacity: 0 }}
                              animate={{ scale: 1, opacity: 1 }}
                              className="inline-flex items-center rounded-full px-3 py-1 text-xs font-medium hover:bg-slate-100 transition-colors"
                              style={{ backgroundColor: '#E5F9FC', color: '#0891A0' }}
                            >
                              {cert}
                              {isEditing && (
                                <button
                                  onClick={() => removeCertification(cert)}
                                  className="ml-1.5"
                                  style={{ color: '#0891A0' }}
                                  onMouseEnter={(e) => e.currentTarget.style.color = '#067080'}
                                  onMouseLeave={(e) => e.currentTarget.style.color = '#0891A0'}
                                >
                                  ×
                                </button>
                              )}
                            </motion.span>
                          ))
                        ) : (
                          <p className="text-sm text-slate-500">No certifications added yet</p>
                        )}
                      </div>
                    </div>

                    {/* Languages */}
                    <div className="space-y-3">
                      <Label className="text-sm font-medium text-slate-600 flex items-center gap-2">
                        <Languages className="h-4 w-4" style={{ color: '#30C4D8' }} />
                        Languages
                      </Label>
                      <div className="flex gap-2">
                        <Input
                          value={newLanguage}
                          onChange={(e) => setNewLanguage(e.target.value)}
                          placeholder="Add language (e.g., English, Spanish)"
                          onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addLanguage())}
                          disabled={!isEditing}
                          className="rounded-xl border-slate-200 focus:ring-2 focus:border-[#30C4D8]"
                          style={{ '--tw-ring-color': '#30C4D8' } as any}
                        />
                        <Button 
                          type="button" 
                          onClick={addLanguage} 
                          variant="outline" 
                          disabled={!isEditing}
                          className="shrink-0"
                        >
                          Add
                        </Button>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {profile.languages.length > 0 ? (
                          profile.languages.map((lang, index) => (
                            <motion.span
                              key={index}
                              initial={{ scale: 0.8, opacity: 0 }}
                              animate={{ scale: 1, opacity: 1 }}
                              className="inline-flex items-center rounded-full px-3 py-1 text-xs font-medium hover:bg-slate-100 transition-colors"
                              style={{ backgroundColor: '#E5F9FC', color: '#0891A0' }}
                            >
                              {lang}
                              {isEditing && (
                                <button
                                  onClick={() => removeLanguage(lang)}
                                  className="ml-1.5"
                                  style={{ color: '#0891A0' }}
                                  onMouseEnter={(e) => e.currentTarget.style.color = '#067080'}
                                  onMouseLeave={(e) => e.currentTarget.style.color = '#0891A0'}
                                >
                                  ×
                                </button>
                              )}
                            </motion.span>
                          ))
                        ) : (
                          <p className="text-sm text-slate-500">No languages added yet</p>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            </div>

            {/* Right Column - Stats & Professional Info (Sticky) */}
            <div className="lg:col-span-1 space-y-6 lg:sticky lg:top-8 lg:self-start">
              {/* Profile Stats */}
              <motion.div
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3 }}
              >
                <Card className="border-slate-100 shadow-sm rounded-2xl">
                  <CardHeader className="border-b border-slate-100 pb-4">
                    <div className="flex items-center gap-2">
                      <Star className="h-5 w-5" style={{ color: '#30C4D8' }} />
                      <CardTitle className="text-lg font-semibold">Profile Stats</CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent className="p-5 space-y-3">
                    <div className="flex items-center justify-between p-3 bg-amber-50 rounded-xl">
                      <div className="flex items-center gap-2">
                        <Star className="h-4 w-4 text-amber-600" />
                        <span className="text-sm font-medium text-slate-900">Rating</span>
                      </div>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
                        {profile.rating || 0}/5.0
                      </span>
                    </div>

                    <div className="flex items-center justify-between p-3 rounded-xl" style={{ backgroundColor: '#E5F9FC' }}>
                      <div className="flex items-center gap-2">
                        <Shield className="h-4 w-4" style={{ color: '#30C4D8' }} />
                        <span className="text-sm font-medium text-slate-900">Experience</span>
                      </div>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium" style={{ backgroundColor: '#B3E9F3', color: '#067080' }}>
                        {profile.experience || 0} years
                      </span>
                    </div>

                    <div className="flex items-center justify-between p-3 bg-blue-50 rounded-xl">
                      <div className="flex items-center gap-2">
                        <DollarSign className="h-4 w-4 text-blue-600" />
                        <span className="text-sm font-medium text-slate-900">Consultation Fee</span>
                      </div>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                        ₹{profile.consultationFee || 0}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>

              {/* Professional Info */}
              <motion.div
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.4 }}
              >
                <Card className="border-slate-100 shadow-sm rounded-2xl">
                  <CardHeader className="border-b border-slate-100 pb-4">
                    <div className="flex items-center gap-2">
                      <Briefcase className="h-5 w-5" style={{ color: '#30C4D8' }} />
                      <CardTitle className="text-lg font-semibold">Professional Info</CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent className="p-5 space-y-4">
                    {/* Work Status */}
                    <div className={`p-4 rounded-xl border-2 ${
                      profile.canWork 
                        ? 'bg-green-50 border-green-200' 
                        : 'bg-amber-50 border-amber-200'
                    }`}>
                      <div className="flex items-center gap-2 mb-2">
                        <Shield className={`h-5 w-5 ${profile.canWork ? 'text-green-600' : 'text-amber-600'}`} />
                        <span className="font-semibold text-sm text-slate-900">Professional Status</span>
                      </div>
                      <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${
                        profile.canWork 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-amber-100 text-amber-800'
                      }`}>
                        {profile.canWork ? 'Approved to Work' : 'Pending Approval'}
                      </span>
                      {!profile.canWork && (
                        <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                          Your profile and certifications are being reviewed by our admin team. 
                          You'll be able to accept appointments once approved.
                        </p>
                      )}
                    </div>

                    <Separator />

                    {/* Education */}
                    <div>
                      <Label className="text-sm font-semibold text-slate-900 flex items-center gap-2 mb-2">
                        <GraduationCap className="h-4 w-4" style={{ color: '#30C4D8' }} />
                        Education
                      </Label>
                      <div className="text-sm text-slate-600 bg-slate-50 p-3 rounded-lg">
                        {profile.education ? (
                          <ul className="list-disc list-inside space-y-1">
                            {profile.education.split('\n').filter(Boolean).map((edu, index) => (
                              <li key={index} className="leading-relaxed">{edu}</li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-slate-500">No education information added yet</p>
                        )}
                      </div>
                    </div>

                    <Separator />

                    {/* Certifications */}
                    <div>
                      <Label className="text-sm font-semibold text-slate-900 flex items-center gap-2 mb-2">
                        <Award className="h-4 w-4" style={{ color: '#30C4D8' }} />
                        Certifications
                      </Label>
                      <div className="space-y-2">
                        {profile.certifications.length > 0 ? (
                          <>
                            {profile.certifications.map((cert, index) => (
                              <div key={index} className="flex items-start gap-2 p-2 bg-slate-50 rounded-lg">
                                <div className="flex-1">
                                  <span className="text-sm font-medium text-slate-900 block">{cert}</span>
                                  <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-amber-100 text-amber-700 mt-1">
                                    Pending Validation
                                  </span>
                                </div>
                              </div>
                            ))}
                            <div className="bg-amber-50 border-2 border-amber-200 rounded-lg p-3 mt-2">
                              <div className="flex items-start gap-2">
                                <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                                <div>
                                  <p className="text-sm font-medium text-amber-900">Validation Required</p>
                                  <p className="text-xs text-amber-700 mt-1 leading-relaxed">
                                    Certifications need admin validation before accepting appointments.
                                  </p>
                                </div>
                              </div>
                            </div>
                          </>
                        ) : (
                          <p className="text-sm text-slate-500 bg-slate-50 p-3 rounded-lg">No certifications added yet</p>
                        )}
                      </div>
                    </div>

                    <Separator />

                    {/* Languages */}
                    <div>
                      <Label className="text-sm font-semibold text-slate-900 flex items-center gap-2 mb-2">
                        <Languages className="h-4 w-4" style={{ color: '#30C4D8' }} />
                        Languages
                      </Label>
                      <div className="flex flex-wrap gap-2">
                        {profile.languages.length > 0 ? (
                          profile.languages.map((lang, index) => (
                            <span
                              key={index}
                              className="inline-flex items-center rounded-full px-3 py-1 text-xs font-medium"
                              style={{ backgroundColor: '#E5F9FC', color: '#0891A0', borderWidth: '1px', borderColor: '#B3E9F3' }}
                            >
                              {lang}
                            </span>
                          ))
                        ) : (
                          <p className="text-sm text-slate-500 bg-slate-50 p-3 rounded-lg w-full">No languages added yet</p>
                        )}
                      </div>
                    </div>

                    <Separator />

                    {/* Change Password Button */}
                    <div>
                      <Button
                        variant="outline"
                        onClick={() => setShowPasswordDialog(true)}
                        className="w-full h-11 rounded-xl border-2 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                        style={{ borderColor: '#30C4D8', color: '#30C4D8' }}
                      >
                        <Lock className="h-4 w-4 mr-2" />
                        Change Password
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            </div>
          </div>
        </div>
      </div>

      {/* Password Change Dialog */}
      <Dialog open={showPasswordDialog} onOpenChange={setShowPasswordDialog}>
        <DialogContent className="max-w-[95vw] sm:max-w-[500px] p-0 rounded-2xl">
          <DialogHeader className="p-4 sm:p-6 pb-3 border-b border-slate-100">
            <DialogTitle className="flex items-center gap-2 text-lg md:text-xl font-bold text-slate-900">
              <div className="p-2 rounded-xl" style={{ backgroundColor: '#E5F9FC' }}>
                <Shield className="h-5 w-5" style={{ color: '#30C4D8' }} />
              </div>
              Change Password
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handlePasswordReset}>
            <div className="space-y-4 p-4 sm:p-6">
              <div className="space-y-2">
                <Label htmlFor="currentPassword" className="text-sm font-semibold text-slate-700">
                  Current Password
                </Label>
                <Input
                  id="currentPassword"
                  type="password"
                  value={passwordData.currentPassword}
                  onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                  placeholder="Enter current password"
                  required
                  className="h-11 rounded-xl border-slate-200 focus:border-[#30C4D8] focus:ring-2"
                  style={{ '--tw-ring-color': '#30C4D8' } as any}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="newPassword" className="text-sm font-semibold text-slate-700">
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
                  className="h-11 rounded-xl border-slate-200 focus:border-[#30C4D8] focus:ring-2"
                  style={{ '--tw-ring-color': '#30C4D8' } as any}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirmPassword" className="text-sm font-semibold text-slate-700">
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
                  className="h-11 rounded-xl border-slate-200 focus:border-[#30C4D8] focus:ring-2"
                  style={{ '--tw-ring-color': '#30C4D8' } as any}
                />
              </div>
            </div>
            <div className="flex flex-col-reverse sm:flex-row gap-2 p-4 sm:p-6 pt-3 border-t border-slate-100">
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
                className="w-full sm:w-auto h-11 rounded-xl font-semibold shadow-lg hover:shadow-xl hover:scale-[1.02] transition-all text-white"
                style={{ backgroundColor: '#30C4D8' }}
                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#1FA8BD'}
                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#30C4D8'}
              >
                Change Password
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Image Preview and Crop Dialog */}
      <Dialog open={showImageDialog} onOpenChange={setShowImageDialog}>
        <DialogContent className="max-w-[95vw] sm:max-w-lg p-0 rounded-2xl overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-4 border-b border-slate-100">
            <DialogTitle className="text-lg font-semibold">Crop Profile Photo</DialogTitle>
          </DialogHeader>
          
          <div className="px-6 pb-6">
            {/* Cropper Container */}
            <div className="relative w-full h-[50vh] sm:h-[400px] bg-slate-100 rounded-xl overflow-hidden mb-4">
              {selectedImage && (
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
              )}
            </div>

            {/* Zoom Control */}
            <div className="space-y-2 mb-4 p-4 bg-slate-50 rounded-xl">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-medium text-slate-900">Zoom Level</Label>
                <span className="text-xs text-slate-600">{zoom.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min={1}
                max={3}
                step={0.1}
                value={zoom}
                onChange={(e) => setZoom(parseFloat(e.target.value))}
                className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer"
                style={{ accentColor: '#30C4D8' }}
              />
            </div>

            {/* Action Buttons */}
            <div className="flex gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowImageDialog(false)}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleSaveCroppedImage}
                className="flex-1 text-white"
                style={{ backgroundColor: '#30C4D8' }}
                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#1FA8BD'}
                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#30C4D8'}
              >
                Apply
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default DoctorProfile;
