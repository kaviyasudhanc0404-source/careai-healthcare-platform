import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import PatientSidebar from '@/components/patient/PatientSidebar';
import NotificationDropdown from '@/components/NotificationDropdown';
import { toast } from 'sonner';
import { useSkinPrediction, getUrgencyColor, getUrgencyIcon, shouldConsultDoctor } from '@/hooks/useSkinPrediction';
import LowConfidenceNote from '@/components/LowConfidenceNote';
import {
  Camera,
  Upload,
  Brain,
  AlertTriangle,
  CheckCircle,
  Stethoscope,
  Eye,
  FileText,
  ArrowLeft,
  X,
  ImageIcon,
  RefreshCw,
  Calendar,
  Clock,
  Activity,
  TrendingUp,
  Shield,
  Zap,
  Sparkles,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const SkinPrediction: React.FC = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { preview, result, error, isAnalyzing, progress, selectImage, analyze, reset } = useSkinPrediction();
  const [isDragging, setIsDragging] = useState(false);

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const file = e.dataTransfer.files?.[0];
    if (file && selectImage(file)) toast.success('Image uploaded successfully');
  };

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && selectImage(file)) toast.success('Image uploaded successfully');
  };

  const resetAnalysis = () => {
    reset();
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5">
      <PatientSidebar />
      
      <div className="flex-1 lg:ml-64">
        <div className="sticky top-0 z-10 bg-background/80 backdrop-blur-lg border-b border-border/50">
          <div className="p-4 sm:p-6 flex items-center justify-between">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate(-1)}
              className="hover:bg-primary/10 transition-all"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back
            </Button>
            <NotificationDropdown />
          </div>
        </div>

        <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
          {/* Hero Header */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center mb-8 sm:mb-12"
          >
            <div className="inline-flex items-center gap-2 bg-gradient-hero text-white px-4 py-2 rounded-full mb-4 shadow-lg">
              <Sparkles className="h-4 w-4" />
              <span className="text-sm font-medium">AI-Powered Analysis</span>
            </div>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold mb-3 bg-gradient-to-r from-primary via-secondary to-accent bg-clip-text text-transparent">
              Skin Disease Prediction
            </h1>
            <p className="text-muted-foreground text-base sm:text-lg max-w-2xl mx-auto">
              Upload a skin image for instant AI-powered analysis and personalized insights
            </p>
          </motion.div>

          <div className="grid lg:grid-cols-12 gap-6 lg:gap-8">
            {/* Main Content */}
            <div className="lg:col-span-8 space-y-6">
              {/* Upload Section */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
              >
                <Card className="medical-card border-2 hover:border-primary/30 transition-all duration-300 overflow-hidden">
                  <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-hero opacity-5 blur-3xl rounded-full -translate-y-32 translate-x-32"></div>
                  
                  <CardHeader className="relative">
                    <CardTitle className="flex items-center gap-3 text-xl sm:text-2xl">
                      <div className="bg-gradient-hero p-2 rounded-xl shadow-lg">
                        <Camera className="h-5 w-5 sm:h-6 sm:w-6 text-white" />
                      </div>
                      Upload Skin Image
                    </CardTitle>
                  </CardHeader>
                  
                  <CardContent className="space-y-6 relative">
                    <AnimatePresence mode="wait">
                      {!preview ? (
                        <motion.div
                          key="upload"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          onDragEnter={handleDragEnter}
                          onDragLeave={handleDragLeave}
                          onDragOver={handleDragOver}
                          onDrop={handleDrop}
                          className={`relative border-2 border-dashed rounded-2xl p-8 sm:p-12 text-center transition-all duration-300 ${
                            isDragging 
                              ? 'border-primary bg-primary/5 scale-[1.02]' 
                              : 'border-border hover:border-primary/50 bg-gradient-to-br from-background to-muted/20'
                          }`}
                        >
                          <Label htmlFor="image-upload" className="cursor-pointer block">
                            <div className="space-y-6">
                              <motion.div 
                                className="bg-gradient-hero p-6 rounded-full w-fit mx-auto shadow-xl"
                                whileHover={{ scale: 1.1, rotate: 5 }}
                                transition={{ type: "spring", stiffness: 300 }}
                              >
                                <Upload className="h-10 w-10 sm:h-12 sm:w-12 text-white" />
                              </motion.div>
                              <div>
                                <p className="text-lg sm:text-xl font-semibold mb-2 text-foreground">
                                  {isDragging ? 'Drop your image here' : 'Upload Skin Image'}
                                </p>
                                <p className="text-muted-foreground mb-1">
                                  Drag and drop or click to select your image
                                </p>
                                <div className="flex flex-wrap items-center justify-center gap-2 mt-3">
                                  <Badge variant="secondary" className="text-xs">JPEG</Badge>
                                  <Badge variant="secondary" className="text-xs">PNG</Badge>
                                  <Badge variant="secondary" className="text-xs">Max 10MB</Badge>
                                </div>
                              </div>
                            </div>
                          </Label>
                          <Input
                            ref={fileInputRef}
                            id="image-upload"
                            type="file"
                            accept="image/jpeg,image/png,image/jpg"
                            onChange={handleImageUpload}
                            className="hidden"
                          />
                        </motion.div>
                      ) : (
                        <motion.div
                          key="preview"
                          initial={{ opacity: 0, scale: 0.95 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.95 }}
                          className="space-y-4"
                        >
                          <div className="relative group">
                            <div className="absolute inset-0 bg-gradient-hero opacity-10 rounded-2xl blur-xl group-hover:opacity-20 transition-opacity"></div>
                            <img
                              src={preview}
                              alt="Uploaded skin image"
                              className="relative w-full h-64 sm:h-80 object-cover rounded-2xl border-2 border-border shadow-lg"
                            />
                            {!isAnalyzing && (
                              <div className="absolute top-3 right-3 flex gap-2">
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  className="shadow-lg backdrop-blur-sm bg-background/90 hover:bg-background"
                                  onClick={() => fileInputRef.current?.click()}
                                >
                                  <RefreshCw className="h-4 w-4 mr-2" />
                                  Change
                                </Button>
                                <Button
                                  variant="destructive"
                                  size="sm"
                                  className="shadow-lg"
                                  onClick={resetAnalysis}
                                >
                                  <X className="h-4 w-4 mr-2" />
                                  Remove
                                </Button>
                              </div>
                            )}
                          </div>
                          
                          <LowConfidenceNote note={error} />

                          {!isAnalyzing && !result && (
                            <motion.div
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ delay: 0.2 }}
                            >
                              <Button
                                variant="medical"
                                size="lg"
                                onClick={analyze}
                                className="w-full text-base sm:text-lg py-6 shadow-xl hover:shadow-2xl transition-all group"
                              >
                                <Brain className="h-5 w-5 sm:h-6 sm:w-6 mr-3 group-hover:scale-110 transition-transform" />
                                Analyze Image with AI
                                <Zap className="h-5 w-5 ml-2 group-hover:rotate-12 transition-transform" />
                              </Button>
                            </motion.div>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* Analysis Progress */}
                    <AnimatePresence>
                      {isAnalyzing && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="space-y-6 py-6 px-4 bg-gradient-to-br from-primary/5 to-secondary/5 rounded-2xl border border-primary/20"
                        >
                          <div className="text-center">
                            <motion.div 
                              className="bg-gradient-hero p-4 rounded-2xl w-fit mx-auto mb-4 shadow-lg"
                              animate={{ 
                                scale: [1, 1.1, 1],
                                rotate: [0, 5, -5, 0]
                              }}
                              transition={{ 
                                duration: 2,
                                repeat: Infinity,
                                ease: "easeInOut"
                              }}
                            >
                              <Brain className="h-8 w-8 text-white" />
                            </motion.div>
                            <h3 className="text-lg sm:text-xl font-semibold mb-2">AI Analysis in Progress</h3>
                            <p className="text-sm text-muted-foreground">
                              Analyzing skin characteristics, patterns, and anomalies...
                            </p>
                          </div>
                          <div className="space-y-3">
                            <div className="flex justify-between text-sm font-medium">
                              <span className="flex items-center gap-2">
                                <Activity className="h-4 w-4 text-primary animate-pulse" />
                                Progress
                              </span>
                              <span className="text-primary">{progress}%</span>
                            </div>
                            <Progress value={progress} className="h-3" />
                            <div className="grid grid-cols-3 gap-2 text-xs text-muted-foreground pt-2">
                              <div className="flex items-center gap-1">
                                <div className={`w-2 h-2 rounded-full ${progress >= 30 ? 'bg-primary animate-pulse' : 'bg-border'}`}></div>
                                <span>Processing</span>
                              </div>
                              <div className="flex items-center gap-1">
                                <div className={`w-2 h-2 rounded-full ${progress >= 60 ? 'bg-primary animate-pulse' : 'bg-border'}`}></div>
                                <span>Analyzing</span>
                              </div>
                              <div className="flex items-center gap-1">
                                <div className={`w-2 h-2 rounded-full ${progress >= 90 ? 'bg-primary animate-pulse' : 'bg-border'}`}></div>
                                <span>Finalizing</span>
                              </div>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </CardContent>
                </Card>
              </motion.div>

              {/* Results Section */}
              <AnimatePresence>
                {result && (
                  <motion.div
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -30 }}
                    transition={{ delay: 0.2 }}
                  >
                    <Card className="medical-card border-2 border-primary/20 shadow-xl overflow-hidden">
                      <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-hero opacity-5 blur-3xl rounded-full -translate-y-48 translate-x-48"></div>
                      
                      <CardHeader className="relative bg-gradient-to-br from-primary/5 to-secondary/5">
                        <CardTitle className="flex items-center gap-3 text-xl sm:text-2xl">
                          <div className="bg-gradient-hero p-2 rounded-xl shadow-lg">
                            <Brain className="h-5 w-5 sm:h-6 sm:w-6 text-white" />
                          </div>
                          AI Analysis Results
                          <Badge variant="default" className="ml-auto bg-gradient-hero">
                            <Sparkles className="h-3 w-3 mr-1" />
                            Completed
                          </Badge>
                        </CardTitle>
                      </CardHeader>
                      
                      <CardContent className="space-y-6 relative p-4 sm:p-6">
                        {/* Main Prediction */}
                        <div className="space-y-4">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-6 bg-gradient-to-br from-primary/5 to-secondary/5 rounded-2xl border border-primary/20">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-2">
                                <h3 className="text-xl sm:text-2xl font-bold text-foreground">
                                  {result.condition}
                                </h3>
                                {React.createElement(getUrgencyIcon(result.severity), { 
                                  className: `h-6 w-6 ${getUrgencyColor(result.severity)}` 
                                })}
                              </div>
                              {!result.low_confidence && (
                                <Badge 
                                  variant="secondary"
                                  className={`text-xs font-medium ${
                                    result.severity === 'high' ? 'bg-destructive/20 text-destructive' :
                                    result.severity === 'medium' ? 'bg-warning/20 text-warning' :
                                    'bg-success/20 text-success'
                                  }`}
                                >
                                  {result.severity} Severity
                                </Badge>
                              )}
                            </div>
                          </div>
                          
                          <div className="p-4 bg-muted/50 rounded-xl">
                            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                              {result.description}
                            </p>
                          </div>
                          <LowConfidenceNote note={result.note} />
                        </div>

                        <Separator />

                        {/* Alternative Diagnoses */}
                        {result.alternative_diagnoses && result.alternative_diagnoses.length > 0 && (
                          <>
                            <div className="space-y-4">
                              <h4 className="font-semibold text-base sm:text-lg flex items-center gap-2">
                                <Eye className="h-5 w-5 text-primary" />
                                {result.low_confidence ? 'Possible Matches' : 'Alternative Possibilities'}
                              </h4>
                              <div className="space-y-2">
                                {result.alternative_diagnoses.map((alt, idx) => (
                                  <motion.div 
                                    key={idx}
                                    initial={{ opacity: 0, x: -20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: idx * 0.1 }}
                                    className="flex items-center justify-between p-3 sm:p-4 bg-gradient-to-r from-muted/50 to-muted/30 rounded-xl border border-border hover:border-primary/30 transition-all"
                                  >
                                    <div className="flex items-center gap-3">
                                      <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-xs font-bold text-primary">
                                        #{idx + (result.low_confidence ? 1 : 2)}
                                      </div>
                                      <span className="text-sm sm:text-base font-medium">{alt.condition}</span>
                                    </div>
                                  </motion.div>
                                ))}
                              </div>
                            </div>
                            
                            <Separator />
                          </>
                        )}

                        {/* Recommendations */}
                        <div className="space-y-4">
                          <h4 className="font-semibold text-base sm:text-lg flex items-center gap-2">
                            <FileText className="h-5 w-5 text-primary" />
                            Recommendations & Care Instructions
                          </h4>
                          <div className="grid gap-3">
                            {result.recommendations.map((rec, idx) => (
                              <motion.div 
                                key={idx}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: idx * 0.1 }}
                                className="flex items-start gap-3 p-4 bg-gradient-to-r from-primary/5 to-transparent rounded-xl border border-primary/10 hover:border-primary/30 transition-all group"
                              >
                                <div className="w-6 h-6 rounded-full bg-gradient-hero flex items-center justify-center flex-shrink-0 mt-0.5 group-hover:scale-110 transition-transform">
                                  <CheckCircle className="h-4 w-4 text-white" />
                                </div>
                                <p className="text-sm sm:text-base flex-1 leading-relaxed">{rec}</p>
                              </motion.div>
                            ))}
                          </div>
                        </div>

                        <Separator />

                        {/* Disclaimer */}
                        <div className="bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20 border-2 border-amber-200 dark:border-amber-800 rounded-2xl p-4 sm:p-6 shadow-lg">
                          <div className="flex items-start gap-3">
                            <div className="bg-amber-500 p-2 rounded-xl flex-shrink-0">
                              <AlertTriangle className="h-5 w-5 text-white" />
                            </div>
                            <div className="flex-1">
                              <h4 className="font-semibold text-amber-900 dark:text-amber-100 mb-2 text-sm sm:text-base">
                                Important Medical Disclaimer
                              </h4>
                              <p className="text-xs sm:text-sm text-amber-800 dark:text-amber-200 leading-relaxed">
                                {result.disclaimer}
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* Action Buttons */}
                        {shouldConsultDoctor(result.severity) && (
                          <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.5 }}
                            className="bg-gradient-to-br from-primary/10 via-secondary/10 to-accent/10 border-2 border-primary/30 rounded-2xl p-4 sm:p-6 shadow-lg"
                          >
                            <div className="flex flex-col sm:flex-row items-start gap-4">
                              <div className="bg-gradient-hero p-3 rounded-2xl flex-shrink-0 shadow-lg">
                                <Stethoscope className="h-6 w-6 text-white" />
                              </div>
                              <div className="flex-1">
                                <div className="flex items-center gap-2 mb-2">
                                  <h4 className="font-bold text-primary text-base sm:text-lg">
                                    Professional Consultation Recommended
                                  </h4>
                                  <Badge variant="destructive" className="text-xs">
                                    {result.severity} Priority
                                  </Badge>
                                </div>
                                <p className="text-sm text-muted-foreground mb-4">
                                  Based on the analysis, we recommend consulting with a qualified dermatologist for proper diagnosis and treatment plan.
                                </p>
                                <div className="flex flex-wrap gap-2">
                                  <Button
                                    variant="medical"
                                    className="shadow-lg hover:shadow-xl transition-all"
                                    onClick={() => navigate('/patient/doctors?specialization=dermatology')}
                                  >
                                    <Stethoscope className="h-4 w-4 mr-2" />
                                    Find Dermatologist
                                  </Button>
                                  <Button
                                    variant="outline"
                                    className="border-primary/30 hover:bg-primary/5"
                                    onClick={() => navigate('/patient/appointments')}
                                  >
                                    <Calendar className="h-4 w-4 mr-2" />
                                    Book Appointment
                                  </Button>
                                </div>
                              </div>
                            </div>
                          </motion.div>
                        )}

                        {/* New Analysis Button */}
                        <div className="pt-4">
                          <Button
                            variant="outline"
                            className="w-full border-2 border-dashed border-primary/30 hover:bg-primary/5 hover:border-primary transition-all"
                            onClick={resetAnalysis}
                          >
                            <RefreshCw className="h-4 w-4 mr-2" />
                            Start New Analysis
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Sidebar */}
            <div className="lg:col-span-4 space-y-6">
              {/* Photo Guidelines */}
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.2 }}
              >
                <Card className="medical-card border-2 hover:border-primary/20 transition-all">
                  <CardHeader className="bg-gradient-to-br from-primary/5 to-transparent">
                    <CardTitle className="text-base sm:text-lg flex items-center gap-2">
                      <div className="bg-gradient-hero p-1.5 rounded-lg">
                        <ImageIcon className="h-4 w-4 text-white" />
                      </div>
                      Photo Guidelines
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm p-4">
                    {[
                      { icon: Eye, text: 'Ensure good lighting and clear focus' },
                      { icon: Camera, text: 'Take photo from appropriate distance' },
                      { icon: CheckCircle, text: 'Include surrounding healthy skin' },
                      { icon: Shield, text: 'Avoid filters or modifications' },
                    ].map((item, idx) => (
                      <motion.div 
                        key={idx}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.3 + idx * 0.1 }}
                        className="flex items-start gap-3 p-3 rounded-xl hover:bg-primary/5 transition-all group"
                      >
                        <item.icon className="h-4 w-4 text-primary mt-0.5 flex-shrink-0 group-hover:scale-110 transition-transform" />
                        <p className="leading-relaxed">{item.text}</p>
                      </motion.div>
                    ))}
                  </CardContent>
                </Card>
              </motion.div>

              {/* Quick Stats */}
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3 }}
              >
                <Card className="medical-card bg-gradient-to-br from-primary/5 via-secondary/5 to-accent/5 border-2">
                  <CardHeader>
                    <CardTitle className="text-base sm:text-lg flex items-center gap-2">
                      <TrendingUp className="h-5 w-5 text-primary" />
                      AI Capabilities
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {[
                      { label: 'Supported Conditions', value: '23', icon: Brain },
                      { label: 'Correct in Top 3', value: '79%', icon: Zap },
                      { label: 'Analysis Speed', value: '<5s', icon: Clock },
                    ].map((stat, idx) => (
                      <motion.div 
                        key={idx}
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.4 + idx * 0.1 }}
                        className="flex items-center justify-between p-3 bg-background/50 rounded-xl border border-border"
                      >
                        <div className="flex items-center gap-2">
                          <stat.icon className="h-4 w-4 text-primary" />
                          <span className="text-sm text-muted-foreground">{stat.label}</span>
                        </div>
                        <span className="text-lg font-bold bg-gradient-hero bg-clip-text text-transparent">
                          {stat.value}
                        </span>
                      </motion.div>
                    ))}
                  </CardContent>
                </Card>
              </motion.div>

              {/* Analysis History */}
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.4 }}
              >
                <Card className="medical-card border-2 hover:border-primary/20 transition-all">
                  <CardHeader className="bg-gradient-to-br from-secondary/5 to-transparent">
                    <CardTitle className="text-base sm:text-lg flex items-center gap-2">
                      <div className="bg-gradient-hero p-1.5 rounded-lg">
                        <FileText className="h-4 w-4 text-white" />
                      </div>
                      Analysis History
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-center py-8">
                      <div className="bg-gradient-to-br from-muted to-muted/50 p-4 rounded-full w-fit mx-auto mb-3">
                        <FileText className="h-8 w-8 text-muted-foreground" />
                      </div>
                      <p className="text-sm text-muted-foreground mb-4">No previous analyses</p>
                      <Button
                        variant="medical-outline"
                        size="sm"
                        onClick={() => navigate('/patient/health-log')}
                        className="shadow-sm hover:shadow-md transition-all"
                      >
                        <Activity className="h-4 w-4 mr-2" />
                        View Health Log
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>

              {/* Important Disclaimer */}
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.5 }}
              >
                <Card className="medical-card bg-gradient-to-br from-amber-50/50 to-orange-50/50 dark:from-amber-900/10 dark:to-orange-900/10 border-2 border-amber-200/50 dark:border-amber-800/50">
                  <CardContent className="p-4">
                    <div className="flex items-start gap-3">
                      <div className="bg-amber-500 p-2 rounded-lg flex-shrink-0">
                        <Shield className="h-4 w-4 text-white" />
                      </div>
                      <div className="text-xs">
                        <p className="font-semibold mb-2 text-amber-900 dark:text-amber-100">
                          Medical Disclaimer
                        </p>
                        <p className="text-amber-800 dark:text-amber-200 leading-relaxed">
                          This AI tool provides preliminary analysis only and is not a substitute for professional medical advice. 
                          Always consult qualified healthcare providers for proper diagnosis and treatment.
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SkinPrediction;