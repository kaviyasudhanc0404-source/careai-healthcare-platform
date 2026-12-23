import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import PatientSidebar from '@/components/patient/PatientSidebar';
import StatCard from '@/components/StatCard';
import ProfileCard from '@/components/ProfileCard';
import ActionCard from '@/components/ActionCard';
import NotificationDropdown from '@/components/NotificationDropdown';
import { apiFetch } from '@/lib/api';
import {
  MessageSquare,
  Users,
  Camera,
  Calendar,
  Heart,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  Activity
} from 'lucide-react';

const PatientDashboard: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState({ symptomChecks: 0, consultations: 0, healthScore: '0%' });
  const [recentActivity, setRecentActivity] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [patientProfile, setPatientProfile] = useState<any>(null);

  useEffect(() => {
    fetchDashboardData();
    fetchPatientProfile();
  }, []);

  const fetchPatientProfile = async () => {
    try {
      const response = await apiFetch<{ user: any }>('/api/auth/me');
      if (response.user) {
        setPatientProfile(response.user);
      }
    } catch (error) {
      console.error('Error fetching patient profile:', error);
    }
  };

  const calculateAge = (dateOfBirth: string | Date) => {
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

  const fetchDashboardData = async () => {
    setIsLoading(true);
    try {
      // Fetch appointments to calculate stats
      const appointmentsData = await apiFetch<{ appointments: any[] }>('/api/appointments/me');
      const appointments = appointmentsData.appointments || [];
      
      const completedConsultations = appointments.filter((apt: any) => apt.status === 'completed').length;
      const upcomingAppointments = appointments.filter((apt: any) => apt.status === 'scheduled').length;
      
      // Calculate health score based on activity
      const healthScore = Math.min(100, 70 + (completedConsultations * 5) + (upcomingAppointments * 3));
      
      setStats({
        symptomChecks: completedConsultations,
        consultations: appointments.length,
        healthScore: `${healthScore}%`
      });

      // Build recent activity from appointments
      const recentAppts = appointments.slice(0, 3).map((apt: any) => ({
        type: apt.status === 'completed' ? 'completed' : 'pending',
        title: apt.status === 'completed' ? 'Consultation Completed' : 'Appointment Scheduled',
        description: `${apt.doctorName || 'Doctor'} - ${apt.consultationType || 'Consultation'}`,
        time: new Date(apt.preferredDate).toLocaleDateString(),
        status: apt.status === 'completed' ? 'completed' : 'pending'
      }));
      
      setRecentActivity(recentAppts.length > 0 ? recentAppts : [
        { type: 'info', title: 'Welcome to CareAI', description: 'Start your health journey today', time: 'Today', status: 'completed' }
      ]);
    } catch (error) {
      // Set default values if API fails
      setStats({
        symptomChecks: 0,
        consultations: 0,
        healthScore: '0%'
      });
      setRecentActivity([
        { type: 'info', title: 'Welcome to CareAI', description: 'Start your health journey today', time: 'Today', status: 'completed' }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const quickActions = [
    {
      title: 'Symptom Checker',
      description: 'Describe your symptoms to AI',
      icon: MessageSquare,
      color: 'bg-gradient-primary',
      action: () => navigate('/patient/symptom-checker')
    },
    {
      title: 'Find Doctors',
      description: 'Browse verified doctors',
      icon: Users,
      color: 'bg-gradient-secondary',
      action: () => navigate('/patient/doctors')
    },
    {
      title: 'Skin Analysis',
      description: 'Upload skin photos for AI analysis',
      icon: Camera,
      color: 'bg-success',
      action: () => navigate('/patient/skin-prediction')
    },
    {
      title: 'Appointments',
      description: 'View upcoming consultations',
      icon: Calendar,
      color: 'bg-warning',
      action: () => navigate('/patient/appointments')
    }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5 flex">
      <PatientSidebar />
      
      <motion.div 
        className="flex-1 ml-0 md:ml-64 w-full"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="p-4 sm:p-6 lg:p-8 max-w-[1600px] mx-auto">
          {/* Notification Icon - Top Right */}
          <div className="flex items-center justify-end mb-6">
            <NotificationDropdown />
          </div>
          
          {/* Header */}
          <div className="mb-8 md:mb-10 pt-14 md:pt-0">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-0 mb-3">
              <div className="flex-1">
                <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold bg-gradient-to-r from-primary via-foreground to-foreground/80 bg-clip-text text-transparent mb-2">
                  Welcome back, {user?.name}!
                </h1>
                <div className="h-1.5 w-32 bg-gradient-to-r from-primary via-primary/70 to-transparent rounded-full" />
              </div>
            </div>
            <p className="text-base md:text-lg text-muted-foreground font-medium">
              Here's your health overview and quick actions
            </p>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 lg:gap-8">
            {/* Main Content - Takes 2/3 width on large screens */}
            <div className="xl:col-span-2 space-y-6 lg:space-y-8">
              {/* Health Stats */}
              <div>
                <div className="flex items-center justify-between mb-5">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-gradient-to-br from-primary/20 to-primary/10 rounded-lg">
                      <Activity className="h-5 w-5 text-primary" />
                    </div>
                    <h2 className="text-xl sm:text-2xl font-bold bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
                      Your Health Overview
                    </h2>
                  </div>
                  {isLoading && (
                    <div className="h-5 w-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-5">
                  {isLoading ? (
                    // Skeleton loading with better animation
                    <>
                      {[0, 1, 2].map((i) => (
                        <motion.div
                          key={i}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ delay: i * 0.1 }}
                          className="bg-card/50 border border-border rounded-2xl p-6 h-36 sm:h-40 animate-pulse"
                        >
                          <div className="h-4 bg-muted rounded-lg w-2/3 mb-4" />
                          <div className="h-10 bg-muted rounded-lg w-1/2 mb-4" />
                          <div className="h-2 bg-muted rounded-full w-full" />
                        </motion.div>
                      ))}
                    </>
                  ) : (
                    <>
                      <StatCard
                        title="Symptom Checks"
                        value={stats.symptomChecks.toString()}
                        icon={<Activity className="w-5 h-5 sm:w-6 sm:h-6" />}
                        trend={{ value: 0, isPositive: true }}
                        delay={0.4}
                      />
                      <StatCard
                        title="Consultations"
                        value={stats.consultations.toString()}
                        icon={<Users className="w-5 h-5 sm:w-6 sm:h-6" />}
                        trend={{ value: 0, isPositive: true }}
                        delay={0.5}
                      />
                      <StatCard
                        title="Health Score"
                        value={stats.healthScore}
                        icon={<Heart className="w-5 h-5 sm:w-6 sm:h-6" />}
                        trend={{ value: 0, isPositive: true }}
                        delay={0.6}
                      />
                    </>
                  )}
                </div>
              </div>

              {/* Quick Actions */}
              <div>
                <div className="flex items-center gap-3 mb-5">
                  <div className="p-2 bg-gradient-to-br from-primary/20 to-primary/10 rounded-lg">
                    <TrendingUp className="h-5 w-5 text-primary" />
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
                    Quick Actions
                  </h2>
                </div>
                <div className="grid sm:grid-cols-2 gap-4 lg:gap-5">
                  {quickActions.map((action, index) => (
                    <ActionCard
                      key={action.title}
                      title={action.title}
                      description={action.description}
                      icon={<action.icon />}
                      onClick={action.action}
                      delay={0.7 + index * 0.1}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Sidebar Content - Enhanced */}
            <div className="space-y-6 lg:space-y-8">
              {/* Profile Card */}
              <div>
                <ProfileCard
                  name={user?.name || 'Patient'}
                  role="Patient"
                  email={user?.email || ''}
                  avatar={user?.avatar}
                  stats={[
                    { label: 'Age', value: patientProfile?.dateOfBirth ? calculateAge(patientProfile.dateOfBirth) : 'N/A' },
                    { label: 'Gender', value: patientProfile?.gender || 'N/A' },
                    { label: 'Blood Group', value: patientProfile?.bloodType || 'N/A' },
                  ]}
                  delay={0}
                />
              </div>

              {/* Recent Activity - Extended */}
              <div className="flex-1">
                <Card className="medical-card relative overflow-hidden hover:shadow-xl transition-all duration-300 border-2 border-border/50 hover:border-primary/30 rounded-2xl h-full bg-gradient-to-br from-white via-white to-slate-50/30">
                  {/* Decorative Background Elements */}
                  <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-primary/5 to-transparent rounded-full blur-3xl pointer-events-none" />
                  <div className="absolute bottom-0 left-0 w-48 h-48 bg-gradient-to-tr from-primary/3 to-transparent rounded-full blur-2xl pointer-events-none" />
                  
                  <CardHeader className="relative z-10 pb-6 border-b border-primary/10">
                    <CardTitle className="text-xl sm:text-2xl font-bold flex items-center gap-3">
                      <div className="p-2.5 bg-gradient-to-br from-primary/20 to-primary/10 rounded-xl shadow-sm">
                        <Activity className="h-6 w-6 text-primary" />
                      </div>
                      <span className="bg-gradient-to-r from-primary via-primary/80 to-primary/60 bg-clip-text text-transparent">
                        Recent Activity
                      </span>
                    </CardTitle>
                    <p className="text-sm text-muted-foreground mt-2 ml-14">
                      Track your latest health interactions
                    </p>
                  </CardHeader>
                  <CardContent className="space-y-4 relative z-10 pt-6 pb-6">
                    {recentActivity.map((activity, index) => (
                      <motion.div 
                        key={index} 
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.1 }}
                        className="group flex items-start space-x-4 p-4 rounded-xl hover:bg-gradient-to-r hover:from-primary/10 hover:to-primary/5 transition-all duration-300 cursor-pointer border-2 border-transparent hover:border-primary/30 hover:shadow-md"
                      >
                        <div className="mt-0.5 p-2 rounded-xl bg-gradient-to-br from-primary/15 to-primary/5 shadow-sm group-hover:shadow-md group-hover:scale-110 transition-all duration-300">
                          {activity.status === 'completed' ? (
                            <CheckCircle2 className="h-5 w-5 text-success" />
                          ) : (
                            <AlertCircle className="h-5 w-5 text-warning" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <p className="text-base font-bold text-foreground group-hover:text-primary transition-colors">
                            {activity.title}
                          </p>
                          <p className="text-sm text-muted-foreground leading-relaxed">
                            {activity.description}
                          </p>
                          <div className="flex items-center gap-2 pt-1">
                            <div className="h-1 w-1 rounded-full bg-primary/50" />
                            <p className="text-xs text-primary font-semibold tracking-wide">
                              {activity.time}
                            </p>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                    
                    {/* Empty State */}
                    {recentActivity.length === 0 && (
                      <div className="text-center py-12">
                        <Activity className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3" />
                        <p className="text-sm text-muted-foreground">No recent activity yet</p>
                        <p className="text-xs text-muted-foreground/70 mt-1">Start your health journey today!</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default PatientDashboard;