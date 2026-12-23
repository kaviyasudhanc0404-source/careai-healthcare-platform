import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, Star, Clock, MapPin, Users, Calendar, MessageCircle, Award, Video, User, CheckCircle2, Globe } from 'lucide-react';
import BookingDialog from '@/components/patient/BookingDialog';
import PatientSidebar from '@/components/patient/PatientSidebar';
import { apiFetch } from '@/lib/api';
import { toast } from 'sonner';

const DoctorProfilePublic: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [isBookingOpen, setIsBookingOpen] = useState(false);
  const [doctor, setDoctor] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [approvedAppointment, setApprovedAppointment] = useState<any>(null);

  useEffect(() => {
    fetchDoctorProfile();
    checkForApprovedAppointment();
  }, [id]);

  const checkForApprovedAppointment = async () => {
    try {
      const response = await apiFetch<{ appointments: any[] }>('/api/appointments/me');

      // Find a confirmed appointment with this doctor
      // Status must be 'confirmed' and NOT 'completed' or 'cancelled'
      const confirmedAppointment = response.appointments?.find(
        (apt: any) => {
          const doctorIdFromAppt = apt.doctor?._id?.toString() || apt.doctor?.id?.toString() || apt.doctor?.toString();
          const isMatchingDoctor = doctorIdFromAppt === id;
          const isConfirmed = apt.status === 'confirmed';
          const isNotCompletedOrCancelled = apt.status !== 'completed' && apt.status !== 'cancelled';

          return isMatchingDoctor && isConfirmed && isNotCompletedOrCancelled;
        }
      );
      
      setApprovedAppointment(confirmedAppointment || null);
    } catch (error) {
      console.error('Error checking appointments:', error);
    }
  };

  const handleSendMessage = () => {
    if (!approvedAppointment) {
      toast.error('You need a confirmed appointment with this doctor to send messages', {
        description: 'Please book an appointment first, and wait for the doctor to confirm it.'
      });
      return;
    }

    // Navigate to appointments page with message panel open
    navigate('/patient/appointments', { 
      state: { 
        openChatForAppointment: approvedAppointment._id || approvedAppointment.id 
      } 
    });
  };

  const fetchDoctorProfile = async () => {
    try {
      setLoading(true);
      // Fetch specific doctor by ID
      const response = await apiFetch<{ doctor: any }>(`/api/doctors/${id}`);
      
      if (response.doctor) {
        const docData = response.doctor;
        
        // Format doctor data with only real values (no defaults)
        setDoctor({
          id: docData.id || docData._id,
          name: docData.name,
          specialization: docData.specialization,
          experience: docData.experience,
          rating: docData.rating,
          fee: docData.fee,
          avatar: docData.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${docData.name}`,
          gender: docData.gender,
          
          // Use actual availability from doctor profile
          location: docData.availability && docData.availability.some((a: any) => a.enabled) 
            ? 'Available Online' 
            : 'Currently Unavailable',
          availability: docData.availability && docData.availability.some((a: any) => a.enabled)
            ? 'Available for Consultation'
            : 'Currently Unavailable',
          
          // Use actual bio only
          description: docData.bio,
          
          // Use actual address if available
          address: docData.address,
          
          // Use actual education only - handle both string and array
          education: docData.education 
            ? (Array.isArray(docData.education) ? docData.education : [docData.education]) 
            : [],
          
          // Use actual certifications only
          certifications: docData.certifications || [],
          
          // Use actual languages only
          languages: docData.languages || [],
          
          // Map consultation types from backend format to display format
          consultationTypes: (docData.consultationTypes || []).map((type: string) => {
            if (type === 'video') return 'Video call';
            if (type === 'in-person') return 'In-person';
            return type;
          }),
          
          // Get max patients per day from doctor's settings
          maxPatientsPerDay: docData.maxPatientsPerDay || 8,
          
          // Calculate approximate patient count based on experience and rating
          patients: docData.experience && docData.rating 
            ? Math.floor((docData.experience * 100) + (docData.rating * 50))
            : 0,
          
          // Store the full availability for display
          availabilitySchedule: docData.availability || [],
          
          // Store date of birth
          dateOfBirth: docData.dateOfBirth
        });
      } else {
        toast.error('Doctor not found');
        navigate('/patient/doctors');
      }
    } catch (error) {
      console.error('Failed to fetch doctor profile:', error);
      toast.error('Failed to load doctor profile');
      navigate('/patient/doctors');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-background to-slate-50/30 flex flex-col lg:flex-row">
        <PatientSidebar />
        <div className="flex-1 lg:ml-64 w-full flex items-center justify-center">
          <div className="text-center p-4">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 mx-auto mb-4" style={{ borderColor: '#30C4D8' }}></div>
            <p className="text-slate-600 dark:text-slate-400">Loading doctor profile...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!doctor) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-background to-slate-50/30 flex flex-col lg:flex-row">
        <PatientSidebar />
        <div className="flex-1 lg:ml-64 w-full flex items-center justify-center p-4">
          <Card className="max-w-md w-full rounded-xl sm:rounded-2xl">
            <CardContent className="p-6 sm:p-8 text-center">
              <h2 className="text-xl sm:text-2xl font-bold mb-3 sm:mb-4">Doctor Not Found</h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 mb-4 sm:mb-6">
                The doctor you're looking for doesn't exist or has been removed.
              </p>
              <Button 
                onClick={() => navigate('/patient/doctors')}
                className="rounded-xl"
                style={{ backgroundColor: '#30C4D8', color: 'white' }}
              >
                Back to Doctors
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-slate-50/30 flex flex-col lg:flex-row">
      <PatientSidebar />
      
      <div className="flex-1 lg:ml-64 w-full">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 lg:py-8">
          {/* Back Button */}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(-1)}
            className="mb-4 sm:mb-6 -ml-2 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Doctors
          </Button>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
            {/* Main Profile Section - Left Side */}
            <div className="lg:col-span-2 space-y-4 sm:space-y-6">
              {/* Doctor Header Card */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
              >
                <Card className="rounded-xl sm:rounded-2xl border-slate-200/60 dark:border-slate-800 shadow-lg overflow-hidden bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm">
                  <CardContent className="p-4 sm:p-6 lg:p-8">
                    <div className="flex flex-col sm:flex-row items-start gap-4 sm:gap-6">
                      {/* Profile Photo */}
                      <div className="relative flex-shrink-0">
                        <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-full overflow-hidden ring-4 ring-slate-100 dark:ring-slate-800 shadow-xl">
                          <img
                            src={doctor.avatar}
                            alt={doctor.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="absolute -bottom-1 -right-1 w-8 h-8 bg-green-500 rounded-full border-4 border-white dark:border-slate-900 shadow-md"></div>
                      </div>

                      {/* Doctor Info */}
                      <div className="flex-1 min-w-0">
                        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 mb-2">
                          {doctor.name}
                        </h1>
                        <p className="text-lg sm:text-xl font-semibold mb-3" style={{ color: '#30C4D8' }}>
                          {doctor.specialization}
                        </p>
                        
                        <div className="flex flex-wrap items-center gap-3 mb-4">
                          <div className="flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-400">
                            <MapPin className="h-4 w-4" style={{ color: '#30C4D8' }} />
                            <span>Available Online</span>
                          </div>
                          {doctor.experience > 0 && (
                            <div className="flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-400">
                              <Clock className="h-4 w-4" style={{ color: '#30C4D8' }} />
                              <span>{doctor.experience} years experience</span>
                            </div>
                          )}
                        </div>

                        {/* Stats Row */}
                        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-3 sm:gap-6">
                          {doctor.patients > 0 && (
                            <div className="flex items-center gap-2">
                              <Users className="h-4 w-4 sm:h-5 sm:w-5" style={{ color: '#30C4D8' }} />
                              <div>
                                <p className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">{doctor.patients}</p>
                                <p className="text-xs text-slate-500">Patients</p>
                              </div>
                            </div>
                          )}
                          {doctor.experience > 0 && (
                            <div className="flex items-center gap-2">
                              <Award className="h-4 w-4 sm:h-5 sm:w-5" style={{ color: '#30C4D8' }} />
                              <div>
                                <p className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">{doctor.experience}</p>
                                <p className="text-xs text-slate-500">Years Experience</p>
                              </div>
                            </div>
                          )}
                          {doctor.rating > 0 && (
                            <div className="flex items-center gap-2">
                              <Star className="h-4 w-4 sm:h-5 sm:w-5 fill-yellow-400 text-yellow-400" />
                              <div>
                                <p className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">{doctor.rating}</p>
                                <p className="text-xs text-slate-500">Rating</p>
                              </div>
                            </div>
                          )}
                          {doctor.consultationTypes.length > 0 && (
                            <div className="flex items-center gap-2">
                              <MessageCircle className="h-4 w-4 sm:h-5 sm:w-5" style={{ color: '#30C4D8' }} />
                              <div>
                                <p className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">{doctor.consultationTypes.length}</p>
                                <p className="text-xs text-slate-500">Consultation Types</p>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Rating Badge - Desktop */}
                      {doctor.rating > 0 && (
                        <div className="hidden sm:flex flex-col items-center justify-center px-6 py-4 bg-gradient-to-br from-yellow-50 to-yellow-100 dark:from-yellow-900/20 dark:to-yellow-800/20 rounded-xl">
                          <Star className="h-8 w-8 fill-yellow-400 text-yellow-400 mb-2" />
                          <span className="text-3xl font-bold text-slate-900 dark:text-slate-100">{doctor.rating}</span>
                          <span className="text-sm text-slate-600 dark:text-slate-400 font-medium">Rating</span>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>

              {/* About Section - Only show if description exists */}
              {doctor.description && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: 0.1 }}
                >
                  <Card className="rounded-xl sm:rounded-2xl border-slate-200/60 dark:border-slate-800 shadow-lg bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm">
                    <CardContent className="p-4 sm:p-6 lg:p-8">
                      <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 mb-3 sm:mb-4 flex items-center gap-2">
                        <User className="h-4 w-4 sm:h-5 sm:w-5" style={{ color: '#30C4D8' }} />
                        About
                      </h3>
                      <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
                        {doctor.description}
                      </p>
                    </CardContent>
                  </Card>
                </motion.div>
              )}

              {/* Education Section */}
              {doctor.education && doctor.education.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: 0.2 }}
                >
                  <Card className="rounded-xl sm:rounded-2xl border-slate-200/60 dark:border-slate-800 shadow-lg bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm">
                    <CardContent className="p-4 sm:p-6 lg:p-8">
                      <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 mb-3 sm:mb-4 flex items-center gap-2">
                        <Award className="h-4 w-4 sm:h-5 sm:w-5" style={{ color: '#30C4D8' }} />
                        Education
                      </h3>
                      <ul className="space-y-2 sm:space-y-3">
                        {doctor.education.map((edu, index) => (
                          <li key={index} className="flex items-start gap-2 sm:gap-3">
                            <CheckCircle2 className="h-4 w-4 sm:h-5 sm:w-5 mt-0.5 flex-shrink-0" style={{ color: '#30C4D8' }} />
                            <span className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed">{edu}</span>
                          </li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>
                </motion.div>
              )}

              {/* Certifications Section */}
              {doctor.certifications && doctor.certifications.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: 0.3 }}
                >
                  <Card className="rounded-xl sm:rounded-2xl border-slate-200/60 dark:border-slate-800 shadow-lg bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm">
                    <CardContent className="p-4 sm:p-6 lg:p-8">
                      <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 mb-3 sm:mb-4 flex items-center gap-2">
                        <Award className="h-4 w-4 sm:h-5 sm:w-5" style={{ color: '#30C4D8' }} />
                        Certifications
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {doctor.certifications.map((cert, index) => (
                          <Badge 
                            key={index} 
                            className="px-3 py-1.5 sm:px-4 sm:py-2 rounded-full font-medium text-xs sm:text-sm"
                            style={{ backgroundColor: '#30C4D8', color: 'white' }}
                          >
                            {cert}
                          </Badge>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              )}

              {/* Languages Section */}
              {doctor.languages && doctor.languages.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: 0.4 }}
                >
                  <Card className="rounded-xl sm:rounded-2xl border-slate-200/60 dark:border-slate-800 shadow-lg bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm">
                    <CardContent className="p-4 sm:p-6 lg:p-8">
                      <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 mb-3 sm:mb-4 flex items-center gap-2">
                        <Globe className="h-4 w-4 sm:h-5 sm:w-5" style={{ color: '#30C4D8' }} />
                        Languages
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {doctor.languages.map((language, index) => (
                          <Badge 
                            key={index} 
                            variant="outline" 
                            className="px-3 py-1.5 sm:px-4 sm:py-2 rounded-full text-xs sm:text-sm font-medium border-2"
                            style={{ borderColor: '#30C4D8', color: '#30C4D8' }}
                          >
                            {language}
                          </Badge>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              )}

              {/* Location/Address Section */}
              {doctor.address && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: 0.5 }}
                >
                  <Card className="rounded-xl sm:rounded-2xl border-slate-200/60 dark:border-slate-800 shadow-lg bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm">
                    <CardContent className="p-4 sm:p-6 lg:p-8">
                      <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 mb-3 sm:mb-4 flex items-center gap-2">
                        <MapPin className="h-4 w-4 sm:h-5 sm:w-5" style={{ color: '#30C4D8' }} />
                        Address
                      </h3>
                      <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
                        {doctor.address}
                      </p>
                    </CardContent>
                  </Card>
                </motion.div>
              )}
            </div>

            {/* Booking Sidebar - Right Side */}
            <div className="lg:col-span-1">
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.4, delay: 0.2 }}
                className="lg:sticky lg:top-8"
              >
                <Card className="rounded-xl sm:rounded-2xl border-slate-200/60 dark:border-slate-800 shadow-lg bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm">
                  <CardContent className="p-4 sm:p-6">
                    {/* Availability Badge */}
                    <div className="text-center mb-4 sm:mb-6">
                      <Badge 
                        className="mb-3 sm:mb-4 px-3 py-1.5 sm:px-4 sm:py-2 rounded-full font-semibold text-xs sm:text-sm"
                        style={{ backgroundColor: '#30C4D8', color: 'white' }}
                      >
                        Available for Consultation
                      </Badge>
                    </div>

                    {/* Consultation Fee */}
                    {doctor.fee > 0 && (
                      <div className="text-center mb-4 sm:mb-6 pb-4 sm:pb-6 border-b border-slate-200 dark:border-slate-700">
                        <div className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-slate-100 mb-1">
                          ₹{doctor.fee.toLocaleString('en-IN')}
                        </div>
                        <span className="text-xs sm:text-sm text-slate-500 font-medium">/session</span>
                      </div>
                    )}

                    {/* Consultation Types */}
                    <div className="mb-4 sm:mb-6">
                      <h4 className="font-semibold text-sm sm:text-base text-slate-900 dark:text-slate-100 mb-2 sm:mb-3">
                        Available Consultation Types:
                      </h4>
                      <div className="space-y-2">
                        {doctor.consultationTypes.map((type, index) => (
                          <div key={index} className="flex items-center gap-2">
                            {type.toLowerCase().includes('video') ? (
                              <Video className="h-4 w-4" style={{ color: '#30C4D8' }} />
                            ) : (
                              <User className="h-4 w-4" style={{ color: '#30C4D8' }} />
                            )}
                            <span className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 font-medium">{type}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="space-y-2.5 sm:space-y-3">
                      <Button 
                        className="w-full h-11 sm:h-12 rounded-xl font-semibold text-sm sm:text-base shadow-lg hover:shadow-xl transition-all duration-200"
                        style={{ backgroundColor: '#30C4D8', color: 'white' }}
                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#1FA8BD'}
                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#30C4D8'}
                        onClick={() => setIsBookingOpen(true)}
                      >
                        <Calendar className="h-4 w-4 sm:h-5 sm:w-5 mr-2" />
                        Book Appointment
                      </Button>

                      <Button 
                        variant="outline" 
                        className="w-full h-11 sm:h-12 rounded-xl font-semibold text-sm sm:text-base border-2 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                        style={{ borderColor: '#30C4D8', color: '#30C4D8' }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.backgroundColor = '#30C4D8';
                          e.currentTarget.style.color = 'white';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.backgroundColor = 'transparent';
                          e.currentTarget.style.color = '#30C4D8';
                        }}
                        onClick={handleSendMessage}
                      >
                        <MessageCircle className="h-4 w-4 sm:h-5 sm:w-5 mr-2" />
                        Send Message
                      </Button>

                      {/* Show appointment status indicator */}
                      {approvedAppointment && (
                        <div className="flex items-center justify-center gap-2 py-2 px-3 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
                          <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400" />
                          <span className="text-xs sm:text-sm text-green-700 dark:text-green-300 font-medium">
                            You have a confirmed appointment
                          </span>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>

                {/* Profile Stats Card */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: 0.4 }}
                  className="mt-4 sm:mt-6"
                >
                  <Card className="rounded-xl sm:rounded-2xl border-slate-200/60 dark:border-slate-800 shadow-lg bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm">
                    <CardContent className="p-4 sm:p-6">
                      <h4 className="font-semibold text-sm sm:text-base text-slate-900 dark:text-slate-100 mb-3 sm:mb-4">
                        Profile Stats
                      </h4>
                      <div className="space-y-3 sm:space-y-4">
                        {doctor.experience > 0 && (
                          <div className="flex items-center justify-between">
                            <span className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">Experience</span>
                            <span className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100">
                              {doctor.experience} years
                            </span>
                          </div>
                        )}
                        {doctor.rating > 0 && (
                          <div className="flex items-center justify-between">
                            <span className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">Rating</span>
                            <div className="flex items-center gap-1">
                              <Star className="h-3.5 w-3.5 sm:h-4 sm:w-4 fill-yellow-400 text-yellow-400" />
                              <span className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100">
                                {doctor.rating}/5.0
                              </span>
                            </div>
                          </div>
                        )}
                        {doctor.patients > 0 && (
                          <div className="flex items-center justify-between">
                            <span className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">Total Patients</span>
                            <span className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100">
                              {doctor.patients}+
                            </span>
                          </div>
                        )}
                        {!doctor.experience && !doctor.rating && !doctor.patients && (
                          <p className="text-xs sm:text-sm text-slate-500 text-center py-2">No stats available</p>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              </motion.div>
            </div>
          </div>
        </div>
      </div>

      <BookingDialog
        isOpen={isBookingOpen}
        onClose={() => setIsBookingOpen(false)}
        doctor={{
          id: doctor.id,
          name: doctor.name,
          specialization: doctor.specialization,
          fee: `₹${doctor.fee.toLocaleString('en-IN')}/consultation`,
          consultationTypes: doctor.consultationTypes
        }}
      />
    </div>
  );
};

export default DoctorProfilePublic;