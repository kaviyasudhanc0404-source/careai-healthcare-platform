import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Star, Plus, X, User, ChevronLeft, ChevronRight, Quote } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api';
import { usePublicSettings } from '@/hooks/usePublicSettings';

interface Review {
  _id: string;
  name: string;
  role: string;
  review: string;
  rating: number;
}

const ReviewSystem: React.FC = () => {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const reviewsEnabled = usePublicSettings()?.enablePlatformReviews ?? true;
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    role: 'Visitor',
    review: '',
    rating: 5
  });

  useEffect(() => {
    fetchPublishedReviews();
  }, []);

  useEffect(() => {
    const checkScroll = () => {
      if (scrollContainerRef.current) {
        const { scrollLeft, scrollWidth, clientWidth } = scrollContainerRef.current;
        setCanScrollLeft(scrollLeft > 0);
        setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 10);
      }
    };

    const container = scrollContainerRef.current;
    if (container) {
      checkScroll();
      container.addEventListener('scroll', checkScroll);
      return () => container.removeEventListener('scroll', checkScroll);
    }
  }, [reviews]);

  const scroll = (direction: 'left' | 'right') => {
    if (scrollContainerRef.current) {
      const scrollAmount = 400;
      const newScrollLeft = direction === 'left' 
        ? scrollContainerRef.current.scrollLeft - scrollAmount
        : scrollContainerRef.current.scrollLeft + scrollAmount;
      
      scrollContainerRef.current.scrollTo({
        left: newScrollLeft,
        behavior: 'smooth'
      });
    }
  };

  const fetchPublishedReviews = async () => {
    try {
      setLoading(true);
      const response = await apiFetch<{ reviews: Review[] }>('/api/platform-reviews/published?limit=10');
      setReviews(response.reviews);
    } catch (error) {
      console.error('Error fetching reviews:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddReview = async () => {
    if (!formData.name.trim() || !formData.review.trim()) {
      toast.error("Missing Information", { description: "Please fill in all required fields." });
      return;
    }

    try {
      await apiFetch('/api/platform-reviews', {
        method: 'POST',
        body: JSON.stringify(formData)
      });

      setFormData({ name: '', email: '', role: 'Visitor', review: '', rating: 5 });
      setShowAddForm(false);
      
      toast.success("Review Submitted!", { description: "Thank you for your feedback! Your review will be published after admin approval." });
    } catch (error: any) {
      toast.error("Error", { description: error.message || "Failed to submit review" });
    }
  };

  const renderStars = (rating: number) => {
    return Array.from({ length: 5 }, (_, i) => (
      <Star key={i} className={`h-4 w-4 ${i < rating ? 'text-yellow-400 fill-current' : 'text-gray-300'}`} />
    ));
  };

  return (
    <section className="py-12 sm:py-16 lg:py-20 bg-gradient-to-br from-background via-background to-primary/5 relative overflow-hidden">
      {/* Decorative Background Elements */}
      <div className="absolute top-0 right-0 w-64 h-64 sm:w-96 sm:h-96 bg-gradient-hero opacity-5 blur-3xl rounded-full -translate-y-32 sm:-translate-y-48 translate-x-32 sm:translate-x-48"></div>
      <div className="absolute bottom-0 left-0 w-64 h-64 sm:w-96 sm:h-96 bg-gradient-secondary opacity-5 blur-3xl rounded-full translate-y-32 sm:translate-y-48 -translate-x-32 sm:-translate-x-48"></div>
      
      <div className="relative px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-8 sm:mb-12 lg:mb-16"
        >
          <div className="mb-4 sm:mb-6">
            <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold bg-gradient-to-r from-primary via-secondary to-accent bg-clip-text text-transparent mb-2 sm:mb-3 px-4">
              Trusted by Thousands
            </h2>
            <p className="text-sm sm:text-base lg:text-lg text-muted-foreground px-4">
              See what our users say about CareAI
            </p>
          </div>
          
          {reviewsEnabled && (
          <div className="flex justify-center mt-4 sm:mt-6">
            <Button
              variant="medical"
              size="lg"
              onClick={() => setShowAddForm(true)}
              className="flex items-center gap-2 shadow-lg hover:shadow-xl transition-all group text-sm sm:text-base px-6 sm:px-8 py-5 sm:py-6"
            >
              <Plus className="h-4 w-4 sm:h-5 sm:w-5 group-hover:rotate-90 transition-transform" />
              Share Your Experience
            </Button>
          </div>
          )}
        </motion.div>

        {/* Add Review Form */}
        <AnimatePresence>
          {showAddForm && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 overflow-y-auto"
              onClick={() => setShowAddForm(false)}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 20 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md my-8"
              >
                <Card className="medical-card border-2 shadow-2xl">
                  <CardContent className="p-4 sm:p-6 md:p-8">
                    <div className="flex items-center justify-between mb-4 sm:mb-6">
                      <div className="flex items-center gap-2 sm:gap-3">
                        <div className="bg-gradient-hero p-1.5 sm:p-2 rounded-lg sm:rounded-xl">
                          <Star className="h-4 w-4 sm:h-5 sm:w-5 text-white" />
                        </div>
                        <h3 className="text-lg sm:text-xl font-bold">Add Your Review</h3>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowAddForm(false)}
                        className="hover:bg-destructive/10 hover:text-destructive h-8 w-8 sm:h-9 sm:w-9 p-0"
                      >
                        <X className="h-4 w-4 sm:h-5 sm:w-5" />
                      </Button>
                    </div>
                    
                    <div className="space-y-3 sm:space-y-4">
                      <div className="space-y-1.5 sm:space-y-2">
                        <Label htmlFor="name" className="text-xs sm:text-sm font-medium">Your Name *</Label>
                        <Input
                          id="name"
                          value={formData.name}
                          onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                          placeholder="Enter your name"
                          className="border-2 focus:border-primary h-9 sm:h-10 text-sm sm:text-base"
                        />
                      </div>
                      
                      <div className="space-y-1.5 sm:space-y-2">
                        <Label htmlFor="email" className="text-xs sm:text-sm font-medium">Email (Optional)</Label>
                        <Input
                          id="email"
                          type="email"
                          value={formData.email}
                          onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                          placeholder="your@email.com"
                          className="border-2 focus:border-primary h-9 sm:h-10 text-sm sm:text-base"
                        />
                      </div>
                      
                      <div className="space-y-1.5 sm:space-y-2">
                        <Label htmlFor="role" className="text-xs sm:text-sm font-medium">Role</Label>
                        <Select value={formData.role} onValueChange={(value) => setFormData(prev => ({ ...prev, role: value }))}>
                          <SelectTrigger className="border-2 h-9 sm:h-10 text-sm sm:text-base">
                            <SelectValue placeholder="Select your role" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Visitor">Visitor</SelectItem>
                            <SelectItem value="Patient">Patient</SelectItem>
                            <SelectItem value="Doctor">Doctor</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      
                      <div className="space-y-1.5 sm:space-y-2">
                        <Label htmlFor="rating" className="text-xs sm:text-sm font-medium">Rating</Label>
                        <div className="flex gap-1 sm:gap-1.5">
                          {Array.from({ length: 5 }, (_, i) => (
                            <Star
                              key={i}
                              className={`h-6 w-6 sm:h-7 sm:w-7 cursor-pointer transition-all ${
                                i < formData.rating 
                                  ? 'text-yellow-400 fill-current scale-110' 
                                  : 'text-gray-300 hover:text-yellow-200 hover:scale-105'
                              }`}
                              onClick={() => setFormData(prev => ({ ...prev, rating: i + 1 }))}
                            />
                          ))}
                        </div>
                      </div>
                      
                      <div className="space-y-1.5 sm:space-y-2">
                        <Label htmlFor="review" className="text-xs sm:text-sm font-medium">Your Review *</Label>
                        <Textarea
                          id="review"
                          value={formData.review}
                          onChange={(e) => setFormData(prev => ({ ...prev, review: e.target.value }))}
                          placeholder="Share your experience with CareAI..."
                          rows={4}
                          className="border-2 focus:border-primary resize-none text-sm sm:text-base"
                        />
                      </div>
                      
                      <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 pt-2">
                        <Button
                          variant="medical"
                          onClick={handleAddReview}
                          className="flex-1 shadow-lg h-10 sm:h-11 text-sm sm:text-base"
                        >
                          Submit Review
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => setShowAddForm(false)}
                          className="border-2 h-10 sm:h-11 text-sm sm:text-base"
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {loading ? (
          <div className="flex items-center justify-center py-12 sm:py-16">
            <div className="relative">
              <div className="animate-spin rounded-full h-12 w-12 sm:h-16 sm:w-16 border-4 border-primary/20"></div>
              <div className="animate-spin rounded-full h-12 w-12 sm:h-16 sm:w-16 border-4 border-primary border-t-transparent absolute top-0 left-0"></div>
            </div>
          </div>
        ) : reviews.length > 0 ? (
          <div className="relative">
            {/* Scroll Navigation Buttons - Desktop Only */}
            {canScrollLeft && (
              <motion.button
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                onClick={() => scroll('left')}
                className="hidden lg:flex absolute left-0 top-1/2 -translate-y-1/2 -translate-x-4 xl:-translate-x-6 z-10 bg-gradient-hero text-white p-2.5 sm:p-3 rounded-full shadow-2xl hover:scale-110 transition-all items-center justify-center"
                aria-label="Scroll left"
              >
                <ChevronLeft className="h-5 w-5 sm:h-6 sm:w-6" />
              </motion.button>
            )}
            
            {canScrollRight && (
              <motion.button
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                onClick={() => scroll('right')}
                className="hidden lg:flex absolute right-0 top-1/2 -translate-y-1/2 translate-x-4 xl:translate-x-6 z-10 bg-gradient-hero text-white p-2.5 sm:p-3 rounded-full shadow-2xl hover:scale-110 transition-all items-center justify-center"
                aria-label="Scroll right"
              >
                <ChevronRight className="h-5 w-5 sm:h-6 sm:w-6" />
              </motion.button>
            )}

            {/* Reviews Container */}
            <div 
              ref={scrollContainerRef}
              className="flex overflow-x-auto gap-4 sm:gap-6 pb-4 sm:pb-6 px-1 sm:px-2 scroll-smooth"
              style={{ 
                scrollbarWidth: 'thin',
                scrollbarColor: 'hsl(var(--primary)) transparent'
              }}
            >
              {reviews.map((review, index) => (
                <motion.div
                  key={review._id}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: index * 0.1 }}
                  className="flex-shrink-0 w-[280px] sm:w-[320px] md:w-[360px] lg:w-96"
                >
                  <Card className="medical-card h-full border-2 hover:border-primary/30 hover:shadow-2xl transition-all duration-300 group relative overflow-hidden">
                    {/* Decorative Quote Icon */}
                    <div className="absolute top-3 right-3 sm:top-4 sm:right-4 opacity-5 group-hover:opacity-10 transition-opacity">
                      <Quote className="h-12 w-12 sm:h-16 sm:w-16 text-primary" />
                    </div>
                    
                    <CardContent className="p-4 sm:p-6 lg:p-8 relative">
                      {/* Stars Rating */}
                      <div className="flex items-center gap-1 mb-3 sm:mb-4 flex-wrap">
                        {renderStars(review.rating)}
                        <span className="ml-1 sm:ml-2 text-xs sm:text-sm font-semibold text-muted-foreground">
                          {review.rating}.0
                        </span>
                      </div>
                      
                      {/* Review Text */}
                      <div className="relative mb-4 sm:mb-6">
                        <Quote className="h-5 w-5 sm:h-6 sm:w-6 text-primary/30 absolute -left-1 sm:-left-2 -top-1 sm:-top-2" />
                        <p className="text-xs sm:text-sm lg:text-base text-muted-foreground leading-relaxed italic pl-4 sm:pl-6 min-h-[60px] sm:min-h-[80px] line-clamp-4">
                          {review.review}
                        </p>
                      </div>
                      
                      {/* User Info */}
                      <div className="flex items-center gap-2 sm:gap-3 pt-3 sm:pt-4 border-t">
                        <div className="bg-gradient-hero p-1.5 sm:p-2.5 rounded-full flex-shrink-0 shadow-lg">
                          <User className="h-4 w-4 sm:h-5 sm:w-5 text-white" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-sm sm:text-base text-foreground truncate">{review.name}</p>
                          <p className="text-xs sm:text-sm text-muted-foreground">{review.role}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
              
              {/* Add Review Card at End */}
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: reviews.length * 0.1 }}
                className="flex-shrink-0 w-[280px] sm:w-[320px] md:w-[360px] lg:w-96"
              >
                <Card 
                  className="h-full border-2 border-dashed border-primary/30 hover:border-primary hover:bg-primary/5 transition-all duration-300 cursor-pointer group"
                  onClick={() => setShowAddForm(true)}
                >
                  <CardContent className="p-4 sm:p-6 lg:p-8 h-full flex flex-col items-center justify-center text-center min-h-[240px] sm:min-h-[280px]">
                    <div className="bg-gradient-hero p-3 sm:p-4 rounded-xl sm:rounded-2xl mb-3 sm:mb-4 group-hover:scale-110 transition-transform shadow-lg">
                      <Plus className="h-6 w-6 sm:h-8 sm:w-8 text-white" />
                    </div>
                    <h3 className="font-bold text-base sm:text-lg mb-2">Share Your Experience</h3>
                    <p className="text-xs sm:text-sm text-muted-foreground px-2">
                      Help others by sharing your thoughts about CareAI
                    </p>
                  </CardContent>
                </Card>
              </motion.div>
            </div>

            {/* Scroll Indicator for Mobile/Tablet */}
            <div className="flex justify-center gap-2 sm:gap-3 mt-4 sm:mt-6 lg:hidden">
              <Button
                variant="outline"
                size="sm"
                onClick={() => scroll('left')}
                disabled={!canScrollLeft}
                className="border-2 h-9 sm:h-10 px-3 sm:px-4"
                aria-label="Scroll left"
              >
                <ChevronLeft className="h-4 w-4" />
                <span className="hidden sm:inline ml-1">Previous</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => scroll('right')}
                disabled={!canScrollRight}
                className="border-2 h-9 sm:h-10 px-3 sm:px-4"
                aria-label="Scroll right"
              >
                <span className="hidden sm:inline mr-1">Next</span>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-center py-12 sm:py-16 px-4"
          >
            <div className="bg-gradient-to-br from-muted to-muted/50 p-4 sm:p-6 rounded-full w-fit mx-auto mb-3 sm:mb-4">
              <User className="h-10 w-10 sm:h-12 sm:w-12 text-muted-foreground" />
            </div>
            <p className="text-base sm:text-lg font-semibold text-muted-foreground mb-2">No reviews yet</p>
            <p className="text-xs sm:text-sm text-muted-foreground mb-4 sm:mb-6">Be the first to share your experience!</p>
            <Button
              variant="medical"
              onClick={() => setShowAddForm(true)}
              className="shadow-lg text-sm sm:text-base h-10 sm:h-11"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add First Review
            </Button>
          </motion.div>
        )}
      </div>
    </section>
  );
};

export default ReviewSystem;