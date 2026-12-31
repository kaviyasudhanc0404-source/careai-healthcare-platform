import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api';
import { cn } from '@/lib/utils';
import { BRAND, BrandLoader } from '@/components/brand/Logo';
import LogoLink from '@/components/brand/LogoLink';
import Lights from '@/components/brand/Lights';
import { doctorName } from '@/components/doctors/doctor';
import {
  AlertTriangle, ArrowLeft, Clock, Maximize2, MessageSquare, Mic, MicOff, Minimize2, Monitor, PhoneOff, Send, Video, VideoOff, X, type IconType,
} from '@/components/icons';
import { EmptyState, PersonAvatar } from '@/components/kit';
import { confirmAction } from '@/components/kit/confirm';
import { to12h } from '@/components/patient/useBooking';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import ChatBubble from '@/components/visits/ChatBubble';
import { dayName } from '@/components/visits/visit';

// Jitsi types
interface JitsiApi {
  addListener: <T>(event: string, listener: (detail: T) => void) => void;
  executeCommand: (command: string) => void;
  dispose: () => void;
}

declare global {
  interface Window {
    JitsiMeetExternalAPI: new (domain: string, options: object) => JitsiApi;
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
  configOverwrite: Record<string, unknown>;
  interfaceConfigOverwrite: Record<string, unknown>;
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
  const jitsiApiRef = useRef<JitsiApi | null>(null);
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  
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
    } catch (err) {
      setError((err as Error).message || 'Failed to load video session');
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
    if (isChatOpen) chatEndRef.current?.scrollIntoView({ block: 'nearest' });
  }, [chatMessages.length, isChatOpen]);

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
          subject: `${BRAND} visit`,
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
        toast.success('You are in the call');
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
    } catch (err) {
      toast.error('The call did not open', { description: (err as Error).message || 'Check your connection and try again.' });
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
      // A reason would mark the visit as cancelled, so none is sent when the time simply ran out
      await apiFetch(`/api/video-consultation/end/${appointmentId}`, { method: 'POST', body: '{}' });
      toast.success(isAutoEnd ? 'The time for this visit is over' : 'Visit ended');
      // Navigate to summary or back
      navigate(`/video-consultation/summary/${appointmentId}`);
    } catch (err) {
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
    if (document.fullscreenElement) document.exitFullscreen();
    else jitsiContainerRef.current?.requestFullscreen?.();
  };

  // Also follows the Esc key, which leaves full screen without our button
  useEffect(() => {
    const follow = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', follow);
    return () => document.removeEventListener('fullscreenchange', follow);
  }, []);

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
    } catch (err) {
      toast.error('Message not sent', { description: (err as Error).message });
    }
  };

  // Leave without ending the visit; it can be opened again while time is left
  const handleExit = async (go: () => void) => {
    if (hasJoined && !(await confirmAction({ title: 'Leave this call?', text: 'You can come back while there is time left.', action: 'Leave call' }))) return;
    jitsiApiRef.current?.dispose();
    jitsiApiRef.current = null;
    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    go();
  };

  // Ending closes the visit for both people
  const finishVisit = async () => {
    if (await confirmAction({ title: 'End this visit?', text: 'It ends for both of you and cannot be opened again. To step out for a moment, use the back arrow.', action: 'End visit' })) handleEndCall(false);
  };

  const handleCancelConsultation = async () => {
    if (!(await confirmAction({ title: 'Cancel this visit?', text: 'You will need to book again to get a new time.', action: 'Cancel visit' }))) return;
    try {
      await apiFetch(`/api/appointments/${appointmentId}/cancel`, {
        method: 'PUT',
        body: JSON.stringify({ reason: 'Cancelled by user before joining' })
      });
      toast.success('Visit cancelled');
      navigate(-1);
    } catch (err) {
      toast.error('The visit was not cancelled', { description: (err as Error).message });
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

  if (isLoading) return <BrandLoader full label="Opening your visit" />;

  if (error || !session) {
    return <EmptyState icon={AlertTriangle} title="This call did not open" text={error || 'The visit was not found.'} action={<Button onClick={() => navigate(-1)}>Go back</Button>} className="min-h-[100dvh] justify-center" />;
  }

  const { appointment } = session;
  const other = isDoctor ? appointment.patientName : doctorName(appointment.doctor.user.name);

  return (
    <div className={cn('dark relative isolate flex h-[100dvh] flex-col text-foreground', hasJoined ? 'bg-ink' : 'aurora-stage')}>
      {!hasJoined && <Lights className="-z-10" />}
      <header className="flex h-16 shrink-0 items-center gap-3 px-3 sm:px-6">
        <Button variant="ghost" size="icon" onClick={() => handleExit(() => navigate(-1))} aria-label="Leave"><ArrowLeft /></Button>
        {/* Asks first during a call, like the back arrow */}
        <LogoLink className="max-sm:hidden" onClick={(e) => { e.preventDefault(); handleExit(() => navigate('/')); }} />
        {hasJoined && <p className="min-w-0 truncate font-semibold sm:ml-3">{other}</p>}
        {hasJoined && remainingTime !== null && (
          <p
            role="timer"
            className={cn('ml-auto flex items-center gap-2 rounded-full px-3.5 py-1.5 font-semibold tabular-nums',
              remainingTime <= 60 ? 'animate-pulse bg-ruby-500 text-[#fff]' : remainingTime <= 180 ? 'bg-honey-400 text-[#1c1300]' : 'bg-muted')}
          >
            <Clock className="h-4 w-4" />{formatTime(remainingTime)}
          </p>
        )}
      </header>

      <main className="flex min-h-0 flex-1 gap-3 px-3 sm:px-6">
        {!hasJoined && (
          <section className="m-auto flex w-full max-w-lg flex-col items-center py-6 text-center">
            <span className="relative flex">
              {canJoin && <span aria-hidden="true" className="absolute inset-0 animate-ping rounded-[34%] bg-spark/20 [animation-duration:2.4s]" />}
              <PersonAvatar name={other} className="relative h-32 w-32 text-4xl sm:h-40 sm:w-40" />
            </span>
            <h1 className="mt-8 text-4xl font-bold sm:text-5xl">{other}</h1>
            <p className="mt-3 text-lg text-ink-foreground/85">{dayName(appointment.preferredDate)}, {to12h(appointment.preferredTime)}. Up to {session.maxDuration} minutes.</p>
            <p className="mt-6 text-pretty">{canJoin ? 'The time starts when you enter. Your browser will ask for your camera and microphone.' : 'The call opens 5 minutes before the start.'}</p>
            <div className="mt-6 flex flex-wrap justify-center gap-2.5">
              {canJoin
                ? <Button variant="spark" size="lg" onClick={handleJoinCall} disabled={isJoining}><Video />{isJoining ? 'Joining' : 'Join the call'}</Button>
                : <Button variant="spark" size="lg" onClick={fetchSession}>Check again</Button>}
              <Button variant="ghost" size="lg" className="text-ink-foreground hover:bg-ink-foreground/10" onClick={handleCancelConsultation}>Cancel visit</Button>
            </div>
          </section>
        )}

        {/* The video service draws into this box */}
        <div ref={jitsiContainerRef} className={cn('min-w-0 flex-1 overflow-hidden rounded-panel bg-[#000]', !hasJoined && 'hidden')} />

        {hasJoined && isChatOpen && (
          <aside className="flex w-80 shrink-0 flex-col rounded-3xl border bg-card max-lg:fixed max-lg:inset-x-3 max-lg:bottom-24 max-lg:top-20 max-lg:z-10 max-lg:w-auto">
            <div className="flex items-center justify-between border-b py-2 pl-5 pr-2"><h2 className="font-semibold">Messages</h2><Button variant="ghost" size="icon" onClick={() => setIsChatOpen(false)} aria-label="Close messages"><X /></Button></div>
            <div className="flex-1 space-y-2.5 overflow-y-auto p-4" aria-live="polite">
              {chatMessages.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">Useful for medicine names and links.</p>}
              {chatMessages.map((message, index) => <ChatBubble key={index} mine={(message.sender === 'doctor') === isDoctor} name={message.senderName} text={message.message} at={message.timestamp} />)}
              <div ref={chatEndRef} />
            </div>
            <form onSubmit={(e) => { e.preventDefault(); handleSendMessage(); }} className="flex gap-2 border-t p-3">
              <Input value={chatMessage} onChange={(e) => setChatMessage(e.target.value)} aria-label="Message" placeholder="Write a message" />
              <Button type="submit" size="icon" className="h-12 w-12 shrink-0" disabled={!chatMessage.trim()} aria-label="Send"><Send /></Button>
            </form>
          </aside>
        )}
      </main>

      {hasJoined ? (
        <footer className="flex shrink-0 items-center justify-center gap-2 p-4 sm:gap-3">
          <Control icon={isMuted ? MicOff : Mic} label={isMuted ? 'Turn microphone on' : 'Turn microphone off'} off={isMuted} onClick={toggleMute} />
          <Control icon={isVideoOff ? VideoOff : Video} label={isVideoOff ? 'Turn camera on' : 'Turn camera off'} off={isVideoOff} onClick={toggleVideo} />
          <Control icon={Monitor} label={isScreenSharing ? 'Stop sharing screen' : 'Share screen'} on={isScreenSharing} onClick={toggleScreenShare} className="max-sm:hidden" />
          <Control icon={MessageSquare} label="Messages" on={isChatOpen} onClick={() => setIsChatOpen(!isChatOpen)} />
          <Control icon={isFullscreen ? Minimize2 : Maximize2} label="Full screen" on={isFullscreen} onClick={toggleFullscreen} className="max-sm:hidden" />
          <Button variant="destructive" className="ml-2 h-[3.25rem] px-6" onClick={finishVisit}><PhoneOff />End visit</Button>
        </footer>
      ) : <div className="h-6" />}
    </div>
  );
};

const Control: React.FC<{ icon: IconType; label: string; on?: boolean; off?: boolean; onClick: () => void; className?: string }> = ({ icon: Icon, label, on, off, onClick, className }) => (
  <button
    type="button" onClick={onClick} aria-label={label} title={label}
    className={cn('flex h-[3.25rem] w-[3.25rem] items-center justify-center rounded-tile transition-colors', on ? 'bg-spark text-spark-foreground' : off ? 'bg-foreground text-background' : 'bg-muted hover:bg-accent', className)}
  >
    <Icon className="h-6 w-6" />
  </button>
);

export default VideoConsultationRoom;
