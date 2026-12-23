import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { apiFetch } from '@/lib/api';
import { toast } from 'sonner';
import {
  Star,
  Trash2,
  Search,
  RefreshCw,
  TrendingUp,
  Award,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Calendar,
  MessageSquare,
  Eye,
  EyeOff,
  Globe,
  Stethoscope,
  FilterX,
  Filter
} from 'lucide-react';
import { format } from 'date-fns';

interface DoctorRating {
  _id: string;
  patient: {
    _id: string;
    name: string;
    email: string;
    avatar?: string;
  };
  doctor: {
    _id: string;
    user: {
      name: string;
      email: string;
      avatar?: string;
    };
    specialization: string;
  };
  appointment: {
    _id: string;
    preferredDate: string;
    preferredTime: string;
    status: string;
  };
  rating: number;
  review: string;
  createdAt: string;
}

interface PlatformReview {
  _id: string;
  name: string;
  email?: string;
  role: string;
  rating: number;
  review: string;
  isPublished: boolean;
  createdAt: string;
}

interface DoctorStats {
  totalRatings: number;
  averageRating: number;
  fiveStarCount: number;
  recentRatings: number;
}

interface PlatformStats {
  totalReviews: number;
  averageRating: number;
  publishedCount: number;
  pendingCount: number;
}

const AdminRatings: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'doctor' | 'platform'>('doctor');
  
  // Doctor Ratings State
  const [doctorRatings, setDoctorRatings] = useState<DoctorRating[]>([]);
  const [doctorLoading, setDoctorLoading] = useState(true);
  const [doctorSearchTerm, setDoctorSearchTerm] = useState('');
  const [doctorPage, setDoctorPage] = useState(1);
  const [doctorTotalPages, setDoctorTotalPages] = useState(1);
  const [doctorStats, setDoctorStats] = useState<DoctorStats>({
    totalRatings: 0,
    averageRating: 0,
    fiveStarCount: 0,
    recentRatings: 0
  });

  // Platform Reviews State
  const [platformReviews, setPlatformReviews] = useState<PlatformReview[]>([]);
  const [platformLoading, setPlatformLoading] = useState(true);
  const [platformSearchTerm, setPlatformSearchTerm] = useState('');
  const [platformPage, setPlatformPage] = useState(1);
  const [platformTotalPages, setPlatformTotalPages] = useState(1);
  const [platformStats, setPlatformStats] = useState<PlatformStats>({
    totalReviews: 0,
    averageRating: 0,
    publishedCount: 0,
    pendingCount: 0
  });

  // Doctor Filtering State
  const [minRating, setMinRating] = useState<number>(0);
  const [hasReviews, setHasReviews] = useState<boolean>(false);
  const [selectedSpecialization, setSelectedSpecialization] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'rating' | 'reviews' | 'name'>('rating');

  // Dialog State
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<{ id: string; type: 'doctor' | 'platform' } | null>(null);

  // Mark page as viewed to clear badge
  useEffect(() => {
    localStorage.setItem('admin_lastViewed_ratings', new Date().toISOString());
  }, []);

  useEffect(() => {
    if (activeTab === 'doctor') {
      fetchDoctorRatings();
    } else {
      fetchPlatformReviews();
    }
  }, [activeTab, doctorPage, platformPage]);

  const fetchDoctorRatings = async () => {
    try {
      setDoctorLoading(true);
      const response = await apiFetch<{
        ratings: DoctorRating[];
        total: number;
        page: number;
        pages: number;
      }>(`/api/ratings/admin/all?page=${doctorPage}&limit=20`);
      
      setDoctorRatings(response.ratings);
      setDoctorTotalPages(response.pages);
      
      const total = response.total;
      const avg = response.ratings.reduce((sum, r) => sum + r.rating, 0) / (response.ratings.length || 1);
      const fiveStars = response.ratings.filter(r => r.rating === 5).length;
      const recent = response.ratings.filter(r => {
        const createdDate = new Date(r.createdAt);
        const weekAgo = new Date();
        weekAgo.setDate(weekAgo.getDate() - 7);
        return createdDate > weekAgo;
      }).length;
      
      setDoctorStats({
        totalRatings: total,
        averageRating: Math.round(avg * 10) / 10,
        fiveStarCount: fiveStars,
        recentRatings: recent
      });
    } catch (error) {
      console.error('Error fetching doctor ratings:', error);
      toast.error('Failed to load doctor ratings');
    } finally {
      setDoctorLoading(false);
    }
  };

  const fetchPlatformReviews = async () => {
    try {
      setPlatformLoading(true);
      const response = await apiFetch<{
        reviews: PlatformReview[];
        total: number;
        page: number;
        pages: number;
      }>(`/api/platform-reviews/admin/all?page=${platformPage}&limit=20`);
      
      setPlatformReviews(response.reviews);
      setPlatformTotalPages(response.pages);
      
      const total = response.total;
      const avg = response.reviews.reduce((sum, r) => sum + r.rating, 0) / (response.reviews.length || 1);
      const published = response.reviews.filter(r => r.isPublished).length;
      const pending = response.reviews.filter(r => !r.isPublished).length;
      
      setPlatformStats({
        totalReviews: total,
        averageRating: Math.round(avg * 10) / 10,
        publishedCount: published,
        pendingCount: pending
      });
    } catch (error) {
      console.error('Error fetching platform reviews:', error);
      toast.error('Failed to load platform reviews');
    } finally {
      setPlatformLoading(false);
    }
  };

  const handleDeleteItem = async () => {
    if (!itemToDelete) return;
    
    try {
      if (itemToDelete.type === 'doctor') {
        await apiFetch(`/api/ratings/${itemToDelete.id}`, { method: 'DELETE' });
        toast.success('Doctor rating deleted successfully');
        fetchDoctorRatings();
      } else {
        await apiFetch(`/api/platform-reviews/${itemToDelete.id}`, { method: 'DELETE' });
        toast.success('Platform review deleted successfully');
        fetchPlatformReviews();
      }
      setDeleteDialogOpen(false);
      setItemToDelete(null);
    } catch (error: any) {
      toast.error(error.message || 'Failed to delete item');
    }
  };

  const handleTogglePublish = async (reviewId: string) => {
    try {
      await apiFetch(`/api/platform-reviews/${reviewId}/publish`, { method: 'PUT' });
      toast.success('Review status updated');
      fetchPlatformReviews();
    } catch (error: any) {
      toast.error(error.message || 'Failed to update review status');
    }
  };

  const filteredDoctorRatings = doctorRatings.filter(rating => {
    const searchLower = doctorSearchTerm.toLowerCase();
    return (
      rating.patient.name.toLowerCase().includes(searchLower) ||
      rating.doctor.user.name.toLowerCase().includes(searchLower) ||
      rating.doctor.specialization.toLowerCase().includes(searchLower) ||
      rating.review.toLowerCase().includes(searchLower)
    );
  });

  const filteredPlatformReviews = platformReviews.filter(review => {
    const searchLower = platformSearchTerm.toLowerCase();
    return (
      review.name.toLowerCase().includes(searchLower) ||
      (review.email && review.email.toLowerCase().includes(searchLower)) ||
      review.role.toLowerCase().includes(searchLower) ||
      review.review.toLowerCase().includes(searchLower)
    );
  });

  // Aggregate doctors with their ratings
  const getDoctorsWithRatings = () => {
    const doctorMap = new Map<string, {
      id: string;
      name: string;
      email: string;
      avatar?: string;
      specialization: string;
      ratings: DoctorRating[];
      totalRatings: number;
      averageRating: number;
      reviewsCount: number;
    }>();

    filteredDoctorRatings.forEach((rating) => {
      const doctorId = rating.doctor._id;
      if (!doctorMap.has(doctorId)) {
        doctorMap.set(doctorId, {
          id: doctorId,
          name: rating.doctor.user.name,
          email: rating.doctor.user.email,
          avatar: rating.doctor.user.avatar,
          specialization: rating.doctor.specialization,
          ratings: [],
          totalRatings: 0,
          averageRating: 0,
          reviewsCount: 0
        });
      }

      const doctor = doctorMap.get(doctorId)!;
      doctor.ratings.push(rating);
      doctor.totalRatings++;
      if (rating.review && rating.review.trim() !== '') {
        doctor.reviewsCount++;
      }
    });

    // Calculate average ratings
    doctorMap.forEach((doctor) => {
      const sum = doctor.ratings.reduce((acc, r) => acc + r.rating, 0);
      doctor.averageRating = doctor.totalRatings > 0 ? sum / doctor.totalRatings : 0;
    });

    return Array.from(doctorMap.values());
  };

  // Get unique specializations
  const getSpecializations = () => {
    const specs = new Set<string>();
    doctorRatings.forEach((rating) => {
      if (rating.doctor.specialization) {
        specs.add(rating.doctor.specialization);
      }
    });
    return Array.from(specs).sort();
  };

  // Filter and sort doctors
  const getFilteredDoctors = () => {
    let doctors = getDoctorsWithRatings();

    // Apply filters
    if (minRating > 0) {
      doctors = doctors.filter(d => d.averageRating >= minRating);
    }

    if (hasReviews) {
      doctors = doctors.filter(d => d.reviewsCount > 0);
    }

    if (selectedSpecialization !== 'all') {
      doctors = doctors.filter(d => d.specialization === selectedSpecialization);
    }

    // Apply sorting
    doctors.sort((a, b) => {
      if (sortBy === 'rating') {
        return b.averageRating - a.averageRating;
      } else if (sortBy === 'reviews') {
        return b.reviewsCount - a.reviewsCount;
      } else {
        return a.name.localeCompare(b.name);
      }
    });

    return doctors;
  };

  const clearFilters = () => {
    setMinRating(0);
    setHasReviews(false);
    setSelectedSpecialization('all');
    setSortBy('rating');
  };

  const renderStars = (rating: number) => {
    return (
      <div className="flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={`h-4 w-4 ${
              star <= rating
                ? 'fill-yellow-400 text-yellow-400'
                : 'text-gray-300'
            }`}
          />
        ))}
      </div>
    );
  };

  return (
    <div className="flex min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-50 overflow-x-hidden w-full">
      <div className="flex-1 overflow-x-hidden">
        <div className="p-4 sm:p-6 lg:p-8 max-w-full overflow-x-hidden">
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
                  Ratings & Reviews Management
                </h1>
                <p className="text-slate-600 mt-1 text-sm">
                  Manage doctor ratings and platform reviews
                </p>
              </div>
              
              <Button 
                onClick={() => activeTab === 'doctor' ? fetchDoctorRatings() : fetchPlatformReviews()}
                variant="outline"
                size="sm"
                className="self-start sm:self-auto"
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                Refresh
              </Button>
            </div>
          </motion.div>

          {/* Tabs */}
          <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as 'doctor' | 'platform')} className="space-y-6">
            <TabsList className="grid w-full max-w-md grid-cols-2">
              <TabsTrigger value="doctor" className="flex items-center gap-2">
                <Stethoscope className="h-4 w-4" />
                <span>Doctor Ratings</span>
              </TabsTrigger>
              <TabsTrigger value="platform" className="flex items-center gap-2">
                <Globe className="h-4 w-4" />
                <span>Platform Reviews</span>
              </TabsTrigger>
            </TabsList>

            {/* Doctor Ratings Tab */}
            <TabsContent value="doctor" className="space-y-6">
              {/* Stats Cards */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
              >
                <Card className="border-slate-200 shadow-sm hover:shadow-md transition-all duration-300 rounded-2xl">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div className="space-y-1">
                        <p className="text-sm font-medium text-slate-600">Total Ratings</p>
                        <p className="text-3xl font-bold text-purple-600">
                          {doctorStats.totalRatings}
                        </p>
                      </div>
                      <div className="rounded-full p-3 bg-purple-100">
                        <Star className="h-6 w-6 text-purple-600" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-slate-200 shadow-sm hover:shadow-md transition-all duration-300 rounded-2xl">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div className="space-y-1">
                        <p className="text-sm font-medium text-slate-600">Average Rating</p>
                        <p className="text-3xl font-bold text-yellow-600">
                          {doctorStats.averageRating}
                        </p>
                      </div>
                      <div className="rounded-full p-3 bg-yellow-100">
                        <TrendingUp className="h-6 w-6 text-yellow-600" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-slate-200 shadow-sm hover:shadow-md transition-all duration-300 rounded-2xl">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div className="space-y-1">
                        <p className="text-sm font-medium text-slate-600">5-Star Reviews</p>
                        <p className="text-3xl font-bold text-green-600">
                          {doctorStats.fiveStarCount}
                        </p>
                      </div>
                      <div className="rounded-full p-3 bg-green-100">
                        <Award className="h-6 w-6 text-green-600" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-slate-200 shadow-sm hover:shadow-md transition-all duration-300 rounded-2xl">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div className="space-y-1">
                        <p className="text-sm font-medium text-slate-600">This Week</p>
                        <p className="text-3xl font-bold text-blue-600">
                          {doctorStats.recentRatings}
                        </p>
                      </div>
                      <div className="rounded-full p-3 bg-blue-100">
                        <Calendar className="h-6 w-6 text-blue-600" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>

              {/* Search */}
              <Card className="border-slate-200 shadow-sm rounded-2xl">
                <CardContent className="p-4">
                  <div className="relative w-full">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <Input
                      placeholder="Search by patient, doctor, specialization, or review..."
                      value={doctorSearchTerm}
                      onChange={(e) => setDoctorSearchTerm(e.target.value)}
                      className="pl-10 w-full"
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Doctor Filters */}
              <Card className="border-slate-200 shadow-sm rounded-2xl">
                <CardHeader className="bg-gradient-to-r from-purple-50 to-pink-50 border-b border-slate-200 p-4">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                      <Filter className="h-5 w-5 text-purple-600" />
                      Filter Doctors by Rating & Reviews
                    </CardTitle>
                    <Button 
                      variant="ghost" 
                      size="sm"
                      onClick={clearFilters}
                      className="text-slate-600 hover:text-slate-900"
                    >
                      <FilterX className="h-4 w-4 mr-2" />
                      Clear Filters
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="p-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {/* Minimum Rating Filter */}
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-slate-700">Minimum Rating</label>
                      <Select value={minRating.toString()} onValueChange={(val) => setMinRating(Number(val))}>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="All ratings" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="0">All Ratings</SelectItem>
                          <SelectItem value="1">1+ Stars</SelectItem>
                          <SelectItem value="2">2+ Stars</SelectItem>
                          <SelectItem value="3">3+ Stars</SelectItem>
                          <SelectItem value="4">4+ Stars</SelectItem>
                          <SelectItem value="5">5 Stars Only</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Specialization Filter */}
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-slate-700">Specialization</label>
                      <Select value={selectedSpecialization} onValueChange={setSelectedSpecialization}>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="All specializations" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All Specializations</SelectItem>
                          {getSpecializations().map((spec) => (
                            <SelectItem key={spec} value={spec}>{spec}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Sort By Filter */}
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-slate-700">Sort By</label>
                      <Select value={sortBy} onValueChange={(val) => setSortBy(val as 'rating' | 'reviews' | 'name')}>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Sort by" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="rating">Highest Rating</SelectItem>
                          <SelectItem value="reviews">Most Reviews</SelectItem>
                          <SelectItem value="name">Name (A-Z)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Has Reviews Toggle */}
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-slate-700">Review Filter</label>
                      <Button
                        variant={hasReviews ? "default" : "outline"}
                        className="w-full"
                        onClick={() => setHasReviews(!hasReviews)}
                      >
                        <MessageSquare className="h-4 w-4 mr-2" />
                        {hasReviews ? 'Has Reviews' : 'All Doctors'}
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Filtered Doctors Display */}
              <Card className="border-slate-200 shadow-sm rounded-2xl overflow-hidden">
                <CardHeader className="bg-gradient-to-r from-purple-50 to-pink-50 border-b border-slate-200 p-4">
                  <CardTitle className="text-lg font-semibold text-slate-900">
                    Doctors Overview ({getFilteredDoctors().length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-4">
                  {doctorLoading ? (
                    <div className="flex items-center justify-center py-12">
                      <div className="text-center">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto mb-4"></div>
                        <p className="text-slate-600">Loading doctors...</p>
                      </div>
                    </div>
                  ) : getFilteredDoctors().length === 0 ? (
                    <div className="p-8 text-center">
                      <AlertCircle className="h-12 w-12 text-purple-600 mx-auto mb-4" />
                      <h3 className="text-lg font-semibold mb-2 text-slate-900">No Doctors Found</h3>
                      <p className="text-slate-600">
                        Try adjusting your filters to see more results.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {getFilteredDoctors().map((doctor) => (
                        <motion.div
                          key={doctor.id}
                          initial={{ opacity: 0, scale: 0.95 }}
                          animate={{ opacity: 1, scale: 1 }}
                          className="p-4 border border-slate-200 rounded-xl hover:shadow-lg transition-all duration-300 bg-white"
                        >
                          <div className="flex items-start gap-3 mb-3">
                            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-purple-400 to-purple-600 flex items-center justify-center text-white font-semibold text-lg flex-shrink-0">
                              {doctor.avatar ? (
                                <img src={doctor.avatar} alt={doctor.name} className="w-full h-full rounded-full object-cover" />
                              ) : (
                                doctor.name.charAt(0).toUpperCase()
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <h4 className="font-semibold text-slate-900 truncate">{doctor.name}</h4>
                              <p className="text-sm text-slate-500 truncate">{doctor.email}</p>
                              <Badge variant="outline" className="mt-1 text-xs">
                                {doctor.specialization}
                              </Badge>
                            </div>
                          </div>

                          <div className="space-y-3 pt-3 border-t border-slate-100">
                            {/* Rating */}
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-medium text-slate-700">Average Rating</span>
                              <div className="flex items-center gap-2">
                                {renderStars(Math.round(doctor.averageRating))}
                                <span className="text-sm font-semibold text-slate-900">
                                  {doctor.averageRating.toFixed(1)}
                                </span>
                              </div>
                            </div>

                            {/* Total Ratings */}
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-medium text-slate-700">Total Ratings</span>
                              <Badge className="bg-purple-100 text-purple-700 hover:bg-purple-100">
                                {doctor.totalRatings}
                              </Badge>
                            </div>

                            {/* Reviews Count */}
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-medium text-slate-700">Reviews Written</span>
                              <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-100">
                                {doctor.reviewsCount}
                              </Badge>
                            </div>

                            {/* Recent Reviews */}
                            {doctor.reviewsCount > 0 && (
                              <div className="pt-2 border-t border-slate-100">
                                <p className="text-xs font-medium text-slate-700 mb-2">Recent Review:</p>
                                <p className="text-xs text-slate-600 line-clamp-2 italic">
                                  "{doctor.ratings.find(r => r.review && r.review.trim() !== '')?.review || 'N/A'}"
                                </p>
                              </div>
                            )}
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Ratings Table */}
              <Card className="border-slate-200 shadow-sm rounded-2xl overflow-hidden">
                <CardHeader className="bg-gradient-to-r from-purple-50 to-pink-50 border-b border-slate-200 p-4">
                  <CardTitle className="text-lg font-semibold text-slate-900">
                    Doctor Ratings ({filteredDoctorRatings.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  {doctorLoading ? (
                    <div className="flex items-center justify-center py-20">
                      <div className="text-center">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto mb-4"></div>
                        <p className="text-slate-600">Loading ratings...</p>
                      </div>
                    </div>
                  ) : filteredDoctorRatings.length === 0 ? (
                    <div className="p-12 text-center">
                      <AlertCircle className="h-12 w-12 text-purple-600 mx-auto mb-4" />
                      <h3 className="text-lg font-semibold mb-2 text-slate-900">No Ratings Found</h3>
                      <p className="text-slate-600">
                        {doctorSearchTerm ? 'Try adjusting your search criteria.' : 'No doctor ratings have been submitted yet.'}
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow className="bg-slate-50 border-b">
                              <TableHead className="font-semibold w-[180px]">Patient</TableHead>
                              <TableHead className="font-semibold w-[180px]">Doctor</TableHead>
                              <TableHead className="font-semibold w-[100px]">Rating</TableHead>
                              <TableHead className="font-semibold min-w-[200px]">Review</TableHead>
                              <TableHead className="font-semibold w-[120px]">Date</TableHead>
                              <TableHead className="font-semibold text-right w-[80px]">Actions</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {filteredDoctorRatings.map((rating) => (
                              <TableRow key={rating._id} className="border-b border-slate-100 hover:bg-slate-50/50">
                                <TableCell className="py-4">
                                  <div className="flex items-center gap-3 min-w-[180px]">
                                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center text-white font-semibold text-sm flex-shrink-0">
                                      {rating.patient.avatar ? (
                                        <img src={rating.patient.avatar} alt={rating.patient.name} className="w-full h-full rounded-full object-cover" />
                                      ) : (
                                        rating.patient.name.charAt(0).toUpperCase()
                                      )}
                                    </div>
                                    <div className="min-w-0">
                                      <p className="font-semibold text-slate-900 text-sm truncate">{rating.patient.name}</p>
                                      <p className="text-xs text-slate-500 truncate">{rating.patient.email}</p>
                                    </div>
                                  </div>
                                </TableCell>
                                <TableCell className="py-4">
                                  <div className="flex items-center gap-3 min-w-[180px]">
                                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-400 to-purple-600 flex items-center justify-center text-white font-semibold text-sm flex-shrink-0">
                                      {rating.doctor.user.avatar ? (
                                        <img src={rating.doctor.user.avatar} alt={rating.doctor.user.name} className="w-full h-full rounded-full object-cover" />
                                      ) : (
                                        rating.doctor.user.name.charAt(0).toUpperCase()
                                      )}
                                    </div>
                                    <div className="min-w-0">
                                      <p className="font-semibold text-slate-900 text-sm truncate">{rating.doctor.user.name}</p>
                                      <p className="text-xs text-slate-500 truncate">{rating.doctor.specialization}</p>
                                    </div>
                                  </div>
                                </TableCell>
                                <TableCell className="py-4">
                                  <div className="flex flex-col gap-1">
                                    {renderStars(rating.rating)}
                                    <span className="text-xs font-semibold text-slate-700 whitespace-nowrap">{rating.rating}.0 / 5.0</span>
                                  </div>
                                </TableCell>
                                <TableCell className="py-4">
                                  <p className="text-sm text-slate-600 line-clamp-2">
                                    {rating.review || <em className="text-slate-400">No review provided</em>}
                                  </p>
                                </TableCell>
                                <TableCell className="py-4">
                                  <div className="flex flex-col gap-1">
                                    <span className="text-sm font-medium text-slate-900 whitespace-nowrap">
                                      {format(new Date(rating.createdAt), 'MMM dd, yyyy')}
                                    </span>
                                    <span className="text-xs text-slate-500 whitespace-nowrap">
                                      {format(new Date(rating.createdAt), 'hh:mm a')}
                                    </span>
                                  </div>
                                </TableCell>
                                <TableCell className="text-right py-4">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                      setItemToDelete({ id: rating._id, type: 'doctor' });
                                      setDeleteDialogOpen(true);
                                    }}
                                    className="text-red-600 hover:text-red-700 hover:bg-red-50"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>

                      {/* Pagination */}
                      {doctorTotalPages > 1 && (
                        <div className="flex items-center justify-between p-4 border-t border-slate-200 bg-slate-50">
                          <p className="text-sm text-slate-600">Page {doctorPage} of {doctorTotalPages}</p>
                          <div className="flex gap-2">
                            <Button variant="outline" size="sm" onClick={() => setDoctorPage(p => Math.max(1, p - 1))} disabled={doctorPage === 1} className="rounded-xl">
                              <ChevronLeft className="h-4 w-4" />
                            </Button>
                            <Button variant="outline" size="sm" onClick={() => setDoctorPage(p => Math.min(doctorTotalPages, p + 1))} disabled={doctorPage === doctorTotalPages} className="rounded-xl">
                              <ChevronRight className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Platform Reviews Tab */}
            <TabsContent value="platform" className="space-y-6">
              {/* Stats Cards */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
              >
                <Card className="border-slate-200 shadow-sm hover:shadow-md transition-all duration-300 rounded-2xl">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div className="space-y-1">
                        <p className="text-sm font-medium text-slate-600">Total Reviews</p>
                        <p className="text-3xl font-bold text-blue-600">
                          {platformStats.totalReviews}
                        </p>
                      </div>
                      <div className="rounded-full p-3 bg-blue-100">
                        <MessageSquare className="h-6 w-6 text-blue-600" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-slate-200 shadow-sm hover:shadow-md transition-all duration-300 rounded-2xl">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div className="space-y-1">
                        <p className="text-sm font-medium text-slate-600">Average Rating</p>
                        <p className="text-3xl font-bold text-yellow-600">
                          {platformStats.averageRating}
                        </p>
                      </div>
                      <div className="rounded-full p-3 bg-yellow-100">
                        <Star className="h-6 w-6 text-yellow-600" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-slate-200 shadow-sm hover:shadow-md transition-all duration-300 rounded-2xl">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div className="space-y-1">
                        <p className="text-sm font-medium text-slate-600">Published</p>
                        <p className="text-3xl font-bold text-green-600">
                          {platformStats.publishedCount}
                        </p>
                      </div>
                      <div className="rounded-full p-3 bg-green-100">
                        <Eye className="h-6 w-6 text-green-600" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-slate-200 shadow-sm hover:shadow-md transition-all duration-300 rounded-2xl">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div className="space-y-1">
                        <p className="text-sm font-medium text-slate-600">Pending</p>
                        <p className="text-3xl font-bold text-orange-600">
                          {platformStats.pendingCount}
                        </p>
                      </div>
                      <div className="rounded-full p-3 bg-orange-100">
                        <AlertCircle className="h-6 w-6 text-orange-600" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>

              {/* Search */}
              <Card className="border-slate-200 shadow-sm rounded-2xl">
                <CardContent className="p-4">
                  <div className="relative w-full">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <Input
                      placeholder="Search by name, email, role, or review content..."
                      value={platformSearchTerm}
                      onChange={(e) => setPlatformSearchTerm(e.target.value)}
                      className="pl-10 w-full"
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Reviews Table */}
              <Card className="border-slate-200 shadow-sm rounded-2xl overflow-hidden">
                <CardHeader className="bg-gradient-to-r from-blue-50 to-cyan-50 border-b border-slate-200 p-4">
                  <CardTitle className="text-lg font-semibold text-slate-900">
                    Platform Reviews ({filteredPlatformReviews.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  {platformLoading ? (
                    <div className="flex items-center justify-center py-20">
                      <div className="text-center">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                        <p className="text-slate-600">Loading reviews...</p>
                      </div>
                    </div>
                  ) : filteredPlatformReviews.length === 0 ? (
                    <div className="p-12 text-center">
                      <AlertCircle className="h-12 w-12 text-blue-600 mx-auto mb-4" />
                      <h3 className="text-lg font-semibold mb-2 text-slate-900">No Reviews Found</h3>
                      <p className="text-slate-600">
                        {platformSearchTerm ? 'Try adjusting your search criteria.' : 'No platform reviews have been submitted yet.'}
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow className="bg-slate-50 border-b">
                              <TableHead className="font-semibold w-[170px]">User</TableHead>
                              <TableHead className="font-semibold w-[90px]">Role</TableHead>
                              <TableHead className="font-semibold w-[100px]">Rating</TableHead>
                              <TableHead className="font-semibold min-w-[200px]">Review</TableHead>
                              <TableHead className="font-semibold w-[100px]">Status</TableHead>
                              <TableHead className="font-semibold w-[120px]">Date</TableHead>
                              <TableHead className="font-semibold text-right w-[90px]">Actions</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {filteredPlatformReviews.map((review) => (
                              <TableRow key={review._id} className="border-b border-slate-100 hover:bg-slate-50/50">
                                <TableCell className="py-4">
                                  <div className="flex items-center gap-3 min-w-[160px]">
                                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center text-white font-semibold text-sm flex-shrink-0">
                                      {review.name.charAt(0).toUpperCase()}
                                    </div>
                                    <div className="min-w-0">
                                      <p className="font-semibold text-slate-900 text-sm truncate">{review.name}</p>
                                      {review.email && <p className="text-xs text-slate-500 truncate">{review.email}</p>}
                                    </div>
                                  </div>
                                </TableCell>
                                <TableCell className="py-4">
                                  <Badge variant="outline" className="rounded-lg whitespace-nowrap">
                                    {review.role}
                                  </Badge>
                                </TableCell>
                                <TableCell className="py-4">
                                  <div className="flex flex-col gap-1">
                                    {renderStars(review.rating)}
                                    <span className="text-xs font-semibold text-slate-700 whitespace-nowrap">{review.rating}.0 / 5.0</span>
                                  </div>
                                </TableCell>
                                <TableCell className="py-4">
                                  <p className="text-sm text-slate-600 line-clamp-2">
                                    {review.review}
                                  </p>
                                </TableCell>
                                <TableCell className="py-4">
                                  <Badge className={`whitespace-nowrap ${review.isPublished ? 'bg-green-500' : 'bg-orange-500'}`}>
                                    {review.isPublished ? 'Published' : 'Pending'}
                                  </Badge>
                                </TableCell>
                                <TableCell className="py-4">
                                  <div className="flex flex-col gap-1">
                                    <span className="text-sm font-medium text-slate-900 whitespace-nowrap">
                                      {format(new Date(review.createdAt), 'MMM dd, yyyy')}
                                    </span>
                                    <span className="text-xs text-slate-500 whitespace-nowrap">
                                      {format(new Date(review.createdAt), 'hh:mm a')}
                                    </span>
                                  </div>
                                </TableCell>
                                <TableCell className="text-right py-4">
                                  <div className="flex items-center gap-2 justify-end">
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => handleTogglePublish(review._id)}
                                      className={review.isPublished ? 'text-orange-600 hover:bg-orange-50' : 'text-green-600 hover:bg-green-50'}
                                    >
                                      {review.isPublished ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => {
                                        setItemToDelete({ id: review._id, type: 'platform' });
                                        setDeleteDialogOpen(true);
                                      }}
                                      className="text-red-600 hover:text-red-700 hover:bg-red-50"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </Button>
                                  </div>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>

                      {/* Pagination */}
                      {platformTotalPages > 1 && (
                        <div className="flex items-center justify-between p-4 border-t border-slate-200 bg-slate-50">
                          <p className="text-sm text-slate-600">Page {platformPage} of {platformTotalPages}</p>
                          <div className="flex gap-2">
                            <Button variant="outline" size="sm" onClick={() => setPlatformPage(p => Math.max(1, p - 1))} disabled={platformPage === 1} className="rounded-xl">
                              <ChevronLeft className="h-4 w-4" />
                            </Button>
                            <Button variant="outline" size="sm" onClick={() => setPlatformPage(p => Math.min(platformTotalPages, p + 1))} disabled={platformPage === platformTotalPages} className="rounded-xl">
                              <ChevronRight className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {itemToDelete?.type === 'doctor' ? 'Rating' : 'Review'}</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this {itemToDelete?.type === 'doctor' ? 'rating' : 'review'}? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteItem} className="bg-red-600 hover:bg-red-700 rounded-xl">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default AdminRatings;
