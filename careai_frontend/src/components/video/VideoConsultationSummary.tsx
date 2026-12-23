import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  CheckCircle2,
  XCircle,
  User,
  MessageSquare,
  Video,
  ArrowLeft,
  Star,
  Loader2
} from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api';

interface ChatMessage {
  sender: 'doctor' | 'patient';
  senderName: string;
  message: string;
  timestamp: string;
}

interface ConsultationSummary {
  _id: string;
  scheduledStartTime: string;
  actualStartTime?: string;
  actualEndTime?: string;
  duration: number;
  status: string;
  chatMessages: ChatMessage[];
  appointment: {
    _id: string;
    preferredDate: string;
    preferredTime: string;
    patientName: string;
    symptoms?: string;
    notes?: string;
    doctor: {
      _id: string;
      specialization: string;
      fee: number;
      user: {
        _id: string;
        name: string;
      };
    };
    patient: {
      _id: string;
      name: string;
    };
  };
}

const VideoConsultationSummary: React.FC = () => {
  const { appointmentId } = useParams<{ appointmentId: string }>();
  const navigate = useNavigate();
  
  const [summary, setSummary] = useState<ConsultationSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isDoctor, setIsDoctor] = useState(false);

  useEffect(() => {
    const fetchSummary = async () => {
      try {
        const response = await apiFetch<{
          session: ConsultationSummary;
          isDoctor: boolean;
        }>(`/api/video-consultation/session/${appointmentId}`);
        
        setSummary(response.session);
        setIsDoctor(response.isDoctor);
      } catch (err: any) {
        toast.error('Error', { description: err.message || 'Failed to load consultation summary' });
      } finally {
        setIsLoading(false);
      }
    };
    
    fetchSummary();
  }, [appointmentId]);

  const formatTimestamp = (timestamp: string): string => {
    return new Date(timestamp).toLocaleTimeString([], { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  };

  const formatDate = (date: string): string => {
    return new Date(date).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto mb-4" />
          <p className="text-muted-foreground">Loading summary...</p>
        </div>
      </div>
    );
  }

  if (!summary) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="max-w-md w-full text-center">
          <CardContent className="pt-6">
            <XCircle className="h-16 w-16 text-red-500 mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">Summary Not Found</h2>
            <p className="text-muted-foreground mb-4">
              The consultation summary could not be loaded.
            </p>
            <Button onClick={() => navigate(-1)}>Go Back</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const isCompleted = summary.status === 'completed';

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 py-8 px-4">
      <div className="max-w-4xl mx-auto">
        {/* Back Button */}
        <Button 
          variant="ghost" 
          className="mb-6"
          onClick={() => navigate(isDoctor ? '/doctor/dashboard' : '/patient/dashboard')}
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Dashboard
        </Button>

        {/* Header Card */}
        <Card className="mb-6 overflow-hidden">
          <div className={`p-6 ${isCompleted ? 'bg-green-500/10' : 'bg-red-500/10'}`}>
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-4">
                <div className={`w-16 h-16 rounded-full flex items-center justify-center ${
                  isCompleted ? 'bg-green-500' : 'bg-red-500'
                }`}>
                  {isCompleted 
                    ? <CheckCircle2 className="h-8 w-8 text-white" />
                    : <XCircle className="h-8 w-8 text-white" />
                  }
                </div>
                <div>
                  <h1 className="text-2xl font-bold">
                    Consultation {isCompleted ? 'Completed' : 'Ended'}
                  </h1>
                  <p className="text-muted-foreground">
                    {isCompleted 
                      ? 'Your video consultation has been successfully completed.'
                      : 'The video consultation was ended or cancelled.'
                    }
                  </p>
                </div>
              </div>
              <Badge 
                variant={isCompleted ? 'default' : 'destructive'}
                className="text-sm"
              >
                {summary.status}
              </Badge>
            </div>
          </div>
          
          <CardContent className="pt-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Doctor/Patient Info */}
              <div className="space-y-4">
                <h3 className="font-semibold flex items-center gap-2">
                  <User className="h-4 w-4 text-primary" />
                  {isDoctor ? 'Patient Information' : 'Doctor Information'}
                </h3>
                <div className="bg-slate-50 dark:bg-slate-800 rounded-lg p-4">
                  <p className="font-medium text-lg">
                    {isDoctor 
                      ? summary.appointment.patientName
                      : `Dr. ${summary.appointment.doctor.user.name}`
                    }
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {summary.appointment.doctor.specialization}
                  </p>
                  {!isDoctor && (
                    <p className="text-sm text-primary mt-1">
                      Consultation Fee: ₹{summary.appointment.doctor.fee}
                    </p>
                  )}
                </div>
              </div>
              
              {/* Session Details */}
              <div className="space-y-4">
                <h3 className="font-semibold flex items-center gap-2">
                  <Video className="h-4 w-4 text-primary" />
                  Session Details
                </h3>
                <div className="bg-slate-50 dark:bg-slate-800 rounded-lg p-4 space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Date</span>
                    <span className="font-medium">
                      {formatDate(summary.appointment.preferredDate)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Scheduled Time</span>
                    <span className="font-medium">{summary.appointment.preferredTime}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Duration</span>
                    <span className="font-medium">{summary.duration || 0} minutes</span>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Symptoms & Notes */}
        {(summary.appointment.symptoms || summary.appointment.notes) && (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="text-lg">Medical Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {summary.appointment.symptoms && (
                <div>
                  <h4 className="text-sm font-medium text-muted-foreground mb-2">
                    Symptoms
                  </h4>
                  <p className="bg-slate-50 dark:bg-slate-800 rounded-lg p-3">
                    {summary.appointment.symptoms}
                  </p>
                </div>
              )}
              {summary.appointment.notes && (
                <div>
                  <h4 className="text-sm font-medium text-muted-foreground mb-2">
                    Additional Notes
                  </h4>
                  <p className="bg-slate-50 dark:bg-slate-800 rounded-lg p-3">
                    {summary.appointment.notes}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Chat History */}
        {summary.chatMessages && summary.chatMessages.length > 0 && (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <MessageSquare className="h-5 w-5" />
                Chat History
              </CardTitle>
              <CardDescription>
                Messages exchanged during the consultation
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-64 pr-4">
                <div className="space-y-3">
                  {summary.chatMessages.map((msg, idx) => (
                    <div
                      key={idx}
                      className={`flex flex-col ${
                        (msg.sender === 'doctor' && isDoctor) || 
                        (msg.sender === 'patient' && !isDoctor)
                          ? 'items-end'
                          : 'items-start'
                      }`}
                    >
                      <span className="text-xs text-muted-foreground mb-1">
                        {msg.senderName} • {formatTimestamp(msg.timestamp)}
                      </span>
                      <div
                        className={`max-w-[80%] px-4 py-2 rounded-lg ${
                          (msg.sender === 'doctor' && isDoctor) || 
                          (msg.sender === 'patient' && !isDoctor)
                            ? 'bg-primary text-primary-foreground'
                            : 'bg-slate-100 dark:bg-slate-800'
                        }`}
                      >
                        {msg.message}
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        )}

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Button 
            variant="outline"
            onClick={() => navigate(isDoctor ? '/doctor/dashboard' : '/patient/dashboard')}
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Dashboard
          </Button>
          
          {!isDoctor && isCompleted && (
            <Button 
              onClick={() => navigate('/patient/appointments')}
            >
              <Star className="h-4 w-4 mr-2" />
              Rate this Consultation
            </Button>
          )}
          
          {isDoctor && (
            <Button 
              onClick={() => navigate('/doctor/patients')}
            >
              View Other Appointments
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

export default VideoConsultationSummary;
