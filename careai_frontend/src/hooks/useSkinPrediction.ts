import { useState } from 'react';
import { toast } from 'sonner';
import { AlertTriangle, CheckCircle, Info } from 'lucide-react';
import { ML_SERVICE_URL } from '@/lib/api';

export interface PredictionResult {
  condition: string;
  confidence: number;
  severity: string;
  description: string;
  recommendations: string[];
  alternative_diagnoses?: { condition: string; confidence: number }[];
  /** True when the model is unsure: `condition` is then "No clear match" and `note` explains what to do */
  low_confidence?: boolean;
  note?: string | null;
  disclaimer: string;
}

const MAX_IMAGE_SIZE = 10 * 1024 * 1024; // 10MB

/** Text color for a prediction's severity */
export const getUrgencyColor = (severity: string) =>
  ({ none: 'text-success', low: 'text-success', medium: 'text-warning', high: 'text-destructive' })[severity] ||
  'text-muted-foreground';

/** Icon for a prediction's severity */
export const getUrgencyIcon = (severity: string) =>
  severity === 'high' ? AlertTriangle : severity === 'none' || severity === 'low' ? CheckCircle : Info;

/** Medium and high severity results should be seen by a doctor */
export const shouldConsultDoctor = (severity: string) => severity === 'medium' || severity === 'high';

/** Image selection + skin condition analysis with the ML model (used by the Skin Prediction page and the home page modal) */
export function useSkinPrediction() {
  const [image, setImage] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [result, setResult] = useState<PredictionResult | null>(null);
  /** Why the last analysis gave no result, e.g. the photo does not show skin */
  const [error, setError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [progress, setProgress] = useState(0);

  /** Use this image for the next analysis; returns false if it was rejected */
  const selectImage = (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast.error('Please upload an image file');
      return false;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      toast.error('Image size should be less than 10MB');
      return false;
    }
    setImage(file);
    setResult(null);
    setError(null);
    const reader = new FileReader();
    reader.onload = (e) => setPreview(e.target?.result as string);
    reader.readAsDataURL(file);
    return true;
  };

  const analyze = async () => {
    if (!image) {
      toast.error('Please select an image first');
      return;
    }
    setIsAnalyzing(true);
    setProgress(0);
    setResult(null);
    setError(null);

    // The model gives no progress events, so move the bar steadily up to 90% while waiting
    const progressInterval = setInterval(() => setProgress((p) => Math.min(p + 15, 90)), 300);
    try {
      const formData = new FormData();
      formData.append('image', image);
      const response = await fetch(`${ML_SERVICE_URL}/predict`, { method: 'POST', body: formData });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Prediction failed');
      if (!data.success || !data.prediction) throw new Error('Invalid response from server');

      setProgress(100);
      setResult(data.prediction);
      toast.success('Analysis complete!');
    } catch (error: any) {
      console.error('Prediction error:', error);
      setError(error.message || 'Failed to analyze image. Please try again later.');
    } finally {
      clearInterval(progressInterval);
      setIsAnalyzing(false);
    }
  };

  const reset = () => {
    setImage(null);
    setPreview(null);
    setResult(null);
    setError(null);
    setIsAnalyzing(false);
    setProgress(0);
  };

  return { image, preview, result, error, isAnalyzing, progress, selectImage, analyze, reset };
}
