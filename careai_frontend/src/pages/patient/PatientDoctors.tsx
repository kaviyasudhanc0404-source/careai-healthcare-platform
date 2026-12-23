import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';
import { format } from 'date-fns';
import PatientSidebar from '@/components/patient/PatientSidebar';
import BookingDialog from '@/components/patient/BookingDialog';
import NotificationDropdown from '@/components/NotificationDropdown';
import { apiFetch } from '@/lib/api';
import {
  Search,
  Star,
  MapPin,
  Clock,
  Filter,
  Calendar,
  Stethoscope,
  ArrowLeft,
  Copy,
  Check
} from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { toast } from 'sonner';

interface Doctor {
  id: string;
  name: string;
  specialization: string;
  avatar: string;
  rating: number;
  reviewCount: number;
  experience: number;
  fee: number;
  location: string;
  availability: 'Available Now' | 'Available Today' | 'Available Tomorrow' | 'Next Week';
  consultationTypes: ('video' | 'chat' | 'in-person')[];
  about: string;
  dateOfBirth?: string;
  availabilitySchedule?: Array<{
    day: string;
    enabled: boolean;
    start: string;
    end: string;
  }>;
}

const PatientDoctors: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSpecialization, setSelectedSpecialization] = useState('all');
  const [sortBy, setSortBy] = useState('rating');
  const [selectedDoctor, setSelectedDoctor] = useState<any>(null);
  const [isBookingOpen, setIsBookingOpen] = useState(false);
  const [copiedLocationId, setCopiedLocationId] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [availableDoctorIds, setAvailableDoctorIds] = useState<Set<string>>(new Set());

  const [doctors, setDoctors] = useState<Doctor[]>([]);
  useEffect(() => {
    apiFetch<{ doctors: any[] }>('/api/doctors')
      .then(({ doctors }) => {
        setDoctors(
          doctors.map((d) => ({
            id: d.id,
            name: d.name,
            specialization: d.specialization,
            avatar: d.avatar,
            rating: d.rating || 0,
            reviewCount: d.ratingCount || 0,
            experience: d.experience || 0,
            fee: d.fee || 0,
            location: d.address || 'Location not specified',
            availability: 'Available Today',
            consultationTypes: (d.consultationTypes || []).map((type: string) => {
              if (type === 'video') return 'Video call';
              if (type === 'in-person') return 'In-person';
              return type;
            }),
            about: '',
            dateOfBirth: d.dateOfBirth,
            availabilitySchedule: d.availability || [],
          }))
        );
      })
      .catch(() => setDoctors([]));
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const specializationParam = params.get('specialization');
    if (specializationParam) {
      setSelectedSpecialization(specializationParam);
    }
  }, [location.search]);

  // Fetch available doctors for selected date
  useEffect(() => {
    if (!selectedDate) {
      setAvailableDoctorIds(new Set());
      return;
    }

    // Get the day of the week for the selected date
    const dayOfWeek = selectedDate.getDay();
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const selectedDayName = dayNames[dayOfWeek];

    // Filter doctors who are available on the selected day
    const availableIds = doctors
      .filter((doctor) => {
        
        // If no availability schedule, doctor is NOT available
        if (!doctor.availabilitySchedule || doctor.availabilitySchedule.length === 0) {
          return false;
        }

        // Check if doctor has availability for the selected day
        const dayAvailability = doctor.availabilitySchedule.find(
          (slot) => slot.day.toLowerCase() === selectedDayName.toLowerCase()
        );
        
        if (!dayAvailability) {
          return false;
        }

        // Check if the day is enabled (available)
        const isAvailable = dayAvailability.enabled === true;
        
        return isAvailable;
      })
      .map((doctor) => doctor.id);

    setAvailableDoctorIds(new Set(availableIds));
    
    if (availableIds.length === 0) {
      toast.info(`No doctors available on ${format(selectedDate, 'EEEE, MMM dd, yyyy')}`);
    } else {
      toast.success(`${availableIds.length} doctor(s) available on ${format(selectedDate, 'EEEE, MMM dd, yyyy')}`);
    }
  }, [selectedDate, doctors]);

  const specializations = useMemo(() => {
    const unique = new Set<string>();
    doctors.forEach((doctor) => {
      if (doctor.specialization) {
        unique.add(doctor.specialization);
      }
    });
    return ['all', ...Array.from(unique)];
  }, [doctors]);

  const filteredDoctors = useMemo(() => {
    // First, filter the doctors
    const filtered = doctors.filter(doctor => {
      // Search filter - matches name, specialization, or location
      const matchesSearch = searchTerm === '' || 
        doctor.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        doctor.specialization.toLowerCase().includes(searchTerm.toLowerCase()) ||
        doctor.location.toLowerCase().includes(searchTerm.toLowerCase());
      
      // Specialization filter
      const matchesSpecialization =
        selectedSpecialization === 'all' ||
        doctor.specialization.toLowerCase() === selectedSpecialization.toLowerCase();
      
      // Date availability filter
      const matchesDateAvailability = !selectedDate || availableDoctorIds.has(doctor.id);
      
      return matchesSearch && matchesSpecialization && matchesDateAvailability;
    });

    // Then, sort the filtered results
    const sorted = [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'rating':
          // Sort by rating (highest first)
          return b.rating - a.rating;
        
        case 'experience':
          // Sort by experience (most experienced first)
          return b.experience - a.experience;
        
        case 'fee':
          // Sort by fee (lowest first)
          return a.fee - b.fee;
        
        case 'name':
          // Sort alphabetically by name
          return a.name.localeCompare(b.name);
        
        default:
          return 0;
      }
    });

    return sorted;
  }, [doctors, searchTerm, selectedSpecialization, sortBy, selectedDate, availableDoctorIds]);

  const handleBookAppointment = (doctor: any) => {
    setSelectedDoctor({
      id: doctor.id,
      name: doctor.name,
      specialization: doctor.specialization,
      fee: `₹${doctor.fee.toLocaleString('en-IN')}/consultation`,
      consultationTypes: doctor.consultationTypes
    });
    setIsBookingOpen(true);
  };

  const handleCopyLocation = (doctorId: string, location: string) => {
    navigator.clipboard.writeText(location).then(() => {
      setCopiedLocationId(doctorId);
      toast.success('Location copied to clipboard!');
      setTimeout(() => setCopiedLocationId(null), 2000);
    }).catch(() => {
      toast.error('Failed to copy location');
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-slate-50/30 flex">
      <PatientSidebar />
      
      <div className="flex-1 ml-64">
        {/* Main Container with Max Width */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          
          {/* Header Section - Enhanced */}
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="mb-8"
          >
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
            <div className="flex items-center justify-between mb-4">
              <div className="flex-1"></div>
              <NotificationDropdown />
            </div>
            
            {/* Title & Subtitle */}
            <div className="space-y-3">
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight bg-gradient-to-r from-slate-900 via-slate-700 to-slate-900 bg-clip-text text-transparent dark:from-slate-100 dark:via-slate-300 dark:to-slate-100">
                Find Doctors
              </h1>
              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400 max-w-2xl">
                Browse our network of verified healthcare professionals
              </p>
            </div>
          </motion.div>

          {/* Search & Filter Card - Modern Design */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.1 }}
          >
            <Card className="mb-8 shadow-lg border-slate-200/60 dark:border-slate-800 rounded-2xl overflow-hidden bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm">
              <CardContent className="p-5 sm:p-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {/* Search Input */}
                  <div className="relative sm:col-span-2 lg:col-span-1">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                    <Input
                      placeholder="Search by name, specialty, location..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-10 h-11 rounded-xl border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-primary/20 transition-all"
                    />
                    {searchTerm && (
                      <button
                        onClick={() => setSearchTerm('')}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                        aria-label="Clear search"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                        </svg>
                      </button>
                    )}
                  </div>

                  {/* Specialization Select */}
                  <Select value={selectedSpecialization} onValueChange={setSelectedSpecialization}>
                    <SelectTrigger className="h-11 rounded-xl border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-primary/20 transition-all">
                      <SelectValue placeholder="All Specializations" />
                    </SelectTrigger>
                    <SelectContent>
                      {specializations.map((spec) => (
                        <SelectItem key={spec} value={spec}>
                          {spec === 'all' ? 'All Specializations' : spec}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  {/* Sort Select */}
                  <Select value={sortBy} onValueChange={setSortBy}>
                    <SelectTrigger className="h-11 rounded-xl border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-primary/20 transition-all">
                      <SelectValue placeholder="Sort by" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="rating">Highest Rated</SelectItem>
                      <SelectItem value="experience">Most Experienced</SelectItem>
                      <SelectItem value="fee">Lowest Fee</SelectItem>
                      <SelectItem value="name">Name (A-Z)</SelectItem>
                    </SelectContent>
                  </Select>

                  {/* Date Filter / Clear Filters */}
                  {(searchTerm || selectedSpecialization !== 'all' || sortBy !== 'rating' || selectedDate) ? (
                    <Button 
                      variant="outline" 
                      className="h-11 rounded-xl border-slate-200 dark:border-slate-700 hover:bg-red-50 dark:hover:bg-red-900/20 hover:border-red-300 hover:text-red-600 transition-all"
                      onClick={() => {
                        setSearchTerm('');
                        setSelectedSpecialization('all');
                        setSortBy('rating');
                        setSelectedDate(undefined);
                        toast.success('Filters cleared');
                      }}
                    >
                      <Filter className="h-4 w-4 mr-2" />
                      Clear Filters
                    </Button>
                  ) : (
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button 
                          variant="outline" 
                          className="h-11 rounded-xl border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 hover:border-primary/50 transition-all"
                        >
                          <Calendar className="h-4 w-4 mr-2" />
                          {selectedDate ? format(selectedDate, 'MMM dd, yyyy') : 'Filter by Date'}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="end">
                        <CalendarComponent
                          mode="single"
                          selected={selectedDate}
                          onSelect={setSelectedDate}
                          disabled={(date) => date < new Date(new Date().setHours(0, 0, 0, 0))}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                  )}
                </div>
                
                {/* Active Filters Display */}
                {(searchTerm || selectedSpecialization !== 'all' || sortBy !== 'rating' || selectedDate) && (
                  <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Active filters:</span>
                      {searchTerm && (
                        <Badge variant="secondary" className="rounded-full px-3 py-1 bg-primary/10 text-primary border-0 font-medium">
                          Search: "{searchTerm}"
                        </Badge>
                      )}
                      {selectedSpecialization !== 'all' && (
                        <Badge variant="secondary" className="rounded-full px-3 py-1 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 border-0 font-medium">
                          {selectedSpecialization}
                        </Badge>
                      )}
                      {sortBy !== 'rating' && (
                        <Badge variant="secondary" className="rounded-full px-3 py-1 bg-purple-50 dark:bg-purple-900/20 text-purple-700 dark:text-purple-300 border-0 font-medium">
                          Sort: {sortBy === 'experience' ? 'Experience' : sortBy === 'fee' ? 'Lowest Fee' : 'Name'}
                        </Badge>
                      )}
                      {selectedDate && (
                        <Badge variant="secondary" className="rounded-full px-3 py-1 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300 border-0 font-medium">
                          Date: {format(selectedDate, 'MMM dd, yyyy')}
                        </Badge>
                      )}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>

          {/* Results Count */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3, delay: 0.2 }}
            className="mb-6 flex items-center justify-between flex-wrap gap-3"
          >
            <div className="flex items-center gap-3">
              <h2 className="text-lg sm:text-xl font-semibold text-slate-800 dark:text-slate-200">
                {filteredDoctors.length} {filteredDoctors.length === 1 ? 'doctor' : 'doctors'} found
                {filteredDoctors.length !== doctors.length && (
                  <span className="text-sm font-normal text-slate-500 ml-2">
                    (out of {doctors.length} total)
                  </span>
                )}
              </h2>
              {selectedSpecialization !== 'all' && (
                <Badge variant="secondary" className="rounded-full px-3 py-1 bg-primary/10 text-primary border-0 font-medium">
                  {selectedSpecialization}
                </Badge>
              )}
            </div>
            
            {/* Sort indicator */}
            <div className="text-sm text-slate-500 dark:text-slate-400">
              Sorted by: <span className="font-medium text-slate-700 dark:text-slate-300">
                {sortBy === 'rating' ? 'Highest Rated' : 
                 sortBy === 'experience' ? 'Most Experienced' : 
                 sortBy === 'fee' ? 'Lowest Fee' : 'Name (A-Z)'}
              </span>
            </div>
          </motion.div>

          {/* Doctor Cards Grid - Enhanced Equal Height Design */}
          {filteredDoctors.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 pb-8">
              {filteredDoctors.map((doctor, index) => (
                <motion.div
                  key={doctor.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ 
                    duration: 0.4,
                    delay: 0.1 + index * 0.05,
                    ease: [0.4, 0, 0.2, 1]
                  }}
                  className="h-full"
                >
                  <Card className="h-full flex flex-col rounded-2xl border-slate-200/60 dark:border-slate-800 shadow-md hover:shadow-2xl hover:-translate-y-2 transition-all duration-300 ease-out overflow-hidden group relative bg-gradient-to-br from-white via-white to-slate-50/50 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800/50">
                    <div className="absolute inset-0 bg-gradient-to-br from-primary/0 via-primary/0 to-primary/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                    <CardContent className="p-5 sm:p-6 flex flex-col justify-between h-full relative z-10">
                      
                      {/* Card Content - Top Section */}
                      <div className="space-y-4">
                        {/* Doctor Header - Avatar + Name + Specialization */}
                        <div className="flex items-start gap-3 sm:gap-4">
                          <div className="relative flex-shimerink-0">
                            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full overflow-hidden ring-2 ring-slate-100 dark:ring-slate-800 group-hover:ring-primary/40 group-hover:scale-105 transition-all duration-300">
                              <img
                                src={doctor.avatar}
                                alt={doctor.name}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="absolute -bottom-0.5 -right-0.5 w-4 h-4 bg-green-500 rounded-full border-2 border-white dark:border-slate-900 shadow-sm"></div>
                          </div>
                          
                          <div className="flex-1 min-w-0">
                            <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 mb-1.5 truncate group-hover:text-primary transition-colors">
                              {doctor.name}
                            </h3>
                            <div className="flex items-center gap-1.5">
                              <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse"></div>
                              <p className="text-sm font-semibold text-primary truncate">
                                {doctor.specialization}
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* Meta Information - Organized */}
                        <div className="space-y-3 pt-3">
                          {/* Rating & Experience Row */}
                          <div className="flex items-center gap-4 flex-wrap">
                            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg">
                              <Star className="h-4 w-4 fill-yellow-400 text-yellow-400 flex-shrink-0" />
                              <span className="text-sm font-bold text-slate-900 dark:text-slate-100">{doctor.reviewCount ? doctor.rating.toFixed(1) : 'New'}</span>
                              <span className="text-xs text-slate-500">({doctor.reviewCount})</span>
                            </div>
                            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 dark:bg-blue-900/20 rounded-lg text-slate-700 dark:text-slate-300">
                              <Clock className="h-4 w-4 flex-shrink-0 text-blue-600 dark:text-blue-400" />
                              <span className="text-sm font-semibold">
                                {doctor.experience} years
                                {doctor.dateOfBirth && (() => {
                                  const birthDate = new Date(doctor.dateOfBirth);
                                  const today = new Date();
                                  let age = today.getFullYear() - birthDate.getFullYear();
                                  const monthDiff = today.getMonth() - birthDate.getMonth();
                                  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
                                    age--;
                                  }
                                  return ` • ${age} years old`;
                                })()}
                              </span>
                            </div>
                          </div>

                          {/* Location Row */}
                          <div className="flex items-center justify-between gap-2 text-slate-600 dark:text-slate-400">
                            <div className="flex items-center gap-1.5 flex-1 min-w-0">
                              <MapPin className="h-4 w-4 flex-shrink-0" />
                              <span className="text-sm truncate">{doctor.location}</span>
                            </div>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCopyLocation(doctor.id, doctor.location);
                              }}
                              className="h-7 w-7 p-0 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg flex-shrink-0"
                              title="Copy location"
                            >
                              {copiedLocationId === doctor.id ? (
                                <Check className="h-3.5 w-3.5 text-green-600" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </Button>
                          </div>

                          {/* Fee Row - Prominent */}
                          <div className="flex items-baseline gap-1.5 pt-2">
                            <span className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent">
                              ₹{doctor.fee.toLocaleString('en-IN')}
                            </span>
                            <span className="text-xs sm:text-sm text-slate-500 font-medium">/consultation</span>
                          </div>
                        </div>
                      </div>

                      {/* Action Buttons - Bottom Section (Pinned) */}
                      <div className="flex flex-col gap-2.5 mt-6 pt-5 border-t border-slate-100 dark:border-slate-800">
                        <Button
                          variant="default"
                          className="w-full h-11 rounded-xl font-semibold bg-gradient-to-r from-primary via-primary to-primary/80 hover:from-primary/90 hover:via-primary/80 hover:to-primary/70 shadow-md hover:shadow-xl hover:scale-[1.03] transition-all duration-200 text-white"
                          style={{ backgroundColor: '#30C4D8' }}
                          onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#1FA8BD'}
                          onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#30C4D8'}
                          onClick={() => handleBookAppointment(doctor)}
                        >
                          <Calendar className="h-4 w-4 mr-2" />
                          Book Appointment
                        </Button>
                        <Button 
                          variant="outline" 
                          className="w-full h-11 rounded-xl font-medium border-2 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 hover:border-primary/60 hover:text-primary transition-all duration-200"
                          onClick={() => navigate(`/patient/doctor-profile/${doctor.id}`)}
                        >
                          View Profile
                        </Button>
                      </div>
                      
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </div>
          ) : (
            /* Empty State */
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3 }}
            >
              <Card className="rounded-2xl border-slate-200/60 dark:border-slate-800 shadow-sm">
                <CardContent className="p-12 text-center">
                  <div className="max-w-md mx-auto space-y-4">
                    <div className="w-16 h-16 mx-auto bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center">
                      <Stethoscope className="h-8 w-8 text-slate-400" />
                    </div>
                    <h3 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
                      No doctors found
                    </h3>
                    <p className="text-slate-600 dark:text-slate-400">
                      We couldn't find any doctors matching your criteria. Try adjusting your filters.
                    </p>
                    <Button
                      variant="outline"
                      className="mt-4 rounded-xl"
                      onClick={() => {
                        setSearchTerm('');
                        setSelectedSpecialization('all');
                      }}
                    >
                      Reset Filters
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </div>
      </div>

      {/* Booking Dialog */}
      {selectedDoctor && (
        <BookingDialog
          isOpen={isBookingOpen}
          onClose={() => {
            setIsBookingOpen(false);
            setSelectedDoctor(null);
          }}
          doctor={selectedDoctor}
        />
      )}
    </div>
  );
};

export default PatientDoctors;