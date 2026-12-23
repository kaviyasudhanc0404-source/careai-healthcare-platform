import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Search, Star, Clock, MapPin, Users } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';

const Doctors: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSpecialty, setSelectedSpecialty] = useState('all');
  const [doctors, setDoctors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDoctors();
  }, []);

  const fetchDoctors = async () => {
    try {
      setLoading(true);
      const response = await apiFetch<{ doctors: any[] }>('/api/doctors');
      const formattedDoctors = response.doctors.map((d: any) => ({
        id: d.id || d._id,
        name: d.name,
        specialization: d.specialization,
        experience: d.experience || 0,
        rating: d.rating || 0,
        ratingCount: d.ratingCount || 0,
        fee: d.fee || 0,
        avatar: d.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${d.name}`,
        location: 'Available Online',
        availability: 'Available for consultation',
        patients: d.patientCount || 0,
        description: `Experienced ${d.specialization} specialist`
      }));
      setDoctors(formattedDoctors);
    } catch (error) {
      console.error('Failed to fetch doctors:', error);
      toast.error('Failed to load doctors');
      setDoctors([]);
    } finally {
      setLoading(false);
    }
  };

  /** Profiles and booking are part of the patient portal */
  const openForPatients = (path: string) => {
    if (!user) navigate('/login');
    else if (user.role === 'patient') navigate(path);
    else toast.info('Doctor profiles and booking are available to patients');
  };
  const handleViewProfile = (doctorId: string) => openForPatients(`/patient/doctor-profile/${doctorId}`);
  const handleBookNow = () => openForPatients('/patient/doctors');

  // Get unique specialties from doctors
  const specialties = ['all', ...new Set(doctors.map(d => d.specialization))];

  const filteredDoctors = doctors.filter(doctor => {
    const matchesSearch = doctor.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         doctor.specialization.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesSpecialty = selectedSpecialty === 'all' || doctor.specialization === selectedSpecialty;
    return matchesSearch && matchesSpecialty;
  });

  return (
    <div className="min-h-screen bg-background">
      <div className="container-medical py-8">
        {/* Header */}
        <Button
          variant="ghost"
          onClick={() => navigate('/')}
          className="flex items-center space-x-2 mb-8"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Home</span>
        </Button>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-12"
        >
          <h1 className="text-4xl md:text-5xl font-bold text-foreground mb-6">
            Find Your <span className="bg-gradient-hero bg-clip-text text-transparent">Doctor</span>
          </h1>
          <p className="text-xl text-muted-foreground max-w-3xl mx-auto">
            Connect with verified healthcare professionals from our trusted network.
            All doctors are personally vetted and approved by our medical team.
          </p>
        </motion.div>

        {/* Search and Filter */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="mb-8"
        >
          <Card className="medical-card">
            <CardContent className="p-6">
              <div className="flex flex-col md:flex-row gap-4">
                <div className="flex-1 relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search doctors by name or specialty..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                  />
                </div>
                <Select value={selectedSpecialty} onValueChange={setSelectedSpecialty}>
                  <SelectTrigger className="w-full md:w-[200px]">
                    <SelectValue placeholder="All Specialties" />
                  </SelectTrigger>
                  <SelectContent>
                    {specialties.map((specialty) => (
                      <SelectItem key={specialty} value={specialty}>
                        {specialty === 'all' ? 'All Specialties' : specialty}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Results Count */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="mb-8"
        >
          {loading ? (
            <p className="text-muted-foreground">Loading doctors...</p>
          ) : (
            <p className="text-muted-foreground">
              Showing {filteredDoctors.length} of {doctors.length} doctors
            </p>
          )}
        </motion.div>

        {/* Doctors Grid */}
        {loading ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <Card key={i} className="medical-card">
                <CardContent className="p-6">
                  <div className="animate-pulse">
                    <div className="h-20 w-20 bg-muted rounded-full mb-4"></div>
                    <div className="h-4 bg-muted rounded mb-2"></div>
                    <div className="h-3 bg-muted rounded mb-4"></div>
                    <div className="h-12 bg-muted rounded"></div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
          {filteredDoctors.map((doctor, index) => (
            <motion.div
              key={doctor.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
            >
              <Card className="medical-card hover:shadow-medical-medium transition-medical h-full flex flex-col">
                <CardContent className="p-6 flex flex-col h-full">
                  {/* Doctor Header */}
                  <div className="flex items-start space-x-4 mb-4">
                    <img
                      src={doctor.avatar}
                      alt={doctor.name}
                      className="w-16 h-16 rounded-full bg-muted"
                    />
                    <div className="flex-1">
                      <h3 className="font-bold text-foreground text-lg">{doctor.name}</h3>
                      <p className="text-primary font-medium">{doctor.specialization}</p>
                      <div className="flex items-center space-x-2 mt-1">
                        <MapPin className="h-3 w-3 text-muted-foreground" />
                        <span className="text-xs text-muted-foreground">{doctor.location}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex-1 space-y-4">
                    {/* Stats */}
                    <div className="grid grid-cols-3 gap-2">
                      <div className="text-center">
                        <div className="flex items-center justify-center space-x-1">
                          <Star className="h-3 w-3 text-warning fill-warning" />
                          <span className="text-sm font-semibold">{doctor.ratingCount ? doctor.rating.toFixed(1) : 'New'}</span>
                        </div>
                        <p className="text-xs text-muted-foreground">Rating</p>
                      </div>
                      <div className="text-center">
                        <div className="flex items-center justify-center space-x-1">
                          <Clock className="h-3 w-3 text-muted-foreground" />
                          <span className="text-sm font-semibold">{doctor.experience}y</span>
                        </div>
                        <p className="text-xs text-muted-foreground">Experience</p>
                      </div>
                      <div className="text-center">
                        <div className="flex items-center justify-center space-x-1">
                          <Users className="h-3 w-3 text-muted-foreground" />
                          <span className="text-sm font-semibold">{doctor.patients}</span>
                        </div>
                        <p className="text-xs text-muted-foreground">Patients</p>
                      </div>
                    </div>

                    {/* Description */}
                    <p className="text-sm text-muted-foreground line-clamp-2">
                      {doctor.description}
                    </p>

                    {/* Availability */}
                    <div className="flex items-center justify-between">
                      <Badge variant="secondary" className="text-xs">
                        {doctor.availability}
                      </Badge>
                      <span className="text-lg font-bold text-foreground">
                        ₹{doctor.fee.toLocaleString('en-IN')}
                        <span className="text-sm font-normal text-muted-foreground">/session</span>
                      </span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex space-x-2 mt-4">
                    <Button 
                      variant="medical-outline" 
                      size="sm" 
                      className="flex-1"
                      onClick={() => handleViewProfile(doctor.id)}
                    >
                      View Profile
                    </Button>
                    <Button 
                      variant="medical" 
                      size="sm" 
                      className="flex-1"
                      onClick={handleBookNow}
                    >
                      Book Now
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
        )}

        {/* CTA Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="mt-16 text-center"
        >
          <Card className="medical-card bg-gradient-primary text-white">
            <CardContent className="p-12">
              <h2 className="text-3xl font-bold mb-4">Ready to Get Started?</h2>
              <p className="text-lg mb-8 opacity-90">
                Sign up now to book appointments with our verified doctors.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Button 
                  variant="secondary" 
                  size="lg"
                  onClick={() => navigate('/signup')}
                >
                  Create Account
                </Button>
                <Button 
                  variant="outline" 
                  size="lg"
                  className="text-white border-white hover:bg-white hover:text-primary"
                  onClick={() => navigate('/login')}
                >
                  Sign In
                </Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
};

export default Doctors;