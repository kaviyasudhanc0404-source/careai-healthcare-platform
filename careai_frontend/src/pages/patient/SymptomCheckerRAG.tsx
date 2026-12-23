import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import PatientSidebar from '@/components/patient/PatientSidebar';
import NotificationDropdown from '@/components/NotificationDropdown';
import BookingDialog from '@/components/patient/BookingDialog';
import {
  Send,
  Bot,
  User,
  Stethoscope,
  Camera,
  Sparkles,
  Info,
  Mic,
  MicOff,
  ArrowLeft,
  Plus,
  Trash2,
  MessageSquare,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  History,
  Edit2,
  Check,
  X,
  Star,
  CalendarPlus,
  UserCircle
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { API_BASE_URL, apiFetch, getAuthToken } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';

// Types
interface ChatSession {
  _id: string;
  title: string;
  updatedAt: string;
  createdAt: string;
}

interface Source {
  content: string;
  score: number;
}

interface Message {
  id: string;
  type: 'user' | 'ai';
  content: string;
  timestamp: Date;
  image?: string;
  sources?: Source[];
  suggestions?: string[];
  probableConditions?: string[];
  doctorRecommendations?: Array<{
    doctorId: string;
    userId: string;
    name: string;
    email?: string;
    specialization: string;
    experience: number;
    rating: number;
    fee: number;
    avatar?: string | null;
    bio?: string;
    education?: string;
    languages?: string[];
    consultationTypes?: string[];
    address?: string;
  }>;
  urgencyLevel?: 'low' | 'medium' | 'high';
  mode?: 'chat' | 'analysis';
}

// API Response types
interface SessionsResponse {
  sessions: ChatSession[];
}

interface SessionResponse {
  session: {
    _id: string;
    title: string;
    messages: Array<{
      role: 'user' | 'assistant';
      content: string;
      timestamp: string;
      sources?: Source[];
    }>;
  };
}

interface DoctorRecommendation {
  _id: string;
  userId?: string;
  doctorId?: string;
  name: string;
  specialization: string;
  experience: number;
  rating: number;
  fee: number;
  avatar?: string | null;
  bio?: string;
  education?: string;
  languages?: string[];
  consultationTypes?: string[];
  address?: string;
}

interface ChatResponse {
  response: string;
  sources?: Source[];
  patientContextUsed?: boolean;
  sessionId: string;
  sessionTitle: string;
  doctorRecommendations?: DoctorRecommendation[];
  detectedConditions?: string[];
}

// Helper function to format message content
const formatMessage = (text: string): string => {
  if (!text) return '';
  
  let formatted = text;
  
  // Format bold text (**text**)
  formatted = formatted.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  
  // Remove remaining single asterisks
  formatted = formatted.replace(/\*/g, '');
  
  // Format numbered lists with better spacing (1. 2. 3.)
  formatted = formatted.replace(/^(\d+)\.\s+/gm, '<br/>$1. ');
  
  // Format bullet points with better spacing
  formatted = formatted.replace(/^[-•]\s+/gm, '<br/>• ');
  
  // Add spacing after paragraphs (double line breaks)
  formatted = formatted.replace(/\n\n/g, '<br/><br/>');
  
  // Convert single line breaks to <br/>
  formatted = formatted.replace(/\n/g, '<br/>');
  
  // Clean up multiple consecutive <br/> tags
  formatted = formatted.replace(/(<br\/>){3,}/g, '<br/><br/>');
  
  return formatted;
};

const SymptomChecker: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const token = getAuthToken();
  
  // Chat sessions state
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(() => {
    // Restore last active session from localStorage
    return localStorage.getItem('careai_current_session_id');
  });
  const [isLoadingSessions, setIsLoadingSessions] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  
  // Messages state
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  
  // Voice state
  const [isListening, setIsListening] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const recognitionRef = useRef<any>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  // Booking dialog state
  const [isBookingOpen, setIsBookingOpen] = useState(false);
  const [selectedDoctor, setSelectedDoctor] = useState<any>(null);

  // Get welcome message
  const getWelcomeMessage = (): Message => ({
    id: 'welcome',
    type: 'ai',
    content: "Hello! I'm your AI health assistant powered by our medical knowledge base. I can provide personalized health insights based on your medical history. Ask me anything about wellness, conditions, or describe your symptoms for tailored guidance.",
    timestamp: new Date(),
    mode: 'chat'
  });

  // Fetch chat sessions
  const fetchSessions = useCallback(async () => {
    if (!user || !token) return;
    
    try {
      setIsLoadingSessions(true);
      const response = await apiFetch<SessionsResponse>('/api/rag/sessions');
      
      if (response.sessions) {
        setSessions(response.sessions);
      }
    } catch (error) {
      console.error('Error fetching sessions:', error);
    } finally {
      setIsLoadingSessions(false);
    }
  }, [user, token]);

  // Load session messages
  const loadSession = useCallback(async (sessionId: string) => {
    if (!user || !token) return;
    
    try {
      const response = await apiFetch<SessionResponse>(`/api/rag/sessions/${sessionId}`);
      
      if (response.session) {
        const loadedMessages: Message[] = response.session.messages.map((msg: any, index: number) => ({
          id: `${sessionId}-${index}`,
          type: msg.role === 'user' ? 'user' : 'ai',
          content: msg.content,
          timestamp: new Date(msg.timestamp),
          sources: msg.sources,
          doctorRecommendations: msg.doctorRecommendations?.map((doc: any) => ({
            doctorId: doc.doctorId || doc._id,
            userId: doc.userId || doc._id,
            name: doc.name,
            specialization: doc.specialization,
            experience: doc.experience,
            rating: doc.rating,
            fee: doc.fee,
            avatar: doc.avatar,
            bio: doc.bio,
            education: doc.education,
            languages: doc.languages,
            consultationTypes: doc.consultationTypes,
            address: doc.address
          })),
          probableConditions: msg.detectedConditions,
          mode: 'chat'
        }));
        
        setMessages(loadedMessages.length > 0 ? loadedMessages : [getWelcomeMessage()]);
        setCurrentSessionId(sessionId);
        // Persist to localStorage so it survives navigation
        localStorage.setItem('careai_current_session_id', sessionId);
      }
    } catch (error) {
      console.error('Error loading session:', error);
      // If session fails to load (e.g., deleted), clear localStorage and start fresh
      localStorage.removeItem('careai_current_session_id');
      setMessages([getWelcomeMessage()]);
      setCurrentSessionId(null);
    }
  }, [user, token]);

  // Create new chat session
  const createNewChat = useCallback(async () => {
    setMessages([getWelcomeMessage()]);
    setCurrentSessionId(null);
    localStorage.removeItem('careai_current_session_id');
    setInputMessage('');
    setSelectedImage(null);
    setImagePreview(null);
  }, []);

  // Delete session
  const deleteSession = useCallback(async (sessionId: string) => {
    if (!token) return;
    
    try {
      await apiFetch(`/api/rag/sessions/${sessionId}`, {
        method: 'DELETE'
      });
      
      setSessions(prev => prev.filter(s => s._id !== sessionId));
      
      if (currentSessionId === sessionId) {
        createNewChat();
      }
    } catch (error) {
      console.error('Error deleting session:', error);
    }
  }, [token, currentSessionId, createNewChat]);

  // Rename session
  const renameSession = useCallback(async (sessionId: string, newTitle: string) => {
    if (!token) {
      console.error('No token available');
      return;
    }
    
    if (!newTitle.trim()) {
      console.error('Title is empty');
      return;
    }
    
    try {
      
      await apiFetch(`/api/rag/sessions/${sessionId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ title: newTitle.trim() })
      });

      // Update local state
      setSessions(prev => prev.map(s => 
        s._id === sessionId ? { ...s, title: newTitle.trim() } : s
      ));
      
      // Clear editing state
      setEditingSessionId(null);
      setEditingTitle('');
      
    } catch (error) {
      console.error('Error renaming session:', error);
      alert('Failed to rename chat. Please try again.');
    }
  }, [token]);

  // Initial load - restore previous session or show welcome
  useEffect(() => {
    if (token) {
      fetchSessions();
      const savedSessionId = localStorage.getItem('careai_current_session_id');
      if (savedSessionId) {
        // Load the previous session
        loadSession(savedSessionId);
      } else {
        setMessages([getWelcomeMessage()]);
      }
    }
  }, [token, fetchSessions, loadSession]);

  // Scroll to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    // Only scroll if there are more than just the welcome message
    if (messages.length > 1) {
      scrollToBottom();
    }
  }, [messages]);

  // Voice recognition setup
  useEffect(() => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      setVoiceSupported(true);
      const SpeechRecognition = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = 'en-US';

      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setInputMessage(prev => prev + (prev ? ' ' : '') + transcript);
      };

      recognition.onerror = () => setIsListening(false);
      recognition.onend = () => setIsListening(false);

      recognitionRef.current = recognition;
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  // Send message with RAG
  const handleSendMessage = async () => {
    if (!inputMessage.trim() && !selectedImage) return;
    if (!token) return;

    let messageContent = inputMessage.trim();
    if (selectedImage && !messageContent) {
      messageContent = "I've uploaded an image for analysis.";
    } else if (selectedImage && messageContent) {
      messageContent += " (Image uploaded for additional analysis)";
    }

    const userMessage: Message = {
      id: Date.now().toString(),
      type: 'user',
      content: messageContent,
      timestamp: new Date(),
      ...(selectedImage && imagePreview && { image: imagePreview })
    };

    setMessages(prev => [...prev, userMessage]);
    setInputMessage('');
    setSelectedImage(null);
    setImagePreview(null);
    setIsTyping(true);

    try {
      // Call RAG endpoint
      const response = await apiFetch<ChatResponse>('/api/rag/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: messageContent,
          sessionId: currentSessionId
        })
      });

      const aiMessage: Message = {
        id: `ai-${Date.now()}`,
        type: 'ai',
        content: response.response,
        timestamp: new Date(),
        // Don't show sources in UI
        doctorRecommendations: response.doctorRecommendations?.map(doc => ({
          doctorId: doc.doctorId || doc._id,
          userId: doc.userId || doc._id,
          name: doc.name,
          specialization: doc.specialization,
          experience: doc.experience,
          rating: doc.rating,
          fee: doc.fee,
          avatar: doc.avatar,
          bio: doc.bio,
          education: doc.education,
          languages: doc.languages,
          consultationTypes: doc.consultationTypes,
          address: doc.address
        })),
        probableConditions: response.detectedConditions,
        mode: 'chat'
      };

      setMessages(prev => [...prev, aiMessage]);

      // Update session info and persist to localStorage
      if (response.sessionId) {
        setCurrentSessionId(response.sessionId);
        localStorage.setItem('careai_current_session_id', response.sessionId);
        
        // Refresh sessions list
        fetchSessions();
      }

      // Check if we should also do symptom analysis
      if (shouldRequestDoctorGuidance(messageContent)) {
        await performSymptomAnalysis(messageContent);
      }

    } catch (error) {
      console.error('Error sending message:', error);
      const errorMessage: Message = {
        id: `error-${Date.now()}`,
        type: 'ai',
        content: "I apologize, but I'm having trouble processing your request. Please try again or contact support if the issue persists.",
        timestamp: new Date(),
        mode: 'chat'
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsTyping(false);
    }
  };

  // Symptom analysis
  const performSymptomAnalysis = async (userMessage: string) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/chatbot/analyze-symptoms`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ symptoms: userMessage })
      });

      if (!response.ok) throw new Error('Analysis failed');

      const data = await response.json();
      
      const analysisMessage: Message = {
        id: `analysis-${Date.now()}`,
        type: 'ai',
        content: data.analysis || '',
        timestamp: new Date(),
        suggestions: getSuggestions(data.urgencyLevel),
        probableConditions: data.probableConditions || [],
        doctorRecommendations: data.doctorRecommendations || [],
        urgencyLevel: data.urgencyLevel || 'medium',
        mode: 'analysis'
      };

      setMessages(prev => [...prev, analysisMessage]);
    } catch (error) {
      console.error('Symptom analysis error:', error);
    }
  };

  const getSuggestions = (urgencyLevel: string): string[] => {
    if (urgencyLevel === 'high') {
      return [
        "⚠️ High urgency - Consider seeking medical attention soon",
        "Monitor your symptoms closely",
        "Have emergency contact information ready"
      ];
    } else if (urgencyLevel === 'medium') {
      return [
        "Schedule a consultation with a healthcare provider",
        "Monitor your symptoms over the next few days",
        "Stay hydrated and get adequate rest"
      ];
    }
    return [
      "Monitor your symptoms",
      "Maintain good self-care habits",
      "Consider consulting a doctor if symptoms persist"
    ];
  };

  const shouldRequestDoctorGuidance = (message: string): boolean => {
    const lower = message.toLowerCase();
    const medicalKeywords = [
      'pain', 'ache', 'fever', 'cough', 'rash', 'dizzy', 'nausea', 'bleeding',
      'swelling', 'itching', 'inflammation', 'headache', 'fatigue', 'weakness'
    ];
    const doctorKeywords = ['recommend doctor', 'find doctor', 'need doctor', 'specialist'];
    
    return doctorKeywords.some(k => lower.includes(k)) ||
           (medicalKeywords.some(k => lower.includes(k)) && message.split(/\s+/).length > 10);
  };

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setSelectedImage(file);
      const reader = new FileReader();
      reader.onload = (e) => setImagePreview(e.target?.result as string);
      reader.readAsDataURL(file);
    }
  };

  const handleVoiceInput = () => {
    if (!recognitionRef.current) return;
    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      recognitionRef.current.start();
      setIsListening(true);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const formatSessionDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    return date.toLocaleDateString();
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-teal-50/20 flex">
      <PatientSidebar />
      
      <motion.div 
        className="flex-1 ml-0 md:ml-64 flex relative"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3 }}
      >
        {/* Chat History Sidebar */}
        <AnimatePresence>
          {!sidebarCollapsed && (
            <motion.div
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.3, ease: 'easeInOut' }}
              className="absolute left-0 top-0 h-full bg-white border-r border-slate-200 shadow-lg z-20 overflow-hidden"
              style={{ width: '280px' }}
            >
              <div className="h-full flex flex-col">
              {/* Sidebar Header */}
              <div className="p-4 border-b border-slate-200 bg-gradient-to-r from-teal-500 to-blue-600">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-white">
                    <History className="h-5 w-5" />
                    <span className="font-semibold">Chat History</span>
                  </div>
                  <motion.button
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.9 }}
                    onClick={createNewChat}
                    className="p-2 rounded-lg bg-white/20 hover:bg-white/30 text-white transition-colors"
                    title="New Chat"
                  >
                    <Plus className="h-4 w-4" />
                  </motion.button>
                </div>
              </div>

              {/* Sessions List */}
              <ScrollArea className="flex-1" style={{ width: '100%' }}>
                <div className="p-2 space-y-1" style={{ width: '100%', maxWidth: '280px' }}>
                  {isLoadingSessions ? (
                    <div className="flex items-center justify-center py-8">
                      <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-teal-500" />
                    </div>
                  ) : sessions.length === 0 ? (
                    <div className="text-center py-8 px-4">
                      <MessageSquare className="h-12 w-12 text-slate-300 mx-auto mb-3" />
                      <p className="text-sm text-slate-500">No chat history yet</p>
                      <p className="text-xs text-slate-400 mt-1">Start a new conversation!</p>
                    </div>
                  ) : (
                    sessions.map((session) => (
                      <motion.div
                        key={session._id}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        style={{ width: '100%', maxWidth: '264px' }}
                        className={`group rounded-lg transition-all ${
                          currentSessionId === session._id
                            ? 'bg-teal-50 border border-teal-200'
                            : 'hover:bg-slate-50 border border-transparent'
                        }`}
                      >
                        {editingSessionId === session._id ? (
                          <div className="p-2 flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="text"
                              value={editingTitle}
                              onChange={(e) => setEditingTitle(e.target.value)}
                              className="flex-1 text-sm px-2 py-1 border border-teal-300 rounded focus:outline-none focus:ring-2 focus:ring-teal-500"
                              autoFocus
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && editingTitle.trim()) {
                                  e.preventDefault();
                                  renameSession(session._id, editingTitle);
                                } else if (e.key === 'Escape') {
                                  e.preventDefault();
                                  setEditingSessionId(null);
                                  setEditingTitle('');
                                }
                              }}
                              placeholder="Enter new title..."
                            />
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                if (editingTitle.trim()) {
                                  renameSession(session._id, editingTitle);
                                }
                              }}
                              className={`p-1 rounded flex-shrink-0 ${
                                editingTitle.trim() 
                                  ? 'text-teal-600 hover:bg-teal-100 cursor-pointer' 
                                  : 'text-gray-300 cursor-not-allowed'
                              }`}
                              title="Save"
                            >
                              <Check className="h-4 w-4" />
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingSessionId(null);
                                setEditingTitle('');
                              }}
                              className="p-1 text-slate-400 hover:bg-slate-100 rounded flex-shrink-0"
                              title="Cancel"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        ) : (
                          <div
                            className="p-2 cursor-pointer group/item"
                            style={{ width: '100%' }}
                          >
                            <div className="flex items-center justify-between gap-1" style={{ width: '100%' }}>
                              <div 
                                className="flex-1 min-w-0"
                                onClick={() => loadSession(session._id)}
                                style={{ overflow: 'hidden' }}
                              >
                                <p className="text-sm font-medium text-slate-700 truncate" style={{ maxWidth: '180px' }}>
                                  {session.title}
                                </p>
                                <p className="text-xs text-slate-400 mt-0.5 truncate" style={{ maxWidth: '180px' }}>
                                  {formatSessionDate(session.updatedAt)}
                                </p>
                              </div>
                              <div className="flex items-center gap-0.5 flex-shrink-0 opacity-0 group-hover/item:opacity-100 transition-opacity duration-150">
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setEditingSessionId(session._id);
                                    setEditingTitle(session.title);
                                  }}
                                  className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded transition-all"
                                  title="Rename"
                                >
                                  <Edit2 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (confirm('Delete this chat? This action cannot be undone.')) {
                                      deleteSession(session._id);
                                    }
                                  }}
                                  className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition-all"
                                  title="Delete"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        )}
                      </motion.div>
                    ))
                  )}
                </div>
              </ScrollArea>

              {/* RAG Status */}
              <div className="p-3 border-t border-slate-200 bg-slate-50">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <BookOpen className="h-4 w-4 text-teal-500" />
                  <span>RAG-Enhanced with Medical Knowledge</span>
                </div>
              </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Collapse Button */}
        <button
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          className="absolute left-0 top-1/2 -translate-y-1/2 z-30 bg-white border border-slate-200 rounded-r-full p-1.5 shadow-md hover:bg-slate-50 transition-all"
          style={{ 
            left: sidebarCollapsed ? '0px' : '280px',
            transition: 'left 0.3s ease-in-out'
          }}
        >
          {sidebarCollapsed ? (
            <ChevronRight className="h-4 w-4 text-slate-600" />
          ) : (
            <ChevronLeft className="h-4 w-4 text-slate-600" />
          )}
        </button>

        {/* Main Chat Area */}
        <div 
          className="flex-1 h-screen flex flex-col p-4 md:p-6 lg:p-8 transition-all duration-300"
          style={{
            marginLeft: sidebarCollapsed ? '0px' : '280px'
          }}
        >
          {/* Header */}
          <div className="flex items-center justify-between mb-4 flex-shrink-0">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate(-1)}
              className="-ml-2 hover:bg-slate-100"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back
            </Button>
            <NotificationDropdown />
          </div>
          
          {/* Chat Card */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex-1 flex flex-col min-h-0"
          >
            <Card className="flex flex-col h-full bg-gradient-to-b from-white to-slate-50/50 rounded-2xl shadow-2xl border-slate-200/60 overflow-hidden">
              {/* Header */}
              <CardHeader className="border-b border-slate-200/60 bg-white/80 backdrop-blur-sm px-6 py-5 flex-shrink-0">
                <div className="flex items-center gap-4">
                  <motion.div 
                    className="bg-gradient-to-br from-teal-500 to-blue-600 p-3 rounded-2xl shadow-lg"
                    whileHover={{ scale: 1.05, rotate: 6 }}
                  >
                    <Sparkles className="h-6 w-6 text-white" />
                  </motion.div>
                  <div className="flex-1">
                    <CardTitle className="text-2xl font-bold bg-gradient-to-r from-teal-600 to-blue-600 bg-clip-text text-transparent">
                      AI Health Assistant
                    </CardTitle>
                    <p className="text-sm text-slate-600 mt-1">
                      RAG-powered with your medical history for personalized insights
                    </p>
                  </div>
                  <Badge variant="outline" className="bg-teal-50 text-teal-700 border-teal-200">
                    <BookOpen className="h-3 w-3 mr-1" />
                    RAG Enabled
                  </Badge>
                </div>
              </CardHeader>

              {/* Messages Area */}
              <CardContent className="flex-1 overflow-y-auto p-6 space-y-6">
                {messages.length === 0 ? (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex flex-col items-center justify-center h-full text-center py-12"
                  >
                    <div className="bg-gradient-to-br from-teal-100 to-blue-100 p-6 rounded-3xl mb-4">
                      <Bot className="h-16 w-16 text-teal-600" />
                    </div>
                    <h3 className="text-xl font-semibold text-slate-700 mb-2">
                      Start a conversation 👇
                    </h3>
                    <p className="text-slate-500 text-sm max-w-md">
                      Ask health questions, describe symptoms, or get personalized wellness advice
                    </p>
                  </motion.div>
                ) : (
                  <AnimatePresence mode="popLayout">
                    {messages.map((message, index) => (
                      <motion.div
                        key={message.id}
                        initial={{ opacity: 0, x: message.type === 'user' ? 10 : -10, y: 10 }}
                        animate={{ opacity: 1, x: 0, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        transition={{ duration: 0.3, delay: index * 0.02 }}
                        className={`flex ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}
                      >
                        <div className={`flex items-start gap-3 max-w-[85%] md:max-w-[70%] ${
                          message.type === 'user' ? 'flex-row-reverse' : 'flex-row'
                        }`}>
                          {/* Avatar */}
                          <motion.div
                            whileHover={{ scale: 1.1 }}
                            className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center shadow-md ${
                              message.type === 'user'
                                ? 'bg-gradient-to-br from-teal-500 to-blue-600'
                                : 'bg-gradient-to-br from-slate-100 to-slate-200'
                            }`}
                          >
                            {message.type === 'user' ? (
                              <User className="h-5 w-5 text-white" />
                            ) : (
                              <Bot className="h-5 w-5 text-teal-600" />
                            )}
                          </motion.div>

                          {/* Message Content */}
                          <div className="flex flex-col gap-2">
                            <motion.div
                              whileHover={{ scale: 1.01 }}
                              className={`rounded-2xl px-4 py-3 shadow-sm ${
                                message.type === 'user'
                                  ? 'bg-gradient-to-br from-teal-500 to-blue-600 text-white'
                                  : 'bg-slate-100 text-slate-800'
                              }`}
                            >
                              {/* Urgency Badge */}
                              {message.mode === 'analysis' && message.urgencyLevel && (
                                <Badge 
                                  variant="outline" 
                                  className={`mb-2 text-xs font-medium ${
                                    message.urgencyLevel === 'high'
                                      ? 'border-red-400 text-red-700 bg-red-50'
                                      : message.urgencyLevel === 'medium'
                                        ? 'border-amber-400 text-amber-700 bg-amber-50'
                                        : 'border-emerald-400 text-emerald-700 bg-emerald-50'
                                  }`}
                                >
                                  Urgency: {message.urgencyLevel.toUpperCase()}
                                </Badge>
                              )}
                              
                              <div 
                                className="text-sm leading-7 space-y-3
                                  [&>br]:content-[''] [&>br]:block [&>br]:my-2
                                  [&_strong]:font-semibold [&_strong]:text-slate-900
                                  [&_p]:mb-3 [&_p]:leading-relaxed"
                                style={{
                                  whiteSpace: 'pre-line',
                                  wordBreak: 'break-word'
                                }}
                                dangerouslySetInnerHTML={{ __html: formatMessage(message.content) }}
                              />

                              {message.image && (
                                <img
                                  src={message.image}
                                  alt="Uploaded"
                                  className="mt-3 max-w-full h-auto rounded-xl border border-white/20"
                                />
                              )}
                            </motion.div>

                            {/* Timestamp */}
                            <span className={`text-xs text-slate-400 px-1 ${
                              message.type === 'user' ? 'text-right' : 'text-left'
                            }`}>
                              {message.timestamp.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                            </span>

                            {/* Sources hidden - only used internally for RAG */}

                            {/* Probable Conditions */}
                            {message.probableConditions && message.probableConditions.length > 0 && (
                              <motion.div
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="mt-2 bg-white rounded-xl p-3 shadow-sm border border-slate-200"
                              >
                                <p className="text-xs font-semibold text-slate-700 mb-2">Possible conditions:</p>
                                <div className="flex flex-wrap gap-2">
                                  {message.probableConditions.map((condition, idx) => (
                                    <Badge key={idx} variant="secondary" className="text-xs bg-teal-50 text-teal-700 border-teal-200">
                                      {condition}
                                    </Badge>
                                  ))}
                                </div>
                              </motion.div>
                            )}

                            {/* Suggestions */}
                            {message.suggestions && message.suggestions.length > 0 && (
                              <motion.div
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="mt-2 bg-white rounded-xl p-3 shadow-sm border border-slate-200"
                              >
                                <p className="text-xs font-semibold text-slate-700 mb-2">Recommendations:</p>
                                <div className="space-y-1.5">
                                  {message.suggestions.map((suggestion, idx) => (
                                    <div key={idx} className="flex items-start gap-2">
                                      <div className="w-1.5 h-1.5 bg-teal-500 rounded-full mt-1.5 flex-shrink-0" />
                                      <span className="text-xs text-slate-600">{suggestion}</span>
                                    </div>
                                  ))}
                                </div>
                              </motion.div>
                            )}

                            {/* Doctor Recommendations - Compact & Subtle UI */}
                            {message.doctorRecommendations && message.doctorRecommendations.length > 0 && (
                              <motion.div
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="mt-3 bg-slate-50/80 rounded-xl p-3 border border-slate-200/60"
                              >
                                <div className="flex items-center gap-2 mb-2.5">
                                  <Stethoscope className="h-4 w-4 text-teal-600" />
                                  <h3 className="text-sm font-semibold text-slate-700">
                                    Recommended Doctors
                                  </h3>
                                </div>
                                
                                <div className="space-y-2">
                                  {message.doctorRecommendations.map((doctor, idx) => (
                                    <motion.div 
                                      key={idx} 
                                      className="bg-white rounded-lg p-3 border border-slate-200/80 hover:border-teal-300/50 hover:shadow-sm transition-all duration-200"
                                      initial={{ opacity: 0, x: -10 }}
                                      animate={{ opacity: 1, x: 0 }}
                                      transition={{ delay: idx * 0.05 }}
                                    >
                                      <div className="flex items-center gap-3">
                                        {/* Compact Doctor Avatar */}
                                        <div className="relative flex-shrink-0">
                                          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-teal-100 to-blue-100 flex items-center justify-center overflow-hidden border-2 border-white shadow-sm">
                                            {doctor.avatar ? (
                                              <img src={doctor.avatar} alt={doctor.name} className="w-full h-full object-cover" />
                                            ) : (
                                              <span className="text-lg font-semibold text-teal-700">
                                                {doctor.name?.charAt(0)?.toUpperCase() || 'D'}
                                              </span>
                                            )}
                                          </div>
                                          {/* Compact Rating Badge */}
                                          <div className="absolute -bottom-0.5 -right-0.5 bg-amber-500 text-white text-[10px] font-semibold px-1.5 py-0.5 rounded-full shadow-sm flex items-center gap-0.5">
                                            <Star className="h-2.5 w-2.5 fill-current" />
                                            {doctor.rating?.toFixed(1) || '4.5'}
                                          </div>
                                        </div>
                                        
                                        {/* Compact Doctor Info & Actions */}
                                        <div className="flex-1 min-w-0">
                                          <h4 className="font-semibold text-slate-800 text-sm truncate leading-tight">
                                            {doctor.name}
                                          </h4>
                                          <p className="text-xs text-teal-600 mb-2">
                                            {doctor.specialization}
                                          </p>
                                          
                                          {/* Compact Action Buttons */}
                                          <div className="flex items-center gap-2">
                                            <Button
                                              size="sm"
                                              className="text-xs h-7 px-3 bg-teal-600 text-white hover:bg-teal-700 transition-colors"
                                              onClick={() => {
                                                setSelectedDoctor({
                                                  id: doctor.userId,
                                                  name: doctor.name,
                                                  specialization: doctor.specialization,
                                                  fee: `₹${doctor.fee}/consultation`,
                                                  consultationTypes: doctor.consultationTypes || []
                                                });
                                                setIsBookingOpen(true);
                                              }}
                                            >
                                              <CalendarPlus className="h-3 w-3 mr-1" />
                                              Book
                                            </Button>
                                            <Button
                                              variant="outline"
                                              size="sm"
                                              className="text-xs h-7 px-3 border-slate-300 text-slate-700 hover:bg-slate-50 transition-colors"
                                              onClick={() => navigate(`/patient/doctor-profile/${doctor.userId}`)}
                                            >
                                              <UserCircle className="h-3 w-3 mr-1" />
                                              Profile
                                            </Button>
                                          </div>
                                        </div>
                                      </div>
                                    </motion.div>
                                  ))}
                                </div>
                              </motion.div>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                )}

                {/* Typing Indicator */}
                {isTyping && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex justify-start"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-slate-100 to-slate-200 flex items-center justify-center shadow-md">
                        <Bot className="h-5 w-5 text-teal-600" />
                      </div>
                      <div className="bg-slate-100 rounded-2xl px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <div className="w-2 h-2 bg-teal-500 rounded-full animate-bounce" />
                          <div className="w-2 h-2 bg-teal-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }} />
                          <div className="w-2 h-2 bg-teal-500 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }} />
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                <div ref={messagesEndRef} />
              </CardContent>

              {/* Input Area */}
              <div className="border-t border-slate-200 bg-white/80 backdrop-blur-sm px-6 py-4 flex-shrink-0">
                {/* Image Preview */}
                <AnimatePresence>
                  {imagePreview && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="mb-3"
                    >
                      <div className="relative w-fit">
                        <img
                          src={imagePreview}
                          alt="Preview"
                          className="h-20 w-20 object-cover rounded-xl border-2 border-teal-200 shadow-md"
                        />
                        <button
                          onClick={() => {
                            setSelectedImage(null);
                            setImagePreview(null);
                          }}
                          className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-red-500 text-white flex items-center justify-center text-xs font-bold shadow-lg"
                        >
                          ×
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Input */}
                <div className="flex items-center gap-3 bg-white rounded-2xl shadow-lg px-4 py-2 border border-slate-200">
                  <textarea
                    placeholder="Describe your symptoms or ask a health question..."
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    onKeyPress={handleKeyPress}
                    disabled={isTyping}
                    rows={1}
                    className="flex-1 resize-none bg-transparent border-none focus:outline-none text-sm text-slate-700 placeholder:text-slate-400 py-2 max-h-32"
                  />
                  
                  <input
                    id="image-upload-rag"
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                  
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => document.getElementById('image-upload-rag')?.click()}
                    disabled={isTyping}
                    className="flex-shrink-0 w-10 h-10 rounded-full border border-slate-300 hover:border-teal-400 hover:bg-teal-50 flex items-center justify-center disabled:opacity-50"
                  >
                    <Camera className="h-5 w-5 text-slate-600" />
                  </motion.button>
                  
                  {voiceSupported && (
                    <motion.button
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={handleVoiceInput}
                      disabled={isTyping}
                      className={`flex-shrink-0 w-10 h-10 rounded-full border flex items-center justify-center disabled:opacity-50 ${
                        isListening
                          ? 'bg-red-500 border-red-600 animate-pulse'
                          : 'border-slate-300 hover:border-blue-400 hover:bg-blue-50'
                      }`}
                    >
                      {isListening ? (
                        <MicOff className="h-5 w-5 text-white" />
                      ) : (
                        <Mic className="h-5 w-5 text-slate-600" />
                      )}
                    </motion.button>
                  )}
                  
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={handleSendMessage}
                    disabled={(!inputMessage.trim() && !selectedImage) || isTyping}
                    className="flex-shrink-0 w-10 h-10 rounded-full bg-gradient-to-r from-teal-500 to-blue-600 hover:from-teal-600 hover:to-blue-700 flex items-center justify-center shadow-md disabled:opacity-50"
                  >
                    <Send className="h-5 w-5 text-white" />
                  </motion.button>
                </div>

                {/* Disclaimer */}
                <div className="mt-3 text-xs text-slate-500 bg-slate-50 rounded-xl p-3 flex gap-2 border border-slate-200">
                  <Info className="h-4 w-4 text-slate-400 flex-shrink-0 mt-0.5" />
                  <p>
                    This AI uses RAG (Retrieval-Augmented Generation) with medical knowledge and your health history for personalized insights. 
                    Always consult a healthcare provider for proper diagnosis.
                  </p>
                </div>
              </div>
            </Card>
          </motion.div>
        </div>
      </motion.div>
      
      {/* Booking Dialog */}
      {selectedDoctor && (
        <BookingDialog
          isOpen={isBookingOpen}
          onClose={() => {
            setIsBookingOpen(false);
            setSelectedDoctor(null);
          }}
          doctor={selectedDoctor}
        />
      )}
    </div>
  );
};

export default SymptomChecker;
