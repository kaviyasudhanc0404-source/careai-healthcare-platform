import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Users,
  UserCheck,
  Calendar,
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Bell,
  BarChart3,
  Settings
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import StatCard from '@/components/StatCard';
import ProfileCard from '@/components/ProfileCard';
import ActionCard from '@/components/ActionCard';
import { apiFetch } from '@/lib/api';
import { toast } from 'sonner';

const AdminDashboard: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalDoctors: 0,
    activeDoctors: 0,
    totalPatients: 0,
    todayAppointments: 0,
    doctorTrend: 0,
    patientTrend: 0,
    activeDoctorTrend: 0
  });
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  useEffect(() => {
    fetchDashboardData();
    fetchUnreadNotifications();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const response = await apiFetch<any>('/api/admin/stats');
      
      setStats({
        totalDoctors: response.overview?.totalDoctors || 0,
        activeDoctors: response.overview?.activeDoctors || 0,
        totalPatients: response.overview?.totalPatients || 0,
        todayAppointments: response.overview?.todayAppointments || 0,
        doctorTrend: response.trends?.doctorTrend || 0,
        patientTrend: response.trends?.patientTrend || 0,
        activeDoctorTrend: response.trends?.activeDoctorTrend || 0
      });
    } catch (error: any) {
      console.error('Failed to fetch dashboard data:', error);
      // Fetch individual counts as fallback
      try {
        const doctorsRes = await apiFetch<{ doctors: any[] }>('/api/admin/doctors');
        const patientsRes = await apiFetch<{ users: any[] }>('/api/admin/patients');
        
        const doctors = doctorsRes.doctors || [];
        const activeDoctors = doctors.filter((d: any) => d.isApproved && !d.isBlocked).length;
        
        setStats({
          totalDoctors: doctors.length,
          activeDoctors: activeDoctors,
          totalPatients: (patientsRes.users || []).length,
          todayAppointments: 0,
          doctorTrend: 0,
          patientTrend: 0,
          activeDoctorTrend: doctors.length > 0 ? Math.round((activeDoctors / doctors.length) * 100) : 0
        });
      } catch (fallbackError) {
        console.error('Fallback fetch failed:', fallbackError);
        toast.error('Failed to load dashboard statistics');
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchUnreadNotifications = async () => {
    try {
      const response = await apiFetch<{ unreadCount: number }>('/api/notifications/unread-count');
      setUnreadNotifications(response.unreadCount);
    } catch (error) {
      console.error('Failed to fetch unread notifications:', error);
    }
  };

  const systemMetrics = [
    { label: 'System Uptime', value: 99.9 },
    { label: 'Database Performance', value: 95.2 },
    { label: 'API Response Time', value: 87.5 },
    { label: 'User Satisfaction', value: 94.8 }
  ];

  const criticalAlerts = [
    {
      title: '8 Doctor Approvals Pending',
      description: 'New doctor registrations awaiting approval',
      time: '2 hours ago'
    },
    {
      title: '12 Doctors Expiring Soon',
      description: 'Licenses expiring within 7 days',
      time: '4 hours ago'
    },
    {
      title: 'System Backup Overdue',
      description: 'Last backup completed 3 days ago',
      time: '1 day ago'
    }
  ];

  const recentActivity = [
    {
      type: 'doctor_approval',
      title: 'Doctor Approved',
      description: 'Dr. Sarah Wilson - Cardiology approved',
      time: '2 hours ago'
    },
    {
      type: 'patient_registration',
      title: 'New Patient Registration',
      description: 'John Doe registered successfully',
      time: '3 hours ago'
    },
    {
      type: 'appointment_scheduled',
      title: 'Appointment Scheduled',
      description: 'Emergency consultation booked',
      time: '4 hours ago'
    },
    {
      type: 'system_alert',
      title: 'System Alert Resolved',
      description: 'Database optimization completed',
      time: '6 hours ago'
    }
  ];

  return (
    <div className="p-4 md:p-6 lg:p-8">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-6 md:mb-8"
      >
        <h1 className="text-2xl md:text-3xl font-bold mb-2">
          Dashboard Overview
        </h1>
        <p className="text-sm md:text-base text-muted-foreground">
          Welcome back, {user?.name}. Here's what's happening today.
        </p>
        
        <div className="flex flex-col sm:flex-row gap-3 mt-4 md:mt-6">
          <Button 
            variant="outline" 
            className="gap-2 justify-center"
            onClick={() => navigate('/admin/notifications')}
          >
            <Bell className="h-4 w-4" />
            Notifications
            {unreadNotifications > 0 && (
              <Badge variant="destructive" className="ml-2">{unreadNotifications}</Badge>
            )}
          </Button>
          <Button 
            className="gap-2 justify-center"
            onClick={() => navigate('/admin/reports')}
          >
            <BarChart3 className="h-4 w-4" />
            View Reports
          </Button>
        </div>
      </motion.div>

      <div className="grid lg:grid-cols-3 gap-6 md:gap-8">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6 md:space-y-8">
          {/* Main Stats Grid */}
          <div>
            <h2 className="text-lg md:text-xl font-semibold mb-4">System Overview</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
              <StatCard
                title="Total Doctors"
                value={loading ? '...' : stats.totalDoctors.toString()}
                icon={<Users className="w-5 h-5 md:w-6 md:h-6" />}
                trend={stats.doctorTrend !== 0 ? { value: Math.abs(stats.doctorTrend), isPositive: stats.doctorTrend > 0 } : undefined}
                delay={0.1}
              />
              <StatCard
                title="Active Doctors"
                value={loading ? '...' : stats.activeDoctors.toString()}
                icon={<UserCheck className="w-5 h-5 md:w-6 md:h-6" />}
                trend={stats.activeDoctorTrend > 0 ? { value: stats.activeDoctorTrend, isPositive: true } : undefined}
                delay={0.2}
              />
              <StatCard
                title="Total Patients"
                value={loading ? '...' : stats.totalPatients.toLocaleString()}
                icon={<Activity className="w-5 h-5 md:w-6 md:h-6" />}
                trend={stats.patientTrend !== 0 ? { value: Math.abs(stats.patientTrend), isPositive: stats.patientTrend > 0 } : undefined}
                delay={0.3}
              />
              <StatCard
                title="Today's Appointments"
                value={loading ? '...' : stats.todayAppointments.toString()}
                icon={<Calendar className="w-5 h-5 md:w-6 md:h-6" />}
                delay={0.4}
              />
            </div>
          </div>

          {/* Quick Actions */}
          <div>
            <h2 className="text-lg md:text-xl font-semibold mb-4">Management Actions</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4">
              <ActionCard
                title="Doctor Management"
                description="Approve, verify, and manage doctor accounts"
                icon={<UserCheck className="w-6 h-6" />}
                onClick={() => navigate('/admin/doctors')}
                delay={0.5}
              />
              <ActionCard
                title="Patient Management"
                description="View and manage patient accounts"
                icon={<Users className="w-6 h-6" />}
                onClick={() => navigate('/admin/patients')}
                delay={0.6}
              />
              <ActionCard
                title="Reports & Analytics"
                description="View system metrics and analytics"
                icon={<BarChart3 className="w-6 h-6" />}
                onClick={() => navigate('/admin/reports')}
                delay={0.7}
              />
              <ActionCard
                title="System Settings"
                description="Configure system and security settings"
                icon={<Settings className="w-6 h-6" />}
                onClick={() => navigate('/admin/settings')}
                delay={0.8}
              />
            </div>
          </div>

          {/* System Performance - keep existing */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <h2 className="text-xl font-semibold mb-4">System Performance</h2>
            <Card className="medical-card">
              <CardContent className="p-6">
                <div className="grid md:grid-cols-2 gap-6">
                  {systemMetrics.map((metric, index) => (
                    <div key={metric.label} className="text-center">
                      <div className="text-2xl font-bold text-primary mb-1">
                        {metric.value}%
                      </div>
                      <div className="text-sm font-medium mb-2">{metric.label}</div>
                      <div className={`text-xs flex items-center justify-center gap-1 ${
                        metric.value > 90 ? 'text-success' : metric.value > 70 ? 'text-warning' : 'text-destructive'
                      }`}>
                        {metric.value > 90 ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : (
                          <AlertTriangle className="h-3 w-3" />
                        )}
                        {metric.value > 90 ? 'Optimal' : metric.value > 70 ? 'Good' : 'Needs Attention'}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Sidebar Content */}
        <div className="space-y-6">
          {/* Profile Card */}
          <ProfileCard
            name={user?.name || 'Admin'}
            role="System Administrator"
            email={user?.email || ''}
            avatar={user?.avatar}
            stats={[
              { label: 'Total Doctors', value: loading ? '...' : stats.totalDoctors.toString() },
              { label: 'Total Patients', value: loading ? '...' : (stats.totalPatients / 1000).toFixed(1) + 'K' },
              { label: 'System Uptime', value: '99.9%' },
            ]}
            delay={0.9}
          />

          {/* Critical Alerts */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.4 }}
          >
            <Card className="medical-card">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-warning" />
                  Critical Alerts
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {criticalAlerts.map((alert, index) => (
                  <div key={index} className="flex items-start space-x-3">
                    <div className="mt-1">
                      <AlertTriangle className="h-4 w-4 text-warning" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium">{alert.title}</p>
                      <p className="text-xs text-muted-foreground mb-1">
                        {alert.description}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {alert.time}
                      </p>
                    </div>
                  </div>
                ))}
                <Button variant="medical-outline" size="sm" className="w-full">
                  View All Alerts
                </Button>
              </CardContent>
            </Card>
          </motion.div>

          {/* Recent Activity */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.5 }}
          >
            <Card className="medical-card">
              <CardHeader>
                <CardTitle className="text-lg">Recent Activity</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {recentActivity.map((activity, index) => (
                  <div key={index} className="flex items-start space-x-3">
                    <div className="mt-1">
                      {activity.type === 'doctor_approval' && <UserCheck className="h-4 w-4 text-primary" />}
                      {activity.type === 'patient_registration' && <Users className="h-4 w-4 text-success" />}
                      {activity.type === 'appointment_scheduled' && <Calendar className="h-4 w-4 text-warning" />}
                      {activity.type === 'system_alert' && <AlertTriangle className="h-4 w-4 text-destructive" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium">{activity.title}</p>
                      <p className="text-xs text-muted-foreground mb-1">
                        {activity.description}
                      </p>
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {activity.time}
                      </p>
                    </div>
                  </div>
                ))}
                <Button variant="medical-outline" size="sm" className="w-full">
                  View All Activity
                </Button>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;