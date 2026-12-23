import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { TimePickerDropdown } from '@/components/ui/TimePickerDropdown';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Calendar,
  Save,
  Edit,
  ArrowLeft,
  Clock,
  Users,
  Video,
  UserCheck,
  Sparkles,
  CheckCircle2,
  XCircle,
  Info
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import DoctorSidebar from '@/components/doctor/DoctorSidebar';
import NotificationDropdown from '@/components/NotificationDropdown';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api';

// Helper function to format time
const formatTime = (time: string) => {
  const [hours, minutes] = time.split(':');
  const hour = parseInt(hours);
  const ampm = hour >= 12 ? 'PM' : 'AM';
  const displayHour = hour % 12 || 12;
  return `${displayHour}:${minutes} ${ampm}`;
};

const DoctorAvailability: React.FC = () => {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  const [isEditingAvailability, setIsEditingAvailability] = useState(false);
  const [loading, setLoading] = useState(true);

  // Availability state
  const [availability, setAvailability] = useState({
    monday: { enabled: true, start: '09:00', end: '17:00' },
    tuesday: { enabled: true, start: '09:00', end: '17:00' },
    wednesday: { enabled: true, start: '09:00', end: '17:00' },
    thursday: { enabled: true, start: '09:00', end: '17:00' },
    friday: { enabled: true, start: '09:00', end: '17:00' },
    saturday: { enabled: false, start: '09:00', end: '13:00' },
    sunday: { enabled: false, start: '09:00', end: '13:00' }
  });

  const [consultationTypes, setConsultationTypes] = useState<string[]>(['video', 'in-person']);

  useEffect(() => {
    fetchAvailability();
  }, []);

  const fetchAvailability = async () => {
    try {
      setLoading(true);
      const response = await apiFetch<{ doctor: any }>('/api/doctors/profile');
      const doctorData = response.doctor;

      // Set availability from API
      if (doctorData.availability && doctorData.availability.length > 0) {
        const availabilityMap: any = {};
        doctorData.availability.forEach((slot: any) => {
          availabilityMap[slot.day] = {
            enabled: slot.enabled,
            start: slot.start,
            end: slot.end
          };
        });
        setAvailability(prev => ({ ...prev, ...availabilityMap }));
      }

      // Set consultation types from API
      if (doctorData.consultationTypes && doctorData.consultationTypes.length > 0) {
        setConsultationTypes(doctorData.consultationTypes);
      }
    } catch (error: any) {
      console.error('Error fetching availability:', error);
      toast.error('Failed to load availability data.');
    } finally {
      setLoading(false);
    }
  };

  const handleAvailabilityUpdate = async () => {
    setIsLoading(true);
    try {
      const availabilityArray = Object.entries(availability).map(([day, data]) => ({
        day,
        enabled: data.enabled,
        start: data.start,
        end: data.end
      }));

      await apiFetch('/api/doctors/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          availability: availabilityArray,
          consultationTypes: consultationTypes
        })
      });
      toast.success('Availability updated successfully!');
      setIsEditingAvailability(false);
    } catch (error: any) {
      toast.error(error.message || 'Failed to update availability');
    } finally {
      setIsLoading(false);
    }
  };

  const updateAvailability = (day: string, field: string, value: any) => {
    setAvailability(prev => ({
      ...prev,
      [day]: {
        ...prev[day as keyof typeof prev],
        [field]: value
      }
    }));
  };

  const getEnabledDaysCount = () => {
    return Object.values(availability).filter(day => day.enabled).length;
  };

  const toggleConsultationType = (type: string) => {
    if (consultationTypes.includes(type)) {
      setConsultationTypes(consultationTypes.filter(t => t !== type));
    } else {
      setConsultationTypes([...consultationTypes, type]);
    }
  };

  return (
    <div className="flex min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-50/50">
      <DoctorSidebar />
      
      <div className="flex-1 lg:ml-64 w-full">
        <div className="p-3 sm:p-6 lg:p-8 max-w-6xl mx-auto">
          {/* Notification Icon - Fixed Top Right */}
          <div className="flex justify-end mb-4">
            <NotificationDropdown />
          </div>
          
          {/* Enhanced Header with Back Button */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="mb-6 sm:mb-8"
          >
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/doctor/dashboard')}
              className="mb-4 -ml-2 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors group"
            >
              <ArrowLeft className="h-4 w-4 mr-2 group-hover:-translate-x-1 transition-transform" />
              Back to Dashboard
            </Button>
            
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <div className="flex items-center gap-3 mb-2">
                  <div className="p-2 bg-gradient-to-br from-cyan-400 to-cyan-600 rounded-xl shadow-lg">
                    <Calendar className="h-6 w-6 text-white" />
                  </div>
                  <h1 className="text-2xl sm:text-4xl font-bold bg-gradient-to-r from-slate-900 to-slate-600 bg-clip-text text-transparent">
                    Availability Settings
                  </h1>
                </div>
                <p className="text-sm sm:text-base text-slate-600 ml-14">
                  Manage your consultation schedule and availability preferences
                </p>
              </div>
              
              {!loading && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.2 }}
                  className="flex items-center gap-2"
                >
                  <Badge 
                    variant="secondary" 
                    className="px-3 py-1.5 bg-cyan-50 text-cyan-700 border-cyan-200 font-semibold"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" />
                    {getEnabledDaysCount()} Days Active
                  </Badge>
                </motion.div>
              )}
            </div>
          </motion.div>

          {loading ? (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col items-center justify-center py-20"
            >
              <div className="relative">
                <div className="animate-spin rounded-full h-16 w-16 border-4 border-cyan-200 border-t-cyan-600"></div>
                <Calendar className="h-6 w-6 text-cyan-600 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
              </div>
              <p className="mt-4 text-slate-600 font-medium">Loading availability...</p>
            </motion.div>
          ) : (
            <div className="space-y-6">
              {/* Quick Stats Cards */}
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
              >
                <Card className="border-slate-200 shadow-sm hover:shadow-md transition-all duration-300 rounded-xl overflow-hidden">
                  <CardContent className="p-5">
                    <div className="flex items-center gap-4">
                      <div className="p-3 bg-blue-50 rounded-xl">
                        <Clock className="h-6 w-6 text-blue-600" />
                      </div>
                      <div>
                        <p className="text-2xl font-bold text-slate-900">{getEnabledDaysCount()}</p>
                        <p className="text-sm text-slate-600">Active Days</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-slate-200 shadow-sm hover:shadow-md transition-all duration-300 rounded-xl overflow-hidden">
                  <CardContent className="p-5">
                    <div className="flex items-center gap-4">
                      <div className="p-3 bg-purple-50 rounded-xl">
                        <Video className="h-6 w-6 text-purple-600" />
                      </div>
                      <div>
                        <p className="text-2xl font-bold text-slate-900">{consultationTypes.length}</p>
                        <p className="text-sm text-slate-600">Consultation Types</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-slate-200 shadow-sm hover:shadow-md transition-all duration-300 rounded-xl overflow-hidden sm:col-span-2 lg:col-span-1">
                  <CardContent className="p-5">
                    <div className="flex items-center gap-4">
                      <div className="p-3 bg-green-50 rounded-xl">
                        <Users className="h-6 w-6 text-green-600" />
                      </div>
                      <div>
                        <p className="text-2xl font-bold text-slate-900">8</p>
                        <p className="text-sm text-slate-600">Max Patients/Day</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>

              {/* Weekly Schedule Card */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
              >
                <Card className="border-slate-200 shadow-lg hover:shadow-xl transition-all duration-300 rounded-2xl overflow-hidden">
                  <CardHeader className="border-b border-slate-100 pb-5 bg-gradient-to-r from-slate-50 to-white">
                    <div className="flex items-center justify-between flex-wrap gap-3">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-cyan-100 rounded-lg">
                          <Calendar className="h-5 w-5 text-cyan-600" />
                        </div>
                        <div>
                          <CardTitle className="text-xl font-bold text-slate-900">Weekly Schedule</CardTitle>
                          <p className="text-xs text-slate-600 mt-0.5">Set your availability for each day of the week</p>
                        </div>
                      </div>
                      <AnimatePresence mode="wait">
                        {!isEditingAvailability ? (
                          <motion.div
                            key="edit-button"
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.9 }}
                          >
                            <Button
                              size="sm"
                              onClick={() => setIsEditingAvailability(true)}
                              className="bg-gradient-to-r from-cyan-500 to-cyan-600 hover:from-cyan-600 hover:to-cyan-700 text-white shadow-md hover:shadow-lg transition-all duration-200"
                            >
                              <Edit className="h-4 w-4 mr-2" />
                              Edit Schedule
                            </Button>
                          </motion.div>
                        ) : (
                          <motion.div
                            key="save-buttons"
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.9 }}
                            className="flex gap-2"
                          >
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setIsEditingAvailability(false);
                                fetchAvailability();
                              }}
                              className="bg-red-50 border-red-300 text-red-600 hover:bg-red-100 hover:border-red-400 hover:text-red-700 transition-all duration-200"
                            >
                              <XCircle className="h-4 w-4 mr-2" />
                              Cancel
                            </Button>
                            <Button
                              size="sm"
                              onClick={handleAvailabilityUpdate}
                              disabled={isLoading}
                              className="bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white shadow-md hover:shadow-lg transition-all duration-200"
                            >
                              {isLoading ? (
                                <>
                                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2"></div>
                                  Saving...
                                </>
                              ) : (
                                <>
                                  <Save className="h-4 w-4 mr-2" />
                                  Save Changes
                                </>
                              )}
                            </Button>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </CardHeader>
                  <CardContent className="p-6">
                    <div className="space-y-3">
                      {Object.entries(availability).map(([day, schedule], index) => (
                        <motion.div
                          key={day}
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: index * 0.05 }}
                          className="group"
                        >
                          <div className={`
                            grid grid-cols-1 lg:grid-cols-[200px_100px_1fr_auto_1fr] items-center gap-4 p-4 rounded-xl border-2 transition-all duration-300
                            ${schedule.enabled 
                              ? 'bg-gradient-to-r from-cyan-50/50 to-blue-50/30 border-cyan-200 shadow-sm hover:shadow-md' 
                              : 'bg-slate-50/50 border-slate-200 hover:border-slate-300'
                            }
                            ${isEditingAvailability && !schedule.enabled ? 'hover:bg-slate-100' : ''}
                          `}>
                            {/* Day Name and Toggle */}
                            <div className="flex items-center gap-3">
                              <Switch
                                checked={schedule.enabled}
                                onCheckedChange={(checked) => updateAvailability(day, 'enabled', checked)}
                                disabled={!isEditingAvailability}
                                className={`
                                  ${schedule.enabled ? 'bg-cyan-500' : 'bg-slate-300'}
                                  transition-all duration-200
                                  data-[state=checked]:bg-cyan-500
                                `}
                              />
                              <Label className={`
                                font-semibold capitalize text-base cursor-pointer select-none whitespace-nowrap
                                ${schedule.enabled ? 'text-slate-900' : 'text-slate-500'}
                              `}>
                                {day}
                              </Label>
                            </div>

                            {/* Active Badge */}
                            <div className="flex items-center justify-start lg:justify-center">
                              {schedule.enabled && (
                                <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 text-xs whitespace-nowrap">
                                  <CheckCircle2 className="h-3 w-3 mr-1" />
                                  Active
                                </Badge>
                              )}
                            </div>

                            {/* Time Range */}
                            {schedule.enabled ? (
                              <>
                                {isEditingAvailability ? (
                                  <TimePickerDropdown
                                    value={schedule.start}
                                    onChange={(time) => updateAvailability(day, 'start', time)}
                                    disabled={false}
                                  />
                                ) : (
                                  <div className="flex items-center gap-3 px-5 py-3 bg-gradient-to-r from-white to-slate-50 rounded-2xl border border-slate-200 shadow-sm">
                                    <Clock className="h-5 w-5 text-cyan-500" />
                                    <span className="text-base font-semibold text-slate-800">
                                      {formatTime(schedule.start)}
                                    </span>
                                  </div>
                                )}

                                <div className="flex items-center justify-center">
                                  <svg className="w-6 h-6 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                                  </svg>
                                </div>

                                {isEditingAvailability ? (
                                  <TimePickerDropdown
                                    value={schedule.end}
                                    onChange={(time) => updateAvailability(day, 'end', time)}
                                    disabled={false}
                                  />
                                ) : (
                                  <div className="flex items-center gap-3 px-5 py-3 bg-gradient-to-r from-white to-slate-50 rounded-2xl border border-slate-200 shadow-sm">
                                    <span className="text-base font-semibold text-slate-800">
                                      {formatTime(schedule.end)}
                                    </span>
                                  </div>
                                )}
                              </>
                            ) : (
                              <>
                                <div></div>
                                <div></div>
                                <div></div>
                              </>
                            )}
                          </div>
                        </motion.div>
                      ))}

                    </div>
                  </CardContent>
                </Card>
              </motion.div>

              {/* Consultation Types & Settings */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="grid grid-cols-1 lg:grid-cols-2 gap-6"
              >
                {/* Consultation Types Card */}
                <Card className="border-slate-200 shadow-lg hover:shadow-xl transition-all duration-300 rounded-2xl overflow-hidden">
                  <CardHeader className="border-b border-slate-100 pb-4 bg-gradient-to-r from-purple-50 to-blue-50">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-purple-100 rounded-lg">
                        <Video className="h-5 w-5 text-purple-600" />
                      </div>
                      <div>
                        <CardTitle className="text-lg font-bold text-slate-900">Consultation Types</CardTitle>
                        <p className="text-xs text-slate-600 mt-0.5">Choose how patients can consult with you</p>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="p-6 space-y-3">
                    {/* Video Consultation Option */}
                    <motion.div
                      whileHover={isEditingAvailability ? { scale: 1.02 } : {}}
                      whileTap={isEditingAvailability ? { scale: 0.98 } : {}}
                      className={`
                        relative overflow-hidden rounded-xl border-2 transition-all duration-300
                        ${consultationTypes.includes('video')
                          ? 'bg-gradient-to-br from-blue-50 to-cyan-50 border-blue-300 shadow-md'
                          : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                        }
                        ${!isEditingAvailability ? 'cursor-not-allowed opacity-75' : 'cursor-pointer'}
                      `}
                      onClick={() => {
                        if (isEditingAvailability) {
                          toggleConsultationType('video');
                        }
                      }}
                    >
                      <div className="p-4 flex items-center gap-4">
                        <input
                          type="checkbox"
                          id="video-consultation"
                          checked={consultationTypes.includes('video')}
                          onChange={(e) => {
                            e.stopPropagation();
                            if (isEditingAvailability) {
                              toggleConsultationType('video');
                            }
                          }}
                          disabled={!isEditingAvailability}
                          className="w-5 h-5 text-cyan-600 border-slate-300 rounded focus:ring-2 focus:ring-cyan-500 cursor-pointer"
                        />
                        <div className="flex items-center gap-3 flex-1">
                          <div className={`
                            p-2.5 rounded-lg transition-colors
                            ${consultationTypes.includes('video') ? 'bg-blue-100' : 'bg-slate-200'}
                          `}>
                            <Video className={`h-5 w-5 ${consultationTypes.includes('video') ? 'text-blue-600' : 'text-slate-500'}`} />
                          </div>
                          <div>
                            <p className={`font-semibold ${consultationTypes.includes('video') ? 'text-slate-900' : 'text-slate-600'}`}>
                              Video Consultation
                            </p>
                            <p className="text-xs text-slate-500">Remote video calls with patients</p>
                          </div>
                        </div>
                        {consultationTypes.includes('video') && (
                          <Badge className="bg-blue-600 text-white">
                            <Sparkles className="h-3 w-3 mr-1" />
                            Active
                          </Badge>
                        )}
                      </div>
                      {consultationTypes.includes('video') && (
                        <div className="absolute top-0 right-0 w-20 h-20 bg-blue-200/20 rounded-full blur-2xl"></div>
                      )}
                    </motion.div>

                    {/* In-Person Consultation Option */}
                    <motion.div
                      whileHover={isEditingAvailability ? { scale: 1.02 } : {}}
                      whileTap={isEditingAvailability ? { scale: 0.98 } : {}}
                      className={`
                        relative overflow-hidden rounded-xl border-2 transition-all duration-300
                        ${consultationTypes.includes('in-person')
                          ? 'bg-gradient-to-br from-purple-50 to-pink-50 border-purple-300 shadow-md'
                          : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                        }
                        ${!isEditingAvailability ? 'cursor-not-allowed opacity-75' : 'cursor-pointer'}
                      `}
                      onClick={() => {
                        if (isEditingAvailability) {
                          toggleConsultationType('in-person');
                        }
                      }}
                    >
                      <div className="p-4 flex items-center gap-4">
                        <input
                          type="checkbox"
                          id="in-person-consultation"
                          checked={consultationTypes.includes('in-person')}
                          onChange={(e) => {
                            e.stopPropagation();
                            if (isEditingAvailability) {
                              toggleConsultationType('in-person');
                            }
                          }}
                          disabled={!isEditingAvailability}
                          className="w-5 h-5 text-purple-600 border-slate-300 rounded focus:ring-2 focus:ring-purple-500 cursor-pointer"
                        />
                        <div className="flex items-center gap-3 flex-1">
                          <div className={`
                            p-2.5 rounded-lg transition-colors
                            ${consultationTypes.includes('in-person') ? 'bg-purple-100' : 'bg-slate-200'}
                          `}>
                            <UserCheck className={`h-5 w-5 ${consultationTypes.includes('in-person') ? 'text-purple-600' : 'text-slate-500'}`} />
                          </div>
                          <div>
                            <p className={`font-semibold ${consultationTypes.includes('in-person') ? 'text-slate-900' : 'text-slate-600'}`}>
                              In-Person Visit
                            </p>
                            <p className="text-xs text-slate-500">Face-to-face clinic appointments</p>
                          </div>
                        </div>
                        {consultationTypes.includes('in-person') && (
                          <Badge className="bg-purple-600 text-white">
                            <Sparkles className="h-3 w-3 mr-1" />
                            Active
                          </Badge>
                        )}
                      </div>
                      {consultationTypes.includes('in-person') && (
                        <div className="absolute top-0 right-0 w-20 h-20 bg-purple-200/20 rounded-full blur-2xl"></div>
                      )}
                    </motion.div>

                    {/* Info Banner */}
                    {consultationTypes.length === 0 && isEditingAvailability && (
                      <motion.div
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg"
                      >
                        <Info className="h-4 w-4 text-amber-600 mt-0.5 flex-shrink-0" />
                        <p className="text-xs text-amber-800">
                          Please select at least one consultation type to allow patients to book appointments.
                        </p>
                      </motion.div>
                    )}
                  </CardContent>
                </Card>

                {/* Maximum Patients Card */}
                <Card className="border-slate-200 shadow-lg hover:shadow-xl transition-all duration-300 rounded-2xl overflow-hidden">
                  <CardHeader className="border-b border-slate-100 pb-4 bg-gradient-to-r from-green-50 to-emerald-50">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-green-100 rounded-lg">
                        <Users className="h-5 w-5 text-green-600" />
                      </div>
                      <div>
                        <CardTitle className="text-lg font-bold text-slate-900">Patient Capacity</CardTitle>
                        <p className="text-xs text-slate-600 mt-0.5">Your daily patient limit</p>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="p-6 space-y-4">
                    <div className="space-y-3">
                      <Label className="text-sm font-semibold text-slate-700">
                        Maximum Patients Per Day
                      </Label>
                      <div className="flex items-center gap-4 p-4 bg-gradient-to-r from-green-50 to-emerald-50 rounded-xl border-2 border-green-200">
                        <div className="p-3 bg-white rounded-lg shadow-sm">
                          <Users className="h-6 w-6 text-green-600" />
                        </div>
                        <div className="flex-1">
                          <p className="text-3xl font-bold text-slate-900">8</p>
                          <p className="text-xs text-slate-600 mt-1">Patients per day</p>
                        </div>
                        <Badge className="bg-green-600 text-white hover:bg-green-700">
                          Fixed
                        </Badge>
                      </div>
                      <div className="flex items-center gap-2 p-3 bg-blue-50 rounded-lg">
                        <Info className="h-4 w-4 text-blue-600 flex-shrink-0" />
                        <p className="text-xs text-blue-800">
                          This limit is set to 8 patients per day to help you manage your workload and ensure quality care for each patient.
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DoctorAvailability;
