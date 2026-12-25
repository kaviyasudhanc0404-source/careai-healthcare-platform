import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { apiFetch } from '@/lib/api';
import { useProfilePhoto } from '@/hooks/useProfilePhoto';
import {
  User,
  Mail,
  Phone,
  Calendar,
  Shield,
  Edit,
  Save,
  X,
  Lock,
  Eye,
  EyeOff,
  Camera,
  Check,
  AlertCircle
} from 'lucide-react';

const AdminProfile: React.FC = () => {
  const { user, updateUser } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const profilePhoto = useProfilePhoto();

  const [profile, setProfile] = useState({
    name: user?.name || '',
    email: user?.email || '',
    username: user?.username || '',
    phone: ''
  });

  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });

  useEffect(() => {
    fetchProfile();
  }, []);

  useEffect(() => {
    if (user) {
      setProfile({
        name: user.name || '',
        email: user.email || '',
        username: user.username || '',
        phone: user.phone || ''
      });
    }
  }, [user]);

  const fetchProfile = async () => {
    try {
      const response = await apiFetch<{ user: any }>('/api/auth/me');
      if (response.user) {
        setProfile({
          name: response.user.name || '',
          email: response.user.email || '',
          username: response.user.username || '',
          phone: response.user.phone || ''
        });
      }
    } catch (error) {
      console.error('Failed to fetch profile:', error);
    }
  };

  const handleSaveProfile = async () => {
    setIsLoading(true);
    try {
      const response = await apiFetch<{ user: any; message: string }>('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          name: profile.name,
          email: profile.email,
          username: profile.username,
          phone: profile.phone
        })
      });
      
      toast.success('Profile updated successfully!');
      
      updateUser({
        name: response.user.name,
        email: response.user.email
      });
      
      await fetchProfile();
      
      setIsEditing(false);
    } catch (error: any) {
      toast.error(error.message || 'Failed to update profile');
    } finally {
      setIsLoading(false);
    }
  };

  const handleChangePassword = async () => {
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      toast.error('New passwords do not match');
      return;
    }

    if (passwordData.newPassword.length < 8) {
      toast.error('Password must be at least 8 characters long');
      return;
    }

    setIsLoading(true);
    try {
      await apiFetch('/api/auth/change-password', {
        method: 'PUT',
        body: JSON.stringify({
          currentPassword: passwordData.currentPassword,
          newPassword: passwordData.newPassword
        })
      });
      
      toast.success('Password changed successfully!');
      setPasswordData({
        currentPassword: '',
        newPassword: '',
        confirmPassword: ''
      });
      setIsChangingPassword(false);
    } catch (error: any) {
      toast.error(error.message || 'Failed to change password');
    } finally {
      setIsLoading(false);
    }
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase();
  };

  // Password strength indicator
  const getPasswordStrength = (password: string) => {
    if (!password) return { strength: 0, label: '' };
    let strength = 0;
    if (password.length >= 8) strength++;
    if (password.length >= 12) strength++;
    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) strength++;
    if (/\d/.test(password)) strength++;
    if (/[^a-zA-Z0-9]/.test(password)) strength++;

    const labels = ['', 'Weak', 'Fair', 'Good', 'Strong', 'Very Strong'];
    const colors = ['', 'text-red-500', 'text-orange-500', 'text-yellow-500', 'text-green-500', 'text-emerald-500'];
    
    return { strength, label: labels[strength], color: colors[strength] };
  };

  const passwordStrength = getPasswordStrength(passwordData.newPassword);

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-muted/20 to-background p-4 sm:p-6 md:p-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="max-w-5xl mx-auto space-y-6"
      >
        {/* Header */}
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
        >
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold bg-gradient-to-r from-primary via-primary/80 to-primary/60 bg-clip-text text-transparent">
              Admin Profile
            </h1>
            <p className="text-muted-foreground mt-1 text-sm sm:text-base">
              Manage your account information and settings
            </p>
          </div>
          <Badge 
            variant="secondary" 
            className="flex items-center gap-2 w-fit px-4 py-2 shadow-sm border border-primary/20"
          >
            <Shield className="h-4 w-4" />
            <span className="font-medium">
              {user?.superAdmin ? 'Super Administrator' : 'Administrator'}
            </span>
          </Badge>
        </motion.div>

        {/* Profile Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <Card className="shadow-lg border-primary/10 hover:shadow-xl transition-shadow duration-300 overflow-hidden">
            <CardHeader className="bg-gradient-to-r from-primary/5 via-primary/3 to-transparent">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <CardTitle className="text-xl sm:text-2xl flex items-center gap-2">
                    <User className="h-5 w-5" />
                    Profile Information
                  </CardTitle>
                  <CardDescription className="text-sm mt-1">
                    Update your personal details and contact information
                  </CardDescription>
                </div>
                {!isEditing && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsEditing(true)}
                    className="flex items-center gap-2 hover:bg-primary hover:text-primary-foreground transition-all duration-200"
                  >
                    <Edit className="h-4 w-4" />
                    <span className="hidden sm:inline">Edit Profile</span>
                    <span className="sm:hidden">Edit</span>
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-6 sm:space-y-8 pt-6">
              {/* Avatar Section */}
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
                <div className="relative group">
                  <motion.div
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    transition={{ type: "spring", stiffness: 400, damping: 17 }}
                  >
                    <Avatar 
                      className="h-28 w-28 sm:h-32 sm:w-32 border-4 border-primary/20 cursor-pointer hover:border-primary/40 transition-all duration-300 shadow-lg ring-4 ring-primary/5 hover:ring-primary/10"
                      onClick={profilePhoto.view}
                    >
                      {profilePhoto.url ? (
                        <AvatarImage src={profilePhoto.url} alt={profile.name} className="object-cover" />
                      ) : (
                        <AvatarFallback className="text-3xl sm:text-4xl font-bold bg-gradient-to-br from-primary to-primary/60 text-white">
                          {getInitials(profile.name || 'Admin')}
                        </AvatarFallback>
                      )}
                    </Avatar>
                  </motion.div>
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: "spring", stiffness: 260, damping: 20 }}
                  >
                    <Button
                      size="icon"
                      variant="default"
                      className="absolute -bottom-2 -right-2 h-11 w-11 rounded-full shadow-lg hover:shadow-xl transition-all duration-200 ring-2 ring-background"
                      onClick={profilePhoto.choose}
                      disabled={profilePhoto.busy}
                      aria-label="Change profile photo"
                      type="button"
                    >
                      <Camera className="h-5 w-5" />
                    </Button>
                  </motion.div>
                </div>
                <div className="flex-1 text-center sm:text-left space-y-3">
                  <h3 className="text-xl sm:text-2xl font-bold bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
                    {profile.name}
                  </h3>
                  <p className="text-sm sm:text-base text-muted-foreground flex items-center justify-center sm:justify-start gap-2">
                    <Mail className="h-4 w-4" />
                    {profile.email}
                  </p>
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <Badge variant="outline" className="text-xs border-primary/20 hover:border-primary/40 transition-colors hover:bg-primary/5">
                      <User className="h-3 w-3 mr-1" />
                      {profile.username}
                    </Badge>
                    <Badge variant="outline" className="text-xs border-primary/20 hover:border-primary/40 transition-colors hover:bg-primary/5">
                      <Calendar className="h-3 w-3 mr-1" />
                      Joined {new Date(user?.createdAt || Date.now()).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric'
                      })}
                    </Badge>
                  </div>
                </div>
              </div>

              <Separator className="my-6" />

              {/* Profile Fields */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <motion.div 
                  className="space-y-2"
                  whileHover={{ scale: isEditing ? 1.01 : 1 }}
                  transition={{ type: "spring", stiffness: 400, damping: 17 }}
                >
                  <Label htmlFor="name" className="text-sm font-medium flex items-center gap-2">
                    <User className="h-3.5 w-3.5" />
                    Admin Name
                  </Label>
                  <div className="relative group">
                    <Input
                      id="name"
                      value={profile.name}
                      onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                      disabled={!isEditing}
                      className="transition-all duration-200 focus:ring-2 focus:ring-primary/20 hover:border-primary/40"
                    />
                  </div>
                </motion.div>

                <motion.div 
                  className="space-y-2"
                  whileHover={{ scale: isEditing ? 1.01 : 1 }}
                  transition={{ type: "spring", stiffness: 400, damping: 17 }}
                >
                  <Label htmlFor="username" className="text-sm font-medium flex items-center gap-2">
                    <User className="h-3.5 w-3.5" />
                    Username
                  </Label>
                  <div className="relative group">
                    <Input
                      id="username"
                      value={profile.username}
                      onChange={(e) => setProfile({ ...profile, username: e.target.value })}
                      disabled={!isEditing}
                      className="transition-all duration-200 focus:ring-2 focus:ring-primary/20 hover:border-primary/40"
                    />
                  </div>
                </motion.div>

                <motion.div 
                  className="space-y-2"
                  whileHover={{ scale: isEditing ? 1.01 : 1 }}
                  transition={{ type: "spring", stiffness: 400, damping: 17 }}
                >
                  <Label htmlFor="email" className="text-sm font-medium flex items-center gap-2">
                    <Mail className="h-3.5 w-3.5" />
                    Email Address
                  </Label>
                  <div className="relative group">
                    <Input
                      id="email"
                      type="email"
                      value={profile.email}
                      onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                      disabled={!isEditing}
                      className="transition-all duration-200 focus:ring-2 focus:ring-primary/20 hover:border-primary/40"
                    />
                  </div>
                </motion.div>

                <motion.div 
                  className="space-y-2"
                  whileHover={{ scale: isEditing ? 1.01 : 1 }}
                  transition={{ type: "spring", stiffness: 400, damping: 17 }}
                >
                  <Label htmlFor="phone" className="text-sm font-medium flex items-center gap-2">
                    <Phone className="h-3.5 w-3.5" />
                    Phone Number
                  </Label>
                  <div className="relative group">
                    <Input
                      id="phone"
                      value={profile.phone}
                      onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                      disabled={!isEditing}
                      placeholder="Enter phone number"
                      className="transition-all duration-200 focus:ring-2 focus:ring-primary/20 hover:border-primary/40"
                    />
                  </div>
                </motion.div>
              </div>

              {/* Action Buttons */}
              <AnimatePresence>
                {isEditing && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.2 }}
                    className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-4 border-t"
                  >
                    <Button
                      onClick={handleSaveProfile}
                      disabled={isLoading}
                      className="flex items-center justify-center gap-2 hover:shadow-lg transition-all duration-200"
                    >
                      {isLoading ? (
                        <>
                          <motion.div
                            animate={{ rotate: 360 }}
                            transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                          >
                            <AlertCircle className="h-4 w-4" />
                          </motion.div>
                          Saving...
                        </>
                      ) : (
                        <>
                          <Save className="h-4 w-4" />
                          Save Changes
                        </>
                      )}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setIsEditing(false);
                        if (user) {
                          setProfile({
                            name: user.name || '',
                            email: user.email || '',
                            username: user.username || '',
                            phone: user.phone || ''
                          });
                        }
                      }}
                      disabled={isLoading}
                      className="flex items-center justify-center gap-2 hover:bg-destructive hover:text-destructive-foreground transition-all duration-200"
                    >
                      <X className="h-4 w-4" />
                      Cancel
                    </Button>
                  </motion.div>
                )}
              </AnimatePresence>
            </CardContent>
          </Card>
        </motion.div>

        {/* Security Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          <Card className="shadow-lg border-primary/10 hover:shadow-xl transition-shadow duration-300 overflow-hidden">
            <CardHeader className="bg-gradient-to-r from-primary/5 via-primary/3 to-transparent">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <CardTitle className="text-xl sm:text-2xl flex items-center gap-2">
                    <Lock className="h-5 w-5" />
                    Security Settings
                  </CardTitle>
                  <CardDescription className="text-sm mt-1">
                    Manage your password and security preferences
                  </CardDescription>
                </div>
                {!isChangingPassword && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsChangingPassword(true)}
                    className="flex items-center gap-2 hover:bg-primary hover:text-primary-foreground transition-all duration-200"
                  >
                    <Lock className="h-4 w-4" />
                    <span className="hidden sm:inline">Change Password</span>
                    <span className="sm:hidden">Change</span>
                  </Button>
                )}
              </div>
            </CardHeader>
            <AnimatePresence>
              {isChangingPassword && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.3 }}
                >
                  <CardContent className="space-y-6 pt-6">
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="currentPassword" className="text-sm font-medium flex items-center gap-2">
                          <Lock className="h-3.5 w-3.5" />
                          Current Password
                        </Label>
                        <div className="relative group">
                          <Input
                            id="currentPassword"
                            type={showCurrentPassword ? 'text' : 'password'}
                            value={passwordData.currentPassword}
                            onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                            className="pr-10 transition-all duration-200 focus:ring-2 focus:ring-primary/20 hover:border-primary/40"
                            placeholder="Enter current password"
                          />
                          <button
                            type="button"
                            onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary transition-colors"
                          >
                            {showCurrentPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="newPassword" className="text-sm font-medium flex items-center gap-2">
                          <Lock className="h-3.5 w-3.5" />
                          New Password
                        </Label>
                        <div className="relative group">
                          <Input
                            id="newPassword"
                            type={showNewPassword ? 'text' : 'password'}
                            value={passwordData.newPassword}
                            onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                            className="pr-10 transition-all duration-200 focus:ring-2 focus:ring-primary/20 hover:border-primary/40"
                            placeholder="Enter new password (min 8 characters)"
                          />
                          <button
                            type="button"
                            onClick={() => setShowNewPassword(!showNewPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary transition-colors"
                          >
                            {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                        {passwordData.newPassword && (
                          <motion.div
                            initial={{ opacity: 0, y: -5 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="flex items-center gap-2 text-xs"
                          >
                            <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${(passwordStrength.strength / 5) * 100}%` }}
                                transition={{ duration: 0.3 }}
                                className={`h-full ${
                                  passwordStrength.strength <= 2 ? 'bg-red-500' :
                                  passwordStrength.strength <= 3 ? 'bg-yellow-500' :
                                  'bg-green-500'
                                }`}
                              />
                            </div>
                            <span className={passwordStrength.color + " font-medium"}>
                              {passwordStrength.label}
                            </span>
                          </motion.div>
                        )}
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="confirmPassword" className="text-sm font-medium flex items-center gap-2">
                          <Check className="h-3.5 w-3.5" />
                          Confirm New Password
                        </Label>
                        <div className="relative group">
                          <Input
                            id="confirmPassword"
                            type={showConfirmPassword ? 'text' : 'password'}
                            value={passwordData.confirmPassword}
                            onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                            className="pr-10 transition-all duration-200 focus:ring-2 focus:ring-primary/20 hover:border-primary/40"
                            placeholder="Re-enter new password"
                          />
                          <button
                            type="button"
                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary transition-colors"
                          >
                            {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                        {passwordData.confirmPassword && (
                          <motion.div
                            initial={{ opacity: 0, y: -5 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="flex items-center gap-2 text-xs"
                          >
                            {passwordData.newPassword === passwordData.confirmPassword ? (
                              <span className="text-green-500 flex items-center gap-1">
                                <Check className="h-3 w-3" />
                                Passwords match
                              </span>
                            ) : (
                              <span className="text-red-500 flex items-center gap-1">
                                <X className="h-3 w-3" />
                                Passwords do not match
                              </span>
                            )}
                          </motion.div>
                        )}
                      </div>
                    </div>

                    <motion.div 
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.2 }}
                      className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-4 border-t"
                    >
                      <Button
                        onClick={handleChangePassword}
                        disabled={isLoading}
                        className="flex items-center justify-center gap-2 hover:shadow-lg transition-all duration-200"
                      >
                        {isLoading ? (
                          <>
                            <motion.div
                              animate={{ rotate: 360 }}
                              transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                            >
                              <AlertCircle className="h-4 w-4" />
                            </motion.div>
                            Updating...
                          </>
                        ) : (
                          <>
                            <Lock className="h-4 w-4" />
                            Update Password
                          </>
                        )}
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => {
                          setIsChangingPassword(false);
                          setPasswordData({
                            currentPassword: '',
                            newPassword: '',
                            confirmPassword: ''
                          });
                        }}
                        disabled={isLoading}
                        className="flex items-center justify-center gap-2 hover:bg-destructive hover:text-destructive-foreground transition-all duration-200"
                      >
                        <X className="h-4 w-4" />
                        Cancel
                      </Button>
                    </motion.div>
                  </CardContent>
                </motion.div>
              )}
            </AnimatePresence>
          </Card>
        </motion.div>
      </motion.div>

      {profilePhoto.dialog}
    </div>
  );
};

export default AdminProfile;
