import React, { useState, useEffect } from 'react';
import { apiFetch } from '@/lib/api';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import PatientSidebar from '@/components/patient/PatientSidebar';
import NotificationDropdown from '@/components/NotificationDropdown';
import { useNavigate } from 'react-router-dom';
import {
  FileText,
  Brain,
  Camera,
  Stethoscope,
  Calendar,
  Download,
  Search,
  Activity,
  AlertCircle,
  Clock,
  CheckCircle2,
  ArrowLeft,
  RefreshCw
} from 'lucide-react';

interface HealthLogEntry {
  id: string;
  type: 'symptom_check' | 'skin_analysis' | 'consultation' | 'appointment';
  title: string;
  description: string;
  date: string;
  result?: string;
  doctor?: string;
  status: 'completed' | 'pending' | 'follow_up_needed';
  tags: string[];
}

const HealthLog: React.FC = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'all' | 'symptom_check' | 'consultation' | 'appointment'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [healthEntries, setHealthEntries] = useState<HealthLogEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchHealthLog();
  }, []);

  const fetchHealthLog = async () => {
    try {
      setLoading(true);
      const entries: HealthLogEntry[] = [];

      // Fetch appointments
      try {
        const appointmentsData = await apiFetch<{ appointments: any[] }>('/api/appointments/me');
        const appointments = appointmentsData.appointments || [];

        // Process appointments
        appointments.forEach((apt: any) => {
          const isCompleted = apt.status === 'completed';
          const isCancelled = apt.status === 'cancelled' || apt.status === 'declined';
          const isPending = apt.status === 'confirmed' || apt.status === 'pending';

          entries.push({
            id: apt._id,
            type: isCompleted ? 'consultation' : 'appointment',
            title: isCompleted 
              ? `Consultation with Dr. ${apt.doctor?.user?.name || apt.doctor?.name || 'Doctor'}` 
              : `${isPending ? 'Scheduled' : 'Cancelled'} Appointment`,
            description: `${apt.consultationType || 'General'} consultation${apt.symptoms ? ' - ' + apt.symptoms.substring(0, 100) : ''}`,
            date: apt.preferredDate,
            result: isCompleted ? 'Consultation completed successfully' : isCancelled ? 'Appointment was cancelled' : undefined,
            doctor: `Dr. ${apt.doctor?.user?.name || apt.doctor?.name || 'Doctor'}`,
            status: isCompleted ? 'completed' : isCancelled ? 'follow_up_needed' : 'pending',
            tags: [
              apt.consultationType || 'general',
              apt.doctor?.specialization || 'consultation',
              apt.status
            ].filter(Boolean)
          });
        });
      } catch (error) {
        console.error('Error fetching appointments:', error);
      }

      // AI symptom checker conversations (saved on the server)
      try {
        const { sessions } = await apiFetch<{ sessions: { _id: string; title: string; createdAt: string }[] }>('/api/rag/sessions');
        sessions.forEach((session) => {
          entries.push({
            id: `symptom-${session._id}`,
            type: 'symptom_check',
            title: 'AI Symptom Check',
            description: session.title,
            date: session.createdAt,
            status: 'completed',
            tags: ['ai-analysis', 'symptoms']
          });
        });
      } catch (error) {
        console.error('Error loading symptom history:', error);
      }

      // Sort by date (newest first)
      entries.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      
      setHealthEntries(entries);
    } catch (error) {
      console.error('Failed to fetch health log:', error);
      setHealthEntries([]);
    } finally {
      setLoading(false);
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'symptom_check': return Brain;
      case 'skin_analysis': return Camera;
      case 'consultation': return Stethoscope;
      case 'appointment': return Calendar;
      default: return FileText;
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'symptom_check': return 'bg-gradient-to-br from-blue-500 to-blue-600';
      case 'skin_analysis': return 'bg-gradient-to-br from-purple-500 to-purple-600';
      case 'consultation': return 'bg-gradient-to-br from-green-500 to-green-600';
      case 'appointment': return 'bg-gradient-to-br from-teal-500 to-teal-600';
      default: return 'bg-gradient-to-br from-slate-500 to-slate-600';
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric', 
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const filteredEntries = healthEntries.filter(entry => {
    const matchesTab = activeTab === 'all' || entry.type === activeTab;
    const matchesSearch = entry.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         entry.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         entry.tags.some(tag => tag.toLowerCase().includes(searchTerm.toLowerCase()));
    return matchesTab && matchesSearch;
  });

  const stats = {
    total: healthEntries.length,
    symptomChecks: healthEntries.filter(e => e.type === 'symptom_check').length,
    consultations: healthEntries.filter(e => e.type === 'consultation').length,
    appointments: healthEntries.filter(e => e.type === 'appointment').length,
    followUpNeeded: healthEntries.filter(e => e.status === 'follow_up_needed').length
  };

  return (
    <div className="flex min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-50">
      <PatientSidebar />
      
      <div className="flex-1 ml-0 md:ml-64 transition-all duration-300">
        <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6 sm:mb-8"
          >
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/patient/dashboard')}
              className="mb-4 flex items-center gap-2 hover:gap-3 transition-all"
              style={{ color: '#30C4D8' }}
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </Button>
            
            <div className="flex items-center justify-between mb-4">
              <div className="flex-1"></div>
              <NotificationDropdown />
            </div>
            
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold bg-gradient-to-r from-slate-900 to-slate-600 bg-clip-text text-transparent">
                  Health Log
                </h1>
                <p className="text-slate-600 mt-1 text-sm sm:text-base">Track your health journey and medical history</p>
              </div>
              
              <div className="flex gap-2">
                <Button 
                  onClick={fetchHealthLog}
                  variant="outline"
                  size="sm"
                  className="self-start sm:self-auto"
                >
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Refresh
                </Button>
                <Button 
                  size="sm"
                  className="text-white self-start sm:self-auto"
                  style={{ backgroundColor: '#30C4D8' }}
                  onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#1FA8BD'}
                  onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#30C4D8'}
                >
                  <Download className="h-4 w-4 mr-2" />
                  <span className="hidden sm:inline">Export Report</span>
                  <span className="sm:hidden">Export</span>
                </Button>
              </div>
            </div>
          </motion.div>

          {/* Stats Cards */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="grid grid-cols-4 gap-3 sm:gap-4 lg:gap-6 mb-6 sm:mb-8"
          >
            <motion.div whileHover={{ y: -4, scale: 1.02 }} transition={{ type: "spring", stiffness: 300 }}>
              <Card className="border-slate-200 shadow-sm hover:shadow-md transition-all duration-300 rounded-2xl overflow-hidden relative group">
                <div className="absolute inset-0 bg-gradient-to-br from-purple-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                <CardContent className="p-4 sm:p-6">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <p className="text-xs sm:text-sm font-medium text-slate-600">Total Entries</p>
                      <p className="text-2xl sm:text-3xl font-bold" style={{ color: '#30C4D8' }}>
                        {stats.total}
                      </p>
                    </div>
                    <div className="rounded-full p-2 sm:p-3" style={{ backgroundColor: '#E5F9FC' }}>
                      <Activity className="h-5 w-5 sm:h-6 sm:w-6" style={{ color: '#30C4D8' }} />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div whileHover={{ y: -4, scale: 1.02 }} transition={{ type: "spring", stiffness: 300 }}>
              <Card className="border-slate-200 shadow-sm hover:shadow-md transition-all duration-300 rounded-2xl overflow-hidden relative group">
                <div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                <CardContent className="p-4 sm:p-6">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <p className="text-xs sm:text-sm font-medium text-slate-600">Symptom Checks</p>
                      <p className="text-2xl sm:text-3xl font-bold text-blue-500">
                        {stats.symptomChecks}
                      </p>
                    </div>
                    <div className="rounded-full p-2 sm:p-3 bg-blue-50">
                      <Brain className="h-5 w-5 sm:h-6 sm:w-6 text-blue-500" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div whileHover={{ y: -4, scale: 1.02 }} transition={{ type: "spring", stiffness: 300 }}>
              <Card className="border-slate-200 shadow-sm hover:shadow-md transition-all duration-300 rounded-2xl overflow-hidden relative group">
                <div className="absolute inset-0 bg-gradient-to-br from-green-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                <CardContent className="p-4 sm:p-6">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <p className="text-xs sm:text-sm font-medium text-slate-600">Consultations</p>
                      <p className="text-2xl sm:text-3xl font-bold text-green-500">
                        {stats.consultations}
                      </p>
                    </div>
                    <div className="rounded-full p-2 sm:p-3 bg-green-50">
                      <Stethoscope className="h-5 w-5 sm:h-6 sm:w-6 text-green-500" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div whileHover={{ y: -4, scale: 1.02 }} transition={{ type: "spring", stiffness: 300 }}>
              <Card className="border-slate-200 shadow-sm hover:shadow-md transition-all duration-300 rounded-2xl overflow-hidden relative group">
                <div className="absolute inset-0 bg-gradient-to-br from-orange-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                <CardContent className="p-4 sm:p-6">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <p className="text-xs sm:text-sm font-medium text-slate-600">Need Follow-up</p>
                      <p className="text-2xl sm:text-3xl font-bold text-orange-500">
                        {stats.followUpNeeded}
                      </p>
                    </div>
                    <div className="rounded-full p-2 sm:p-3 bg-orange-50">
                      <AlertCircle className="h-5 w-5 sm:h-6 sm:w-6 text-orange-500" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          </motion.div>

          {/* Tabs and Filters */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="mb-6"
          >
            <Card className="border-slate-200 shadow-sm rounded-2xl">
              <CardContent className="p-4 sm:p-6">
                {/* Tabs */}
                <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as any)} className="mb-6">
                  <TabsList className="grid w-full grid-cols-4 h-11 bg-slate-100 p-1 rounded-xl">
                    <TabsTrigger 
                      value="all"
                      className="rounded-lg data-[state=active]:shadow-sm transition-all"
                      style={{ 
                        backgroundColor: activeTab === 'all' ? '#30C4D8' : 'transparent',
                        color: activeTab === 'all' ? 'white' : '#64748B'
                      }}
                    >
                      <FileText className="h-4 w-4 mr-2" />
                      <span className="hidden sm:inline">All ({stats.total})</span>
                    </TabsTrigger>
                    <TabsTrigger 
                      value="symptom_check"
                      className="rounded-lg data-[state=active]:shadow-sm transition-all"
                      style={{ 
                        backgroundColor: activeTab === 'symptom_check' ? '#30C4D8' : 'transparent',
                        color: activeTab === 'symptom_check' ? 'white' : '#64748B'
                      }}
                    >
                      <Brain className="h-4 w-4 mr-2" />
                      <span className="hidden sm:inline">Symptoms ({stats.symptomChecks})</span>
                    </TabsTrigger>
                    <TabsTrigger 
                      value="consultation"
                      className="rounded-lg data-[state=active]:shadow-sm transition-all"
                      style={{ 
                        backgroundColor: activeTab === 'consultation' ? '#30C4D8' : 'transparent',
                        color: activeTab === 'consultation' ? 'white' : '#64748B'
                      }}
                    >
                      <Stethoscope className="h-4 w-4 mr-2" />
                      <span className="hidden sm:inline">Consultations ({stats.consultations})</span>
                    </TabsTrigger>
                    <TabsTrigger 
                      value="appointment"
                      className="rounded-lg data-[state=active]:shadow-sm transition-all"
                      style={{ 
                        backgroundColor: activeTab === 'appointment' ? '#30C4D8' : 'transparent',
                        color: activeTab === 'appointment' ? 'white' : '#64748B'
                      }}
                    >
                      <Calendar className="h-4 w-4 mr-2" />
                      <span className="hidden sm:inline">Appointments ({stats.appointments})</span>
                    </TabsTrigger>
                  </TabsList>
                </Tabs>

                {/* Search */}
                <div className="flex-1">
                  <Label htmlFor="search" className="text-sm font-medium text-slate-700 mb-2 block">
                    Search your health records...
                  </Label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <Input
                      id="search"
                      placeholder="Search by title, description, or tags..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-10 h-11 rounded-xl border-slate-200 focus:ring-2 focus:border-[#30C4D8]"
                      style={{ '--tw-ring-color': '#30C4D8' } as any}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Loading State */}
          {loading ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex items-center justify-center py-20"
            >
              <div className="text-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 mx-auto mb-4" style={{ borderBottomColor: '#30C4D8' }}></div>
                <p className="text-slate-600">Loading health records...</p>
              </div>
            </motion.div>
          ) : (
            <Tabs value={activeTab}>
              <TabsContent value={activeTab}>
                {filteredEntries.length === 0 ? (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                  >
                    <Card className="border-slate-200 shadow-sm rounded-2xl">
                      <CardContent className="p-12 text-center">
                        <div className="rounded-full p-6 inline-block mb-4" style={{ backgroundColor: '#E5F9FC' }}>
                          <FileText className="h-12 w-12" style={{ color: '#30C4D8' }} />
                        </div>
                        <h3 className="text-lg font-semibold mb-2 text-slate-900">No health records found</h3>
                        <p className="text-slate-600 max-w-md mx-auto">
                          {searchTerm
                            ? 'Try adjusting your search terms to see more results.'
                            : 'Start using CareAI services to build your health log.'}
                        </p>
                        {!searchTerm && (
                          <Button
                            className="mt-4"
                            style={{ backgroundColor: '#30C4D8' }}
                            onClick={() => navigate('/patient/symptom-checker')}
                          >
                            Start Symptom Check
                          </Button>
                        )}
                      </CardContent>
                    </Card>
                  </motion.div>
                ) : (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-4"
                  >
                    <AnimatePresence mode="popLayout">
                      {filteredEntries.map((entry, index) => {
                        const TypeIcon = getTypeIcon(entry.type);
                        return (
                          <motion.div
                            key={entry.id}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -20 }}
                            transition={{ delay: index * 0.05 }}
                            layout
                          >
                            <Card className="border-slate-200 shadow-sm hover:shadow-lg transition-all duration-300 rounded-2xl overflow-hidden group">
                              <CardContent className="p-4 sm:p-6">
                                <div className="flex flex-col sm:flex-row gap-4">
                                  {/* Icon and Type */}
                                  <div className="flex items-start gap-4 flex-1">
                                    <div className={`p-3 rounded-xl ${getTypeColor(entry.type)} text-white shadow-md flex-shrink-0`}>
                                      <TypeIcon className="h-6 w-6" />
                                    </div>
                                    
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-start justify-between mb-2">
                                        <h3 className="font-semibold text-base sm:text-lg text-slate-900">
                                          {entry.title}
                                        </h3>
                                        <div className="ml-4 text-right flex-shrink-0">
                                          <div className="flex items-center gap-1 text-xs text-slate-500 mb-1">
                                            <Clock className="h-3 w-3" />
                                            {formatDate(entry.date)}
                                          </div>
                                          <Badge 
                                            className={
                                              entry.status === 'completed' ? 'bg-green-50 text-green-700 border-green-200' :
                                              entry.status === 'pending' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                                              'bg-orange-50 text-orange-700 border-orange-200'
                                            }
                                          >
                                            {entry.status === 'completed' && <CheckCircle2 className="h-3 w-3 mr-1" />}
                                            {entry.status === 'pending' && <Clock className="h-3 w-3 mr-1" />}
                                            {entry.status === 'follow_up_needed' && <AlertCircle className="h-3 w-3 mr-1" />}
                                            {entry.status.replace('_', ' ')}
                                          </Badge>
                                        </div>
                                      </div>
                                      
                                      <p className="text-sm text-slate-600 mb-3 line-clamp-2">
                                        {entry.description}
                                      </p>

                                      {entry.doctor && (
                                        <div className="flex items-center gap-2 mb-3">
                                          <Stethoscope className="h-4 w-4 text-slate-400" />
                                          <span className="text-sm font-medium text-slate-700">{entry.doctor}</span>
                                        </div>
                                      )}

                                      {entry.result && (
                                        <div className="mb-3 p-3 bg-slate-50 rounded-lg border border-slate-200">
                                          <p className="text-xs font-semibold text-slate-700 mb-1">Result</p>
                                          <p className="text-sm text-slate-600">{entry.result}</p>
                                        </div>
                                      )}

                                      {/* Tags and Actions */}
                                      <div className="flex flex-wrap items-center justify-between gap-3 mt-3 pt-3 border-t border-slate-200">
                                        <div className="flex flex-wrap gap-2">
                                          {entry.tags.slice(0, 3).map((tag, idx) => (
                                            <Badge key={idx} variant="secondary" className="text-xs">
                                              {tag}
                                            </Badge>
                                          ))}
                                        </div>
                                        
                                        <div className="flex gap-2">
                                          {entry.status === 'follow_up_needed' && (
                                            <Button 
                                              size="sm"
                                              className="text-white"
                                              style={{ backgroundColor: '#30C4D8' }}
                                              onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#1FA8BD'}
                                              onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#30C4D8'}
                                            >
                                              Take Action
                                            </Button>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </CardContent>
                            </Card>
                          </motion.div>
                        );
                      })}
                    </AnimatePresence>
                  </motion.div>
                )}
              </TabsContent>
            </Tabs>
          )}
        </div>
      </div>
    </div>
  );
};

export default HealthLog;
