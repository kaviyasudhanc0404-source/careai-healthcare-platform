import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { useSkinPrediction, getUrgencyColor, getUrgencyIcon } from '@/hooks/useSkinPrediction';
import LowConfidenceNote from '@/components/LowConfidenceNote';
import {
  X,
  Upload,
  Brain,
  AlertTriangle,
  CheckCircle,
  Eye,
  Camera,
  FileText,
  Info,
  Stethoscope
} from 'lucide-react';

interface SkinDiseasePredictionModalProps {
  isOpen: boolean;
  onClose: () => void;
}


const SkinDiseasePredictionModal: React.FC<SkinDiseasePredictionModalProps> = ({ isOpen, onClose }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { preview, result, error, isAnalyzing, progress, selectImage, analyze, reset } = useSkinPrediction();

  const handleClose = () => {
    reset();
    onClose();
  };

  // Lock body scroll when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      document.body.style.paddingRight = '0px';
    } else {
      document.body.style.overflow = 'unset';
      document.body.style.paddingRight = '0px';
    }
    return () => {
      document.body.style.overflow = 'unset';
      document.body.style.paddingRight = '0px';
    };
  }, [isOpen]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={handleClose}
          className="fixed top-0 left-0 right-0 bottom-0 bg-background/95 backdrop-blur-lg z-[99999] flex items-start justify-center overflow-y-auto p-0 m-0"
          style={{ width: '100vw', height: '100vh', position: 'fixed' }}
        >
          <motion.div
            initial={{ scale: 0.95, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 20 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-card rounded-2xl max-w-6xl w-full mx-auto my-8 shadow-2xl relative border border-border"
            style={{ maxHeight: '95vh' }}
          >
            {/* Header */}
            <div className="bg-card border-b border-border px-6 py-5 flex items-center justify-between rounded-t-2xl sticky top-0 z-20 backdrop-blur-sm bg-card/95">
              <div className="flex items-center gap-3">
                <div className="bg-gradient-hero p-2.5 rounded-lg shadow-md">
                  <Brain className="h-6 w-6 text-white" />
                </div>
                <h2 className="text-2xl font-bold bg-gradient-hero bg-clip-text text-transparent">Skin Disease Prediction</h2>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={handleClose}
                className="rounded-full h-9 w-9 hover:bg-destructive/10 hover:text-destructive transition-colors"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>

            {/* Content */}
            <div className="p-6 overflow-y-auto" style={{ maxHeight: 'calc(90vh - 88px)' }}>
              <div className="grid lg:grid-cols-[1.5fr,1fr] gap-6 max-w-full">
                {/* Main Content */}
                <div className="space-y-6 min-w-0">
                  {/* Upload Section */}
                  {!preview && !result ? (
                    <Card className="medical-card border-border shadow-sm">
                      <CardHeader className="pb-3">
                        <CardTitle className="flex items-center gap-2 text-lg">
                          <Camera className="h-5 w-5 text-primary" />
                          Upload Skin Image
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="relative border-2 border-dashed border-primary/30 rounded-2xl p-16 text-center hover:border-primary hover:bg-primary/5 transition-all duration-300 bg-gradient-to-br from-background to-muted/20 cursor-pointer group">
                          <Label htmlFor="skin-upload" className="cursor-pointer block">
                            <div className="space-y-6">
                              <div className="relative">
                                <div className="bg-gradient-hero p-6 rounded-full w-fit mx-auto shadow-lg group-hover:scale-110 transition-transform duration-300">
                                  <Upload className="h-12 w-12 text-white" />
                                </div>
                              </div>
                              <div>
                                <p className="text-xl font-semibold mb-2 text-foreground">Upload Skin Image</p>
                                <p className="text-base text-muted-foreground mb-1">
                                  Drag and drop or click to select your image
                                </p>
                                <p className="text-sm text-muted-foreground/80 mt-2">
                                  Supports JPEG, PNG • Maximum 10MB
                                </p>
                              </div>
                            </div>
                          </Label>
                          <Input
                            id="skin-upload"
                            type="file"
                            accept="image/jpeg,image/png"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) selectImage(file);
                            }}
                            className="hidden"
                          />
                        </div>
                      </CardContent>
                    </Card>
                  ) : null}

                  {/* Preview Section */}
                  {preview && !result && (
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                    >
                      <Card className="medical-card border-border">
                        <CardHeader>
                          <CardTitle className="flex items-center gap-2">
                            <Eye className="h-5 w-5 text-primary" />
                            Image Preview
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                          <div className="relative w-full">
                            <img
                              src={preview}
                              alt="Uploaded skin image"
                              className="w-full h-72 object-contain rounded-xl border border-border bg-muted/30"
                            />
                            <Button
                              variant="destructive"
                              size="sm"
                              className="absolute top-2 right-2"
                              onClick={() => {
                                reset();
                              }}
                            >
                              Remove
                            </Button>
                          </div>
                          
                          <LowConfidenceNote note={error} />

                          {!isAnalyzing && (
                            <Button
                              variant="medical"
                              size="lg"
                              onClick={analyze}
                              className="w-full"
                            >
                              <Brain className="h-5 w-5 mr-2" />
                              Analyze Image
                            </Button>
                          )}
                        </CardContent>
                      </Card>
                    </motion.div>
                  )}

                  {/* Analysis Progress */}
                  {isAnalyzing && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                    >
                      <Card className="medical-card border-border">
                        <CardContent className="p-8 space-y-4">
                          <div className="text-center">
                            <div className="bg-gradient-primary p-3 rounded-full w-fit mx-auto mb-4">
                              <Brain className="h-6 w-6 text-white animate-pulse" />
                            </div>
                            <h3 className="font-semibold mb-1">AI Analysis in Progress</h3>
                            <p className="text-sm text-muted-foreground">
                              Analyzing skin characteristics and patterns...
                            </p>
                          </div>
                          <div className="space-y-2">
                            <div className="flex justify-between text-sm">
                              <span>Progress</span>
                              <span>{progress}%</span>
                            </div>
                            <Progress value={progress} className="h-2" />
                          </div>
                        </CardContent>
                      </Card>
                    </motion.div>
                  )}

                  {/* Results Section */}
                  {result && (
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.3 }}
                    >
                      <Card className="medical-card border-border">
                        <CardHeader>
                          <CardTitle className="flex items-center gap-2">
                            <Brain className="h-5 w-5 text-primary" />
                            AI Analysis Results
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-6">
                          {/* Prediction */}
                          <div className="space-y-4">
                            <div className="flex items-center justify-between">
                              <h3 className="text-xl font-semibold">{result.condition}</h3>
                              <div className="flex items-center gap-2">
                                {React.createElement(getUrgencyIcon(result.severity), { 
                                  className: `h-5 w-5 ${getUrgencyColor(result.severity)}` 
                                })}
                                {!result.low_confidence && (
                                  <span className="text-sm font-medium">
                                    {(result.confidence * 100).toFixed(1)}% confidence
                                  </span>
                                )}
                              </div>
                            </div>
                            
                            {!result.low_confidence && <Progress value={result.confidence * 100} className="h-2" />}
                            
                            <p className="text-muted-foreground">
                              {result.description}
                            </p>
                            <LowConfidenceNote note={result.note} />
                          </div>

                          {/* Alternative Diagnoses */}
                          {result.alternative_diagnoses && result.alternative_diagnoses.length > 0 && (
                            <div className="space-y-3">
                              <h4 className="font-semibold flex items-center gap-2">
                                <Eye className="h-4 w-4" />
                                {result.low_confidence ? 'Possible Matches' : 'Alternative Possibilities'}
                              </h4>
                              <div className="space-y-2">
                                {result.alternative_diagnoses.map((alt, idx) => (
                                  <div key={idx} className="flex items-center justify-between text-sm bg-muted/50 p-2 rounded">
                                    <span>{alt.condition}</span>
                                    <span className="text-muted-foreground">{(alt.confidence * 100).toFixed(1)}%</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Recommendations */}
                          <div className="space-y-3">
                            <h4 className="font-semibold flex items-center gap-2">
                              <FileText className="h-4 w-4" />
                              Recommendations
                            </h4>
                            <div className="space-y-2">
                              {result.recommendations.map((rec, idx) => (
                                <div key={idx} className="flex items-start gap-2">
                                  <div className="w-1.5 h-1.5 bg-primary rounded-full mt-2 flex-shrink-0"></div>
                                  <p className="text-sm">{rec}</p>
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* Disclaimer */}
                          <div className="border-t pt-4">
                            <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl p-4">
                              <div className="flex items-start gap-3">
                                <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" />
                                <p className="text-sm text-amber-900 dark:text-amber-100">
                                  {result.disclaimer}
                                </p>
                              </div>
                            </div>
                          </div>

                          {/* Actions */}
                          {(result.severity === 'medium' || result.severity === 'high') && (
                            <div className="border-t pt-4">
                              <div className="bg-primary/5 border border-primary/20 rounded-xl p-4">
                                <div className="flex items-start gap-3">
                                  <Stethoscope className="h-5 w-5 text-primary mt-0.5" />
                                  <div className="flex-1">
                                    <p className="font-medium text-primary mb-1">
                                      Professional Consultation Recommended
                                    </p>
                                    <p className="text-sm text-muted-foreground mb-3">
                                      Consider consulting with a dermatologist for proper diagnosis and treatment.
                                    </p>
                                    <Button
                                      variant="medical"
                                      size="sm"
                                      onClick={() => {
                                        if (user) {
                                          navigate('/patient/doctors?specialization=dermatology');
                                          handleClose();
                                        } else {
                                          navigate('/signup');
                                          handleClose();
                                        }
                                      }}
                                    >
                                      {user ? 'Find Dermatologist' : 'Sign Up to Consult'}
                                    </Button>
                                  </div>
                                </div>
                              </div>
                            </div>
                          )}

                          {/* Reset Button */}
                          <Button
                            variant="outline"
                            size="lg"
                            onClick={() => reset()}
                            className="w-full"
                          >
                            Analyze Another Image
                          </Button>
                        </CardContent>
                      </Card>
                    </motion.div>
                  )}
                </div>

                {/* Sidebar - Guidelines */}
                <div className="space-y-4 min-w-0">
                  {/* Guidelines */}
                  <motion.div
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.2 }}
                  >
                    <Card className="medical-card border-border shadow-sm">
                      <CardHeader className="pb-3">
                        <CardTitle className="text-base font-semibold">Photo Guidelines</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-3.5 text-sm">
                        <div className="flex items-start gap-2">
                          <Eye className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                          <p>Ensure good lighting and clear focus</p>
                        </div>
                        <div className="flex items-start gap-2">
                          <Camera className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                          <p>Take photo from appropriate distance</p>
                        </div>
                        <div className="flex items-start gap-2">
                          <CheckCircle className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                          <p>Include surrounding healthy skin for comparison</p>
                        </div>
                        <div className="flex items-start gap-2">
                          <Info className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                          <p>Avoid filters or image modifications</p>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>

                  {/* Disclaimer */}
                  <motion.div
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.4 }}
                  >
                    <Card className="medical-card bg-amber-50/70 dark:bg-amber-900/20 border-amber-300 dark:border-amber-700 shadow-sm">
                      <CardContent className="p-4">
                        <div className="flex items-start gap-2">
                          <AlertTriangle className="h-4 w-4 text-warning mt-0.5 flex-shrink-0" />
                          <div className="text-xs text-muted-foreground">
                            <p className="font-medium mb-1">Important Disclaimer</p>
                            <p>
                              This AI tool provides preliminary analysis only and is not a substitute for professional medical advice. 
                              Always consult with qualified healthcare providers for proper diagnosis and treatment.
                            </p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default SkinDiseasePredictionModal;
