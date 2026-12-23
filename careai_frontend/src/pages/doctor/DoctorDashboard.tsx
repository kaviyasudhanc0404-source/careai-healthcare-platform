import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Users, Calendar, Clock, DollarSign, Activity, FileText, Bot } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import DoctorSidebar from '@/components/doctor/DoctorSidebar';
import StatCard from '@/components/StatCard';
import ActionCard from '@/components/ActionCard';
import NotificationDropdown from '@/components/NotificationDropdown';
import { apiFetch } from '@/lib/api';
import { toast } from 'sonner';
import { format } from 'date-fns';

const calculateAge = (dateOfBirth: string): string => {
  if (!dateOfBirth) return 'N/A';
  const today = new Date();
  const birthDate = new Date(dateOfBirth);
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age.toString();
};

const DoctorDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [doctorProfile, setDoctorProfile] = useState<any>(null);
  const [stats, setStats] = useState({
    patientsToday: 0,
    totalAppointments: 0,
    consultationTime: '0h',
    revenueToday: 0,
    trend: 0
  });

  useEffect(() => {
    fetchDashboardData();
    fetchDoctorProfile();
  }, []);

  const fetchDoctorProfile = async () => {
    try {
      const response = await apiFetch<{ doctor: any }>('/api/doctors/profile');
      if (response.doctor) {
        setDoctorProfile(response.doctor);
      }
    } catch (error) {
      console.error('Error fetching doctor profile:', error);
    }
  };

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const response = await apiFetch<{ requests: any[] }>('/api/appointments/doctor/requests');
      const allAppointments = response.requests || [];
      setAppointments(allAppointments);

      // Calculate statistics - using ALL appointments
      // All confirmed appointments (for overall stats)
      const confirmedAppointments = allAppointments.filter(
        (apt: any) => apt.status === 'confirmed' || apt.status === 'completed'
      );
      
      // All pending/confirmed appointments (not cancelled/declined)
      const activeAppointments = allAppointments.filter(
        (apt: any) => apt.status !== 'cancelled' && apt.status !== 'declined'
      );
      
      // Calculate unique patients (all time)
      const uniquePatients = new Set(
        activeAppointments
          .map((apt: any) => apt.patient?._id || apt.patient)
          .filter(Boolean)
      );
      
      // Calculate consultation time (estimate 30 min per confirmed appointment)
      const consultationMinutes = confirmedAppointments.length * 30;
      const consultationHours = (consultationMinutes / 60).toFixed(1);

      // Calculate revenue (from all confirmed appointments)
      const fee = doctorProfile?.fee || user?.fee || 500;
      const revenue = confirmedAppointments.length * fee;

      setStats({
        patientsToday: uniquePatients.size,
        totalAppointments: activeAppointments.length,
        consultationTime: `${consultationHours}h`,
        revenueToday: revenue,
        trend: activeAppointments.length > 0 ? 12 : 0
      });
    } catch (error: any) {
      console.error('Error fetching dashboard data:', error);
      toast.error('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const todayAppointments = appointments
    .filter((apt: any) => {
      const today = format(new Date(), 'yyyy-MM-dd');
      return apt.preferredDate === today && 
             (apt.status === 'confirmed' || apt.status === 'pending');
    })
    .slice(0, 3);

  return (
    <div className="flex min-h-screen bg-slate-50">
      <DoctorSidebar />
      
      {/* Main Content Area - Responsive Container */}
      <div className="flex-1 ml-64 overflow-y-auto">
        <div className="flex-1 px-4 md:px-8 py-4 md:py-6">
          <div className="max-w-7xl mx-auto space-y-6">
            {/* Notification Icon - Fixed Top Right */}
            <div className="flex justify-end mb-4">
              <NotificationDropdown />
            </div>
            
            {/* Welcome Header */}
            <div className="mb-8 md:mb-10">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-0 mb-3">
                <div className="flex-1">
                  <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold bg-gradient-to-r from-primary via-foreground to-foreground/80 bg-clip-text text-transparent mb-2">
                    Welcome back, Dr. {user?.name || 'Doctor'}!
                  </h1>
                  <div className="h-1.5 w-32 bg-gradient-to-r from-primary via-primary/70 to-transparent rounded-full" />
                </div>
              </div>
              <p className="text-base md:text-lg text-muted-foreground font-medium">
                Here's your dashboard overview and quick actions
              </p>
            </div>

            {/* Today's Overview Section - Responsive Grid */}
            <section>
              <h2 className="text-lg md:text-xl font-semibold text-slate-800 mb-4">Overview</h2>
              <div className="grid gap-4 md:gap-6 grid-cols-1 lg:grid-cols-4 items-stretch">
                {/* 3 columns for metric cards */}
                <div className="lg:col-span-3 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
                  <StatCard
                    title="Total Patients"
                    value={loading ? '...' : stats.patientsToday.toString()}
                    icon={<Users className="w-5 h-5" />}
                    trend={stats.trend > 0 ? { value: stats.trend, isPositive: true } : undefined}
                    delay={0.1}
                  />
                  <StatCard
                    title="Total Appointments"
                    value={loading ? '...' : stats.totalAppointments.toString()}
                    icon={<Calendar className="w-5 h-5" />}
                    delay={0.2}
                  />
                  <StatCard
                    title="Total Consultation Time"
                    value={loading ? '...' : stats.consultationTime}
                    icon={<Clock className="w-5 h-5" />}
                    delay={0.3}
                  />
                  <StatCard
                    title="Total Revenue"
                    value={loading ? '...' : `₹${stats.revenueToday.toLocaleString('en-IN')}`}
                    icon={<DollarSign className="w-5 h-5" />}
                    trend={stats.revenueToday > 0 ? { value: 8, isPositive: true } : undefined}
                    delay={0.4}
                  />
                </div>

                {/* 1 column for profile card */}
                <div className="lg:col-span-1 h-full">
                  <motion.div
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.5 }}
                    whileHover={{ y: -4, scale: 1.02 }}
                    className="h-full"
                  >
                    <div className="rounded-2xl bg-gradient-to-br from-white via-cyan-50/20 to-blue-50/30 shadow-lg hover:shadow-xl border border-slate-200 p-5 md:p-6 flex flex-col justify-between h-full transition-all duration-300 relative overflow-hidden group">
                      {/* Decorative gradient overlay */}
                      <div className="absolute inset-0 bg-gradient-to-br from-cyan-500/5 via-transparent to-blue-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                      
                      <div className="relative z-10">
                        <div className="flex items-center gap-4 mb-6">
                          {user?.avatar ? (
                            <div className="relative">
                              <img
                                src={user.avatar}
                                alt={user?.name || 'Doctor'}
                                className="w-16 h-16 md:w-18 md:h-18 rounded-full object-cover flex-shrink-0 ring-4 ring-white shadow-md"
                              />
                              <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-green-500 rounded-full border-2 border-white" />
                            </div>
                          ) : (
                            <div className="relative">
                              <div className="w-16 h-16 md:w-18 md:h-18 rounded-full bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-white text-xl font-bold flex-shrink-0 shadow-lg">
                                {user?.name?.charAt(0).toUpperCase() || 'D'}
                              </div>
                              <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-green-500 rounded-full border-2 border-white" />
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <h3 className="text-lg md:text-xl font-bold truncate bg-gradient-to-r from-slate-900 to-slate-700 bg-clip-text text-transparent">{user?.name || user?.username || 'Doctor'}</h3>
                            <p className="text-sm md:text-base font-semibold truncate" style={{ color: '#30C4D8' }}>
                              {doctorProfile?.specialization || user?.specialization || 'Specialist'}
                            </p>
                          </div>
                        </div>
                        <div className="grid grid-cols-3 gap-3">
                          <motion.div 
                            whileHover={{ scale: 1.05 }}
                            className="text-center p-3 rounded-xl bg-white/80 backdrop-blur-sm shadow-sm hover:shadow-md transition-all"
                          >
                            <div className="text-2xl font-extrabold bg-gradient-to-br from-cyan-600 to-blue-600 bg-clip-text text-transparent">{calculateAge(doctorProfile?.dateOfBirth || user?.dateOfBirth)}</div>
                            <div className="text-xs font-medium text-slate-600 mt-1">Age</div>
                          </motion.div>
                          <motion.div 
                            whileHover={{ scale: 1.05 }}
                            className="text-center p-3 rounded-xl bg-white/80 backdrop-blur-sm shadow-sm hover:shadow-md transition-all"
                          >
                            <div className="text-2xl font-extrabold bg-gradient-to-br from-amber-500 to-orange-500 bg-clip-text text-transparent">{user?.rating?.toFixed(1) || '4.8'}</div>
                            <div className="text-xs font-medium text-slate-600 mt-1">Rating</div>
                          </motion.div>
                          <motion.div 
                            whileHover={{ scale: 1.05 }}
                            className="text-center p-3 rounded-xl bg-white/80 backdrop-blur-sm shadow-sm hover:shadow-md transition-all"
                          >
                            <div className="text-2xl font-extrabold bg-gradient-to-br from-purple-600 to-pink-600 bg-clip-text text-transparent">{user?.experience || 5}y</div>
                            <div className="text-xs font-medium text-slate-600 mt-1">Experience</div>
                          </motion.div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                </div>
              </div>
            </section>

            {/* Quick Actions Section - Responsive Grid */}
            <section>
              <h2 className="text-lg md:text-xl font-semibold text-slate-800 mb-4">Quick Actions</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
                <ActionCard
                  title="AI Clinical Assistant"
                  description="Get AI-powered clinical decision support"
                  icon={<Bot className="w-6 h-6" />}
                  onClick={() => navigate('/doctor/symptom-checker')}
                  delay={0.6}
                />
                <ActionCard
                  title="Patient Requests"
                  description="Review and approve consultation requests"
                  icon={<Users className="w-6 h-6" />}
                  onClick={() => navigate('/doctor/patients')}
                  delay={0.7}
                />
                <ActionCard
                  title="View Appointments"
                  description="Manage your schedule and appointments"
                  icon={<Calendar className="w-6 h-6" />}
                  onClick={() => navigate('/doctor/appointments')}
                  delay={0.8}
                />
                <ActionCard
                  title="Consultation Logs"
                  description="Access patient history and records"
                  icon={<FileText className="w-6 h-6" />}
                  onClick={() => navigate('/doctor/consultation-logs')}
                  delay={0.9}
                />
              </div>
            </section>

            {/* Recent Patient Requests + Today's Appointments - 2 Column Layout */}
            <section className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6">
              {/* Recent Patient Requests - 2 columns */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1.0 }}
                className="lg:col-span-2 rounded-2xl bg-gradient-to-br from-white to-cyan-50/30 shadow-lg hover:shadow-xl border border-slate-200 p-5 md:p-6 transition-all duration-300"
              >
                <div className="flex items-center space-x-3 mb-5">
                  <div className="p-2 rounded-xl" style={{ backgroundColor: '#E5F9FC' }}>
                    <Activity className="h-5 w-5" style={{ color: '#30C4D8' }} />
                  </div>
                  <div>
                    <h3 className="text-lg md:text-xl font-bold text-slate-900">Recent Patient Requests</h3>
                    <p className="text-xs text-slate-500">Latest appointment requests from patients</p>
                  </div>
                </div>
                <div className="space-y-3">
                  {loading ? (
                    <div className="text-center py-12 text-slate-500">
                      <div className="animate-pulse flex flex-col items-center">
                        <div className="h-12 w-12 rounded-full bg-slate-200 mb-3" />
                        <div className="h-4 w-32 bg-slate-200 rounded" />
                      </div>
                    </div>
                  ) : appointments.slice(0, 3).length > 0 ? (
                    appointments.slice(0, 3).map((apt: any, index: number) => (
                      <motion.div 
                        key={apt._id || index}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 1.1 + index * 0.1 }}
                        whileHover={{ scale: 1.02, x: 4 }}
                        className="rounded-xl bg-white p-4 md:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-sm hover:shadow-md border border-slate-100 transition-all duration-200 group"
                      >
                        <div className="flex gap-3 flex-1 min-w-0">
                          <div className="flex-shrink-0">
                            {apt.patient?.avatar ? (
                              <img src={apt.patient.avatar} alt="" className="w-12 h-12 rounded-full object-cover ring-2 ring-slate-100" />
                            ) : (
                              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-cyan-400 to-blue-500 flex items-center justify-center text-white font-bold text-lg shadow-md">
                                {(apt.patientName || apt.patient?.name || 'P').charAt(0).toUpperCase()}
                              </div>
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <h4 className="font-bold text-slate-900 text-sm md:text-base mb-1">{apt.patientName || apt.patient?.name || 'Patient'}</h4>
                            <p className="text-xs md:text-sm text-slate-600 line-clamp-2 mb-2">{apt.symptoms || 'No symptoms listed'}</p>
                            <div className="flex items-center gap-2 text-xs text-slate-500">
                              <Clock className="h-3 w-3" />
                              <span>{apt.preferredDate} at {apt.preferredTime}</span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <Badge 
                            variant={apt.status === 'pending' ? 'secondary' : apt.status === 'confirmed' ? 'default' : 'outline'}
                            className="text-xs font-semibold"
                            style={{ 
                              backgroundColor: apt.status === 'pending' ? '#FEF3C7' : apt.status === 'confirmed' ? '#D1FAE5' : undefined,
                              color: apt.status === 'pending' ? '#92400E' : apt.status === 'confirmed' ? '#065F46' : undefined
                            }}
                          >
                            {apt.status}
                          </Badge>
                          <Button 
                            size="sm" 
                            className="group-hover:shadow-md transition-shadow"
                            style={{ backgroundColor: '#30C4D8', color: 'white' }}
                            onClick={() => navigate('/doctor/appointments')}
                          >
                            View
                          </Button>
                        </div>
                      </motion.div>
                    ))
                  ) : (
                    <div className="text-center py-12 text-slate-400">
                      <Users className="h-12 w-12 mx-auto mb-3 opacity-50" />
                      <p className="font-medium">No recent patient requests</p>
                    </div>
                  )}
                </div>
              </motion.div>

              {/* Today's Appointments - 1 column */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1.1 }}
                className="lg:col-span-1 rounded-2xl bg-gradient-to-br from-white to-blue-50/30 shadow-lg hover:shadow-xl border border-slate-200 p-5 md:p-6 transition-all duration-300"
              >
                <div className="flex items-center space-x-3 mb-5">
                  <div className="p-2 rounded-xl bg-blue-100">
                    <Calendar className="h-5 w-5 text-blue-600" />
                  </div>
                  <div>
                    <h3 className="text-lg md:text-xl font-bold text-slate-900">Today's Appointments</h3>
                    <p className="text-xs text-slate-500">Scheduled for today</p>
                  </div>
                </div>
                <div className="space-y-3">
                  {loading ? (
                    <div className="text-center py-12 text-slate-500">
                      <div className="animate-pulse flex flex-col items-center">
                        <div className="h-12 w-12 rounded-full bg-slate-200 mb-3" />
                        <div className="h-4 w-32 bg-slate-200 rounded" />
                      </div>
                    </div>
                  ) : todayAppointments.length > 0 ? (
                    todayAppointments.map((apt: any, index: number) => (
                      <motion.div 
                        key={apt._id || index}
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 1.2 + index * 0.1 }}
                        whileHover={{ scale: 1.03, y: -2 }}
                        className="rounded-xl bg-white p-4 flex flex-col gap-3 shadow-sm hover:shadow-md border border-slate-100 transition-all duration-200"
                      >
                        <div className="flex items-center gap-3">
                          {apt.patient?.avatar ? (
                            <img src={apt.patient.avatar} alt="" className="w-10 h-10 rounded-full object-cover ring-2 ring-slate-100" />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center text-white font-bold text-sm shadow-md">
                              {(apt.patientName || apt.patient?.name || 'P').charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div className="flex-1">
                            <h4 className="font-bold text-slate-900 text-sm">{apt.patientName || apt.patient?.name || 'Patient'}</h4>
                            <p className="text-xs text-slate-600">{apt.consultationType || 'Consultation'}</p>
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <Badge 
                            className="text-xs font-semibold"
                            style={{ backgroundColor: '#E5F9FC', color: '#30C4D8' }}
                          >
                            <Clock className="h-3 w-3 mr-1" />
                            {apt.preferredTime}
                          </Badge>
                          <Button 
                            size="sm" 
                            className="bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white shadow-sm hover:shadow-md transition-all"
                            onClick={() => navigate('/doctor/appointments')}
                          >
                            Join
                          </Button>
                        </div>
                      </motion.div>
                    ))
                  ) : (
                    <div className="text-center py-12 text-slate-400">
                      <Calendar className="h-12 w-12 mx-auto mb-3 opacity-50" />
                      <p className="font-medium">No appointments today</p>
                    </div>
                  )}
                </div>
              </motion.div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DoctorDashboard;