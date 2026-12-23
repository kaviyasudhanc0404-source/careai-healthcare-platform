import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import {
  Video,
  VideoOff,
  Mic,
  MicOff,
  Phone,
  MessageSquare,
  Monitor,
  Clock,
  User,
  Send,
  AlertTriangle,
  Loader2,
  X,
  Maximize2,
  Minimize2,
  ArrowLeft,
  PhoneOff,
  Calendar,
  Shield,
  CheckCircle
} from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api';

// Jitsi types
declare global {
  interface Window {
    JitsiMeetExternalAPI: any;
  }
}

interface ChatMessage {
  _id?: string;
  sender: 'doctor' | 'patient';
  senderName: string;
  message: string;
  timestamp: string;
}

interface VideoSession {
  _id: string;
  jitsiRoomId: string;
  jitsiRoomName: string;
  scheduledStartTime: string;
  actualStartTime?: string;
  actualEndTime?: string;
  status: string;
  doctorJoined: boolean;
  patientJoined: boolean;
  maxDuration: number;
  chatMessages: ChatMessage[];
  appointment: {
    _id: string;
    preferredDate: string;
    preferredTime: string;
    patientName: string;
    doctor: {
      _id: string;
      specialization: string;
      user: {
        _id: string;
        name: string;
        email: string;
      };
    };
    patient: {
      _id: string;
      name: string;
      email: string;
    };
  };
}

interface JitsiConfig {
  domain: string;
  scriptUrl: string;
  configOverwrite: any;
  interfaceConfigOverwrite: any;
  userInfo?: {
    displayName: string;
    email: string;
  };
}

/** Load the JaaS (8x8) Jitsi script once; resolves when JitsiMeetExternalAPI is ready */
function loadJitsiScript(src: string): Promise<void> {
  if (window.JitsiMeetExternalAPI) return Promise.resolve();
  return new Promise((resolve, reject) => {
    let script = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
    if (!script) {
      script = document.createElement('script');
      script.src = src;
      script.async = true;
      document.body.appendChild(script);
    }
    script.addEventListener('load', () => resolve(), { once: true });
    script.addEventListener('error', () => reject(new Error('Could not load the video service')), { once: true });
  });
}

const VideoConsultationRoom: React.FC = () => {
  const { appointmentId } = useParams<{ appointmentId: string }>();
  const navigate = useNavigate();
  
  // Refs
  const jitsiContainerRef = useRef<HTMLDivElement>(null);
  const jitsiApiRef = useRef<any>(null);
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  
  // State
  const [session, setSession] = useState<VideoSession | null>(null);
  const [jitsiConfig, setJitsiConfig] = useState<JitsiConfig | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isJoining, setIsJoining] = useState(false);
  const [hasJoined, setHasJoined] = useState(false);
  const [remainingTime, setRemainingTime] = useState<number | null>(null);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatMessage, setChatMessage] = useState('');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isDoctor, setIsDoctor] = useState(false);
  const [canJoin, setCanJoin] = useState(false);
  
  // Jitsi controls state
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  
  // Dialog states
  const [showExitDialog, setShowExitDialog] = useState(false);
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);

  // Fetch session details
  const fetchSession = useCallback(async () => {
    if (!appointmentId) return;
    
    try {
      setIsLoading(true);
      const response = await apiFetch<{
        session: VideoSession;
        jitsiConfig: JitsiConfig;
        canJoin: boolean;
        remainingTime: number | null;
        isDoctor: boolean;
        userRole: string;
      }>(`/api/video-consultation/session/${appointmentId}`);
      
      setSession(response.session);
      setJitsiConfig(response.jitsiConfig);
      setCanJoin(response.canJoin);
      setIsDoctor(response.isDoctor);
      setChatMessages(response.session.chatMessages || []);
      
      if (response.remainingTime !== null) {
        setRemainingTime(response.remainingTime);
      }
      
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Failed to load video session');
      toast.error('Error', { description: err.message || 'Failed to load video session' });
    } finally {
      setIsLoading(false);
    }
  }, [appointmentId]);

  // Preload the JaaS script as soon as the session config arrives
  useEffect(() => {
    if (jitsiConfig?.scriptUrl) {
      loadJitsiScript(jitsiConfig.scriptUrl).catch(() => undefined);
    }
  }, [jitsiConfig?.scriptUrl]);

  // Fetch session on mount
  useEffect(() => {
    fetchSession();
  }, [fetchSession]);

  // Timer countdown
  useEffect(() => {
    if (remainingTime !== null && hasJoined) {
      timerIntervalRef.current = setInterval(() => {
        setRemainingTime(prev => {
          if (prev === null || prev <= 0) {
            if (timerIntervalRef.current) {
              clearInterval(timerIntervalRef.current);
            }
            // Auto-end session
            handleEndCall(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      
      return () => {
        if (timerIntervalRef.current) {
          clearInterval(timerIntervalRef.current);
        }
      };
    }
  }, [hasJoined, remainingTime !== null]);

  // Auto-scroll chat
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chatMessages]);

  // Join video call
  const handleJoinCall = async () => {
    if (!session || !jitsiConfig || !jitsiContainerRef.current) return;
    
    try {
      setIsJoining(true);
      
      // Call join API
      const response = await apiFetch<{
        session: VideoSession;
        jitsiConfig: JitsiConfig;
        roomId: string;
        roomName: string;
        jwt: string;
        isDoctor: boolean;
        displayName: string;
      }>(`/api/video-consultation/join/${appointmentId}`, {
        method: 'POST'
      });

      setSession(response.session);

      // Initialize JaaS (Jitsi as a Service by 8x8)
      await loadJitsiScript(response.jitsiConfig.scriptUrl);

      const options = {
        roomName: response.roomName, // "<AppID>/<room>"
        jwt: response.jwt,           // signed by our backend, valid only for this room
        parentNode: jitsiContainerRef.current,
        configOverwrite: {
          ...response.jitsiConfig.configOverwrite,
          subject: `Care AI Video Consultation`,
        },
        interfaceConfigOverwrite: response.jitsiConfig.interfaceConfigOverwrite,
        userInfo: {
          displayName: response.displayName,
          email: response.jitsiConfig.userInfo?.email || ''
        }
      };

      jitsiApiRef.current = new window.JitsiMeetExternalAPI(response.jitsiConfig.domain, options);
      
      // Event listeners
      jitsiApiRef.current.addListener('videoConferenceJoined', () => {
        setHasJoined(true);
        setRemainingTime(session.maxDuration * 60); // Convert to seconds
        toast.success('Joined Successfully', { description: 'You have joined the video consultation.' });
      });
      
      jitsiApiRef.current.addListener('videoConferenceLeft', () => {
        handleEndCall(false);
      });
      
      jitsiApiRef.current.addListener('audioMuteStatusChanged', ({ muted }: { muted: boolean }) => {
        setIsMuted(muted);
      });
      
      jitsiApiRef.current.addListener('videoMuteStatusChanged', ({ muted }: { muted: boolean }) => {
        setIsVideoOff(muted);
      });
      
      jitsiApiRef.current.addListener('screenSharingStatusChanged', ({ on }: { on: boolean }) => {
        setIsScreenSharing(on);
      });
      
      jitsiApiRef.current.addListener('readyToClose', () => {
        handleEndCall(false);
      });
    } catch (err: any) {
      toast.error('Failed to join', { description: err.message || 'Could not join the video call' });
    } finally {
      setIsJoining(false);
    }
  };

  // End call
  const handleEndCall = async (isAutoEnd: boolean = false) => {
    try {
      // Dispose Jitsi
      if (jitsiApiRef.current) {
        jitsiApiRef.current.dispose();
        jitsiApiRef.current = null;
      }
      
      // Clear timer
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
      }
      
      // Call end API
      await apiFetch(`/api/video-consultation/end/${appointmentId}`, {
        method: 'POST',
        body: JSON.stringify({
          reason: isAutoEnd ? 'Session time limit reached (15 minutes)' : undefined
        })
      });
      
      toast.success('Consultation Ended', { description: isAutoEnd 
          ? 'The consultation has automatically ended after 15 minutes.'
          : 'You have left the video consultation.' });
      
      // Navigate to summary or back
      navigate(`/video-consultation/summary/${appointmentId}`);
    } catch (err: any) {
      console.error('Error ending call:', err);
      navigate(-1);
    }
  };

  // Toggle controls
  const toggleMute = () => {
    if (jitsiApiRef.current) {
      jitsiApiRef.current.executeCommand('toggleAudio');
    }
  };

  const toggleVideo = () => {
    if (jitsiApiRef.current) {
      jitsiApiRef.current.executeCommand('toggleVideo');
    }
  };

  const toggleScreenShare = () => {
    if (jitsiApiRef.current) {
      jitsiApiRef.current.executeCommand('toggleShareScreen');
    }
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      jitsiContainerRef.current?.requestFullscreen();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  // Send chat message
  const handleSendMessage = async () => {
    if (!chatMessage.trim()) return;
    
    try {
      const response = await apiFetch<{ chatMessages: ChatMessage[] }>(
        `/api/video-consultation/chat/${appointmentId}`,
        {
          method: 'POST',
          body: JSON.stringify({ message: chatMessage })
        }
      );
      
      setChatMessages(response.chatMessages);
      setChatMessage('');
    } catch (err: any) {
      toast.error('Failed to send message', { description: err.message });
    }
  };

  // Handle exit without ending call (go back)
  const handleExit = () => {
    if (hasJoined) {
      setShowExitDialog(true);
    } else {
      navigate(-1);
    }
  };

  // Confirm exit
  const confirmExit = () => {
    if (jitsiApiRef.current) {
      jitsiApiRef.current.dispose();
      jitsiApiRef.current = null;
    }
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
    }
    setShowExitDialog(false);
    navigate(-1);
  };

  // Handle cancel consultation
  const handleCancelConsultation = async () => {
    setIsCancelling(true);
    try {
      await apiFetch(`/api/appointments/${appointmentId}/cancel`, {
        method: 'PUT',
        body: JSON.stringify({ reason: 'Cancelled by user before joining' })
      });
      
      toast.success('Consultation Cancelled', { description: 'The video consultation has been cancelled.' });
      
      setShowCancelDialog(false);
      navigate(-1);
    } catch (err: any) {
      toast.error('Failed to cancel', { description: err.message || 'Could not cancel the consultation' });
    } finally {
      setIsCancelling(false);
    }
  };

  // Poll for new messages
  useEffect(() => {
    if (!hasJoined || !isChatOpen) return;
    
    const pollInterval = setInterval(async () => {
      try {
        const response = await apiFetch<{ chatMessages: ChatMessage[] }>(
          `/api/video-consultation/chat/${appointmentId}`
        );
        setChatMessages(response.chatMessages);
      } catch (err) {
        // Silently fail polling
      }
    }, 3000);
    
    return () => clearInterval(pollInterval);
  }, [hasJoined, isChatOpen, appointmentId]);

  // Format time
  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Format timestamp
  const formatTimestamp = (timestamp: string): string => {
    return new Date(timestamp).toLocaleTimeString([], { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  };

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto mb-4" />
          <p className="text-white text-lg">Loading video consultation...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (error || !session) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <AlertTriangle className="h-16 w-16 text-red-500 mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">Unable to Load Session</h2>
            <p className="text-muted-foreground mb-4">{error || 'Session not found'}</p>
            <Button onClick={() => navigate(-1)}>Go Back</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      {/* Exit Confirmation Dialog */}
      <Dialog open={showExitDialog} onOpenChange={setShowExitDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-yellow-500" />
              Leave Video Call?
            </DialogTitle>
            <DialogDescription>
              You are currently in a video consultation. If you leave now, the call will be disconnected. 
              The consultation can be resumed if time permits.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setShowExitDialog(false)}>
              Stay in Call
            </Button>
            <Button variant="destructive" onClick={confirmExit}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Leave Call
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancel Confirmation Dialog */}
      <Dialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <PhoneOff className="h-5 w-5" />
              Cancel Consultation?
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to cancel this video consultation? This action cannot be undone 
              and you may need to book a new appointment.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setShowCancelDialog(false)} disabled={isCancelling}>
              Keep Appointment
            </Button>
            <Button variant="destructive" onClick={handleCancelConsultation} disabled={isCancelling}>
              {isCancelling ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Cancelling...
                </>
              ) : (
                <>
                  <X className="h-4 w-4 mr-2" />
                  Cancel Consultation
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Header */}
      <div className="bg-slate-800/50 backdrop-blur-sm border-b border-slate-700 px-4 py-3">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2 sm:gap-4">
            {/* Back/Exit Button */}
            <Button
              variant="ghost"
              size="sm"
              className="text-slate-300 hover:text-white hover:bg-slate-700"
              onClick={handleExit}
            >
              <ArrowLeft className="h-4 w-4 mr-1 sm:mr-2" />
              <span className="hidden sm:inline">Exit</span>
            </Button>
            
            <Separator orientation="vertical" className="h-6 bg-slate-600 hidden sm:block" />
            
            <div className="flex items-center gap-2">
              <Video className="h-5 w-5 sm:h-6 sm:w-6 text-primary" />
              <span className="text-white font-semibold text-sm sm:text-lg hidden sm:inline">Video Consultation</span>
            </div>
            
            <Separator orientation="vertical" className="h-6 bg-slate-600 hidden md:block" />
            
            <div className="hidden md:flex items-center gap-2">
              <User className="h-4 w-4 text-slate-400" />
              <span className="text-slate-300 text-sm">
                {isDoctor 
                  ? session.appointment.patientName 
                  : `Dr. ${session.appointment.doctor.user.name}`}
              </span>
              <Badge variant="secondary" className="text-xs">
                {session.appointment.doctor.specialization}
              </Badge>
            </div>
          </div>
          
          <div className="flex items-center gap-2 sm:gap-4">
            {/* Timer */}
            {hasJoined && remainingTime !== null && (
              <div className={`flex items-center gap-1 sm:gap-2 px-2 sm:px-4 py-1.5 sm:py-2 rounded-full text-sm ${
                remainingTime <= 60 
                  ? 'bg-red-500/20 text-red-400 animate-pulse' 
                  : remainingTime <= 180 
                    ? 'bg-yellow-500/20 text-yellow-400'
                    : 'bg-green-500/20 text-green-400'
              }`}>
                <Clock className="h-3 w-3 sm:h-4 sm:w-4" />
                <span className="font-mono font-semibold">{formatTime(remainingTime)}</span>
              </div>
            )}
            
            {/* Status Badge */}
            <Badge 
              variant={session.status === 'in-progress' ? 'default' : 'secondary'}
              className={`text-xs ${session.status === 'in-progress' ? 'bg-green-500' : ''}`}
            >
              {session.status === 'in-progress' ? 'Live' : session.status}
            </Badge>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto p-2 sm:p-4">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 h-[calc(100vh-100px)] sm:h-[calc(100vh-140px)]">
          {/* Video Area */}
          <div className={`${isChatOpen ? 'lg:col-span-3' : 'lg:col-span-4'} flex flex-col`}>
            {/* Pre-join Screen */}
            {!hasJoined && (
              <Card className="flex-1 flex flex-col items-center justify-center bg-slate-800/50 border-slate-700 relative overflow-hidden">
                {/* Background Pattern */}
                <div className="absolute inset-0 opacity-5">
                  <div className="absolute inset-0" style={{
                    backgroundImage: 'radial-gradient(circle at 2px 2px, white 1px, transparent 0)',
                    backgroundSize: '40px 40px'
                  }} />
                </div>
                
                <CardContent className="text-center py-8 sm:py-12 px-4 relative z-10 w-full max-w-lg">
                  {/* Video Icon Animation */}
                  <div className="relative mx-auto mb-6">
                    <div className="w-24 h-24 sm:w-32 sm:h-32 bg-gradient-to-br from-primary to-cyan-500 rounded-full flex items-center justify-center mx-auto shadow-2xl shadow-primary/30">
                      <Video className="h-12 w-12 sm:h-16 sm:w-16 text-white" />
                    </div>
                    <div className="absolute -bottom-1 -right-1 w-8 h-8 bg-green-500 rounded-full flex items-center justify-center border-4 border-slate-800">
                      <Shield className="h-4 w-4 text-white" />
                    </div>
                  </div>
                  
                  {/* Doctor/Patient Info */}
                  <h2 className="text-xl sm:text-2xl font-bold text-white mb-2">
                    {isDoctor ? 'Patient' : 'Doctor'}: {isDoctor 
                      ? session.appointment.patientName 
                      : `Dr. ${session.appointment.doctor.user.name}`}
                  </h2>
                  <Badge className="mb-3 bg-primary/20 text-primary border-0">
                    {session.appointment.doctor.specialization}
                  </Badge>
                  
                  {/* Schedule Info */}
                  <div className="flex items-center justify-center gap-4 text-slate-400 text-sm mb-6">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="h-4 w-4" />
                      <span>{session.appointment.preferredDate}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock className="h-4 w-4" />
                      <span>{session.appointment.preferredTime}</span>
                    </div>
                  </div>
                  
                  {!canJoin ? (
                    <div className="space-y-4">
                      <Alert className="max-w-md mx-auto bg-yellow-500/10 border-yellow-500/30 text-yellow-200">
                        <Clock className="h-4 w-4 text-yellow-400" />
                        <AlertDescription className="text-yellow-200">
                          The consultation window is not active yet. You can join 5 minutes before the scheduled time.
                        </AlertDescription>
                      </Alert>
                      
                      {/* Action Buttons for waiting state */}
                      <div className="flex flex-col sm:flex-row gap-3 justify-center pt-4">
                        <Button 
                          variant="outline" 
                          onClick={() => navigate(-1)}
                          className="border-slate-600 text-slate-300 hover:bg-slate-700"
                        >
                          <ArrowLeft className="h-4 w-4 mr-2" />
                          Go Back
                        </Button>
                        <Button 
                          variant="destructive"
                          onClick={() => setShowCancelDialog(true)}
                        >
                          <X className="h-4 w-4 mr-2" />
                          Cancel Appointment
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {/* Session Info */}
                      <div className="flex flex-wrap items-center justify-center gap-3 text-xs sm:text-sm text-slate-300">
                        <div className="flex items-center gap-1.5 bg-slate-700/50 px-3 py-1.5 rounded-full">
                          <Clock className="h-3.5 w-3.5 text-primary" />
                          <span>{session.maxDuration} min session</span>
                        </div>
                        <div className="flex items-center gap-1.5 bg-slate-700/50 px-3 py-1.5 rounded-full">
                          <Shield className="h-3.5 w-3.5 text-green-400" />
                          <span>Secure & Private</span>
                        </div>
                      </div>
                      
                      {/* Alert */}
                      <Alert className="max-w-md mx-auto bg-green-500/10 border-green-500/30 text-green-200">
                        <CheckCircle className="h-4 w-4 text-green-400" />
                        <AlertDescription className="text-green-200">
                          Ready to join! The timer will start when you enter the call.
                        </AlertDescription>
                      </Alert>
                      {/* Action Buttons */}
                      <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
                        <Button 
                          size="lg" 
                          onClick={handleJoinCall}
                          disabled={isJoining}
                          className="px-6 sm:px-8 py-5 sm:py-6 text-base sm:text-lg bg-green-600 hover:bg-green-700 shadow-lg shadow-green-500/30"
                        >
                          {isJoining ? (
                            <>
                              <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                              Joining...
                            </>
                          ) : (
                            <>
                              <Video className="h-5 w-5 mr-2" />
                              Join Video Call
                            </>
                          )}
                        </Button>
                      </div>
                      
                      {/* Secondary Actions */}
                      <div className="flex justify-center gap-4 pt-2 text-sm">
                        <button 
                          onClick={() => navigate(-1)}
                          className="text-slate-400 hover:text-white transition-colors flex items-center gap-1"
                        >
                          <ArrowLeft className="h-3.5 w-3.5" />
                          Go Back
                        </button>
                        <span className="text-slate-600">|</span>
                        <button 
                          onClick={() => setShowCancelDialog(true)}
                          className="text-red-400 hover:text-red-300 transition-colors flex items-center gap-1"
                        >
                          <X className="h-3.5 w-3.5" />
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Jitsi Container */}
            <div 
              ref={jitsiContainerRef}
              className={`flex-1 rounded-lg overflow-hidden bg-black ${!hasJoined ? 'hidden' : ''}`}
              style={{ minHeight: '300px' }}
            />

            {/* Controls */}
            {hasJoined && (
              <div className="mt-3 sm:mt-4 flex items-center justify-center gap-2 sm:gap-4 flex-wrap">
                <Button
                  variant={isMuted ? 'destructive' : 'secondary'}
                  size="lg"
                  className="rounded-full h-12 w-12 sm:h-14 sm:w-14"
                  onClick={toggleMute}
                  title={isMuted ? 'Unmute' : 'Mute'}
                >
                  {isMuted ? <MicOff className="h-5 w-5 sm:h-6 sm:w-6" /> : <Mic className="h-5 w-5 sm:h-6 sm:w-6" />}
                </Button>
                
                <Button
                  variant={isVideoOff ? 'destructive' : 'secondary'}
                  size="lg"
                  className="rounded-full h-12 w-12 sm:h-14 sm:w-14"
                  onClick={toggleVideo}
                  title={isVideoOff ? 'Turn on camera' : 'Turn off camera'}
                >
                  {isVideoOff ? <VideoOff className="h-5 w-5 sm:h-6 sm:w-6" /> : <Video className="h-5 w-5 sm:h-6 sm:w-6" />}
                </Button>
                
                <Button
                  variant={isScreenSharing ? 'default' : 'secondary'}
                  size="lg"
                  className="rounded-full h-12 w-12 sm:h-14 sm:w-14 hidden sm:flex"
                  onClick={toggleScreenShare}
                  title="Share screen"
                >
                  <Monitor className="h-5 w-5 sm:h-6 sm:w-6" />
                </Button>
                
                <Button
                  variant="secondary"
                  size="lg"
                  className="rounded-full h-12 w-12 sm:h-14 sm:w-14 relative"
                  onClick={() => setIsChatOpen(!isChatOpen)}
                  title="Chat"
                >
                  <MessageSquare className="h-5 w-5 sm:h-6 sm:w-6" />
                  {chatMessages.length > 0 && (
                    <span className="absolute -top-1 -right-1 h-4 w-4 bg-primary rounded-full text-[10px] text-white flex items-center justify-center">
                      {chatMessages.length}
                    </span>
                  )}
                </Button>
                
                <Button
                  variant="secondary"
                  size="lg"
                  className="rounded-full h-12 w-12 sm:h-14 sm:w-14 hidden sm:flex"
                  onClick={toggleFullscreen}
                  title="Fullscreen"
                >
                  {isFullscreen ? <Minimize2 className="h-5 w-5 sm:h-6 sm:w-6" /> : <Maximize2 className="h-5 w-5 sm:h-6 sm:w-6" />}
                </Button>
                
                <Button
                  variant="destructive"
                  size="lg"
                  className="rounded-full h-12 w-12 sm:h-14 sm:w-14 shadow-lg shadow-red-500/30"
                  onClick={() => handleEndCall(false)}
                  title="End call"
                >
                  <Phone className="h-5 w-5 sm:h-6 sm:w-6 rotate-[135deg]" />
                </Button>
              </div>
            )}
          </div>

          {/* Chat Panel */}
          {isChatOpen && (
            <Card className="lg:col-span-1 flex flex-col bg-slate-800/50 border-slate-700 max-h-[50vh] lg:max-h-none">
              <CardHeader className="py-3 px-4 border-b border-slate-700">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base text-white flex items-center gap-2">
                    <MessageSquare className="h-4 w-4" />
                    Chat
                  </CardTitle>
                  <Button 
                    variant="ghost" 
                    size="sm"
                    className="h-8 w-8 p-0 text-slate-400 hover:text-white"
                    onClick={() => setIsChatOpen(false)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </CardHeader>
              
              <ScrollArea className="flex-1 p-4" ref={chatScrollRef}>
                {chatMessages.length === 0 ? (
                  <div className="text-center text-slate-500 py-8">
                    <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">No messages yet</p>
                    <p className="text-xs">Send a message to start the conversation</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {chatMessages.map((msg, idx) => (
                      <div
                        key={idx}
                        className={`flex flex-col ${
                          (msg.sender === 'doctor' && isDoctor) || 
                          (msg.sender === 'patient' && !isDoctor)
                            ? 'items-end'
                            : 'items-start'
                        }`}
                      >
                        <span className="text-xs text-slate-500 mb-1">
                          {msg.senderName} • {formatTimestamp(msg.timestamp)}
                        </span>
                        <div
                          className={`max-w-[85%] px-3 py-2 rounded-lg text-sm ${
                            (msg.sender === 'doctor' && isDoctor) || 
                            (msg.sender === 'patient' && !isDoctor)
                              ? 'bg-primary text-white'
                              : 'bg-slate-700 text-slate-200'
                          }`}
                        >
                          {msg.message}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>
              
              <div className="p-3 border-t border-slate-700">
                <form 
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSendMessage();
                  }}
                  className="flex gap-2"
                >
                  <Input
                    placeholder="Type a message..."
                    value={chatMessage}
                    onChange={(e) => setChatMessage(e.target.value)}
                    className="flex-1 bg-slate-700 border-slate-600 text-white placeholder:text-slate-400"
                  />
                  <Button 
                    type="submit" 
                    size="icon"
                    disabled={!chatMessage.trim()}
                  >
                    <Send className="h-4 w-4" />
                  </Button>
                </form>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};

export default VideoConsultationRoom;
