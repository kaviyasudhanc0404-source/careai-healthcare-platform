import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import DoctorSidebar from '@/components/doctor/DoctorSidebar';
import NotificationDropdown from '@/components/NotificationDropdown';
import {
  Send,
  Bot,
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
  Users,
  FileText,
  Activity,
  Brain
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { apiFetch, getAuthToken } from '@/lib/api';

// Types
interface ChatSession {
  _id: string;
  title: string;
  updatedAt: string;
  createdAt: string;
  sessionType: 'general' | 'patient-specific';
  patientId?: string;
}

interface Source {
  content: string;
  score: number;
}

interface PatientContext {
  patientId?: string;
  patientName?: string;
  age?: number;
  gender?: string;
  bloodGroup?: string;
  allergies?: string[];
  chronicConditions?: string[];
  currentMedications?: string[];
  pastDiagnoses?: string[];
}

interface ClinicalInsights {
  differentialDiagnosis?: string[];
  recommendedTests?: string[];
  treatmentSuggestions?: string[];
  urgencyLevel?: 'routine' | 'urgent' | 'emergency';
}

interface Message {
  id: string;
  type: 'user' | 'ai';
  content: string;
  timestamp: Date;
  image?: string;
  sources?: Source[];
  patientContext?: PatientContext;
  clinicalInsights?: ClinicalInsights;
  patientContextUsed?: boolean;
  mode?: 'chat' | 'clinical';
}

interface Patient {
  _id: string;
  name: string;
  email: string;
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
      patientContext?: PatientContext;
      differentialDiagnosis?: string[];
      recommendedTests?: string[];
      treatmentSuggestions?: string[];
      urgencyLevel?: 'routine' | 'urgent' | 'emergency';
    }>;
  };
}

interface ChatResponse {
  response: string;
  sources?: Source[];
  patientContextUsed?: boolean;
  sessionId: string;
  sessionTitle: string;
  clinicalInsights?: ClinicalInsights;
}

// Helper function to format message content
const formatMessage = (text: string): string => {
  if (!text) return '';
  
  let formatted = text;
  
  // Format bold text (**text**)
  formatted = formatted.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  
  // Remove remaining single asterisks
  formatted = formatted.replace(/\*/g, '');
  
  // Format numbered lists with better spacing
  formatted = formatted.replace(/^(\d+)\.\s+/gm, '<br/>$1. ');
  
  // Format bullet points with better spacing
  formatted = formatted.replace(/^[-•]\s+/gm, '<br/>• ');
  
  // Add spacing after paragraphs
  formatted = formatted.replace(/\n\n/g, '<br/><br/>');
  
  // Convert single line breaks to <br/>
  formatted = formatted.replace(/\n/g, '<br/>');
  
  // Clean up multiple consecutive <br/> tags
  formatted = formatted.replace(/(<br\/>){3,}/g, '<br/><br/>');
  
  return formatted;
};

const DoctorRAGClinicalAssistant: React.FC = () => {
  const navigate = useNavigate();
  
  // Chat sessions state
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(() => {
    return localStorage.getItem('careai_doctor_session_id');
  });
  const [isLoadingSessions, setIsLoadingSessions] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  
  // Patient selection state
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [showPatientSelector, setShowPatientSelector] = useState(false);
  const [isLoadingPatients, setIsLoadingPatients] = useState(false);
  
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
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Get auth token
  const token = getAuthToken();

  // Get welcome message
  const getWelcomeMessage = (): Message => ({
    id: 'welcome',
    type: 'ai',
    content: "Hello Doctor! I'm your AI clinical assistant powered by our medical knowledge base. I can provide evidence-based clinical decision support, differential diagnoses, and treatment recommendations. You can also select a patient to include their medical history in the analysis.",
    timestamp: new Date(),
    mode: 'clinical'
  });

  // Fetch chat sessions
  const fetchSessions = useCallback(async () => {
    if (!token) return;
    
    try {
      setIsLoadingSessions(true);
      const response = await apiFetch<SessionsResponse>('/api/doctor-rag/sessions');
      
      if (response.sessions) {
        setSessions(response.sessions);
      }
    } catch (error) {
      console.error('Error fetching sessions:', error);
    } finally {
      setIsLoadingSessions(false);
    }
  }, [token]);

  // Fetch patients list
  const fetchPatients = useCallback(async () => {
    if (!token) return;
    
    try {
      setIsLoadingPatients(true);
      const response = await apiFetch<{ patients: Patient[] }>('/api/doctor-rag/patients');
      if (response.patients) {
        setPatients(response.patients);
      }
    } catch (error) {
      console.error('Error fetching patients:', error);
    } finally {
      setIsLoadingPatients(false);
    }
  }, [token]);

  // Load session messages
  const loadSession = useCallback(async (sessionId: string) => {
    if (!token) return;
    
    try {
      const response = await apiFetch<SessionResponse>(`/api/doctor-rag/sessions/${sessionId}`);
      
      if (response.session) {
        const loadedMessages: Message[] = response.session.messages.map((msg: any, index: number) => ({
          id: `${sessionId}-${index}`,
          type: msg.role === 'user' ? 'user' : 'ai',
          content: msg.content,
          timestamp: new Date(msg.timestamp),
          sources: msg.sources,
          patientContext: msg.patientContext,
          clinicalInsights: {
            differentialDiagnosis: msg.differentialDiagnosis,
            recommendedTests: msg.recommendedTests,
            treatmentSuggestions: msg.treatmentSuggestions,
            urgencyLevel: msg.urgencyLevel
          },
          mode: 'clinical'
        }));
        
        setMessages(loadedMessages.length > 0 ? loadedMessages : [getWelcomeMessage()]);
        setCurrentSessionId(sessionId);
        localStorage.setItem('careai_doctor_session_id', sessionId);
      }
    } catch (error) {
      console.error('Error loading session:', error);
      localStorage.removeItem('careai_doctor_session_id');
      setMessages([getWelcomeMessage()]);
      setCurrentSessionId(null);
    }
  }, [token]);

  // Create new chat session
  const createNewChat = useCallback(() => {
    setMessages([getWelcomeMessage()]);
    setCurrentSessionId(null);
    setSelectedPatientId(null);
    localStorage.removeItem('careai_doctor_session_id');
    setInputMessage('');
    setSelectedImage(null);
    setImagePreview(null);
  }, []);

  // Delete session
  const deleteSession = useCallback(async (sessionId: string) => {
    if (!token) return;
    
    try {
      await apiFetch(`/api/doctor-rag/sessions/${sessionId}`, {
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
    if (!token || !newTitle.trim()) return;
    
    try {
      await apiFetch(`/api/doctor-rag/sessions/${sessionId}`, {
        method: 'PATCH',
        body: JSON.stringify({ title: newTitle.trim() })
      });
      
      setSessions(prev => prev.map(s => 
        s._id === sessionId ? { ...s, title: newTitle.trim() } : s
      ));
      setEditingSessionId(null);
      setEditingTitle('');
    } catch (error) {
      console.error('Error renaming session:', error);
    }
  }, [token]);

  // Initial load
  useEffect(() => {
    if (token) {
      fetchSessions();
      fetchPatients();
      const savedSessionId = localStorage.getItem('careai_doctor_session_id');
      if (savedSessionId) {
        loadSession(savedSessionId);
      } else {
        setMessages([getWelcomeMessage()]);
      }
    }
  }, [token, fetchSessions, fetchPatients, loadSession]);

  // Scroll to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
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

  // Toggle voice recognition
  const toggleVoiceInput = () => {
    if (!voiceSupported) return;

    if (isListening) {
      recognitionRef.current?.stop();
    } else {
      recognitionRef.current?.start();
      setIsListening(true);
    }
  };

  // Handle image selection
  const handleImageSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setSelectedImage(file);
      const reader = new FileReader();
      reader.onload = (e) => setImagePreview(e.target?.result as string);
      reader.readAsDataURL(file);
    }
  };

  // Send message
  const handleSendMessage = async () => {
    if (!inputMessage.trim() && !selectedImage) return;
    if (!token) return;

    let messageContent = inputMessage.trim();
    if (selectedImage && !messageContent) {
      messageContent = "Clinical image for analysis.";
    } else if (selectedImage && messageContent) {
      messageContent += " (Clinical image attached)";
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
      const response = await apiFetch<ChatResponse>('/api/doctor-rag/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: messageContent,
          sessionId: currentSessionId,
          patientId: selectedPatientId
        })
      });

      const aiMessage: Message = {
        id: (Date.now() + 1).toString(),
        type: 'ai',
        content: response.response,
        timestamp: new Date(),
        sources: response.sources,
        clinicalInsights: response.clinicalInsights,
        patientContextUsed: response.patientContextUsed,
        mode: 'clinical'
      };

      setMessages(prev => [...prev, aiMessage]);

      // Update session info
      if (response.sessionId && response.sessionId !== currentSessionId) {
        setCurrentSessionId(response.sessionId);
        localStorage.setItem('careai_doctor_session_id', response.sessionId);
        fetchSessions();
      }

    } catch (error) {
      console.error('Error sending message:', error);
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        type: 'ai',
        content: "I apologize, but I encountered an error processing your clinical query. Please try again.",
        timestamp: new Date(),
        mode: 'clinical'
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsTyping(false);
    }
  };

  // Format session date
  const formatSessionDate = (dateString: string): string => {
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
      <DoctorSidebar />
      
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
                <div className="p-4 border-b border-slate-200 bg-gradient-to-r from-blue-600 to-teal-500">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-white">
                      <History className="h-5 w-5" />
                      <span className="font-semibold">Clinical History</span>
                    </div>
                    <motion.button
                      whileHover={{ scale: 1.1 }}
                      whileTap={{ scale: 0.9 }}
                      onClick={createNewChat}
                      className="p-2 rounded-lg bg-white/20 hover:bg-white/30 text-white transition-colors"
                      title="New Case"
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
                        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500" />
                      </div>
                    ) : sessions.length === 0 ? (
                      <div className="text-center py-8 px-4">
                        <MessageSquare className="h-12 w-12 text-slate-300 mx-auto mb-3" />
                        <p className="text-sm text-slate-500">No clinical cases yet</p>
                        <p className="text-xs text-slate-400 mt-1">Start a new clinical consultation!</p>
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
                              ? 'bg-blue-50 border border-blue-200'
                              : 'hover:bg-slate-50 border border-transparent'
                          }`}
                        >
                          {editingSessionId === session._id ? (
                            <div className="p-2 flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                              <input
                                type="text"
                                value={editingTitle}
                                onChange={(e) => setEditingTitle(e.target.value)}
                                className="flex-1 text-sm px-2 py-1 border border-blue-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                                autoFocus
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' && editingTitle.trim()) {
                                    renameSession(session._id, editingTitle);
                                  } else if (e.key === 'Escape') {
                                    setEditingSessionId(null);
                                    setEditingTitle('');
                                  }
                                }}
                              />
                              <button
                                onClick={() => editingTitle.trim() && renameSession(session._id, editingTitle)}
                                className="p-1 text-blue-600 hover:bg-blue-100 rounded"
                              >
                                <Check className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => {
                                  setEditingSessionId(null);
                                  setEditingTitle('');
                                }}
                                className="p-1 text-slate-400 hover:bg-slate-100 rounded"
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
                                  <div className="flex items-center gap-1">
                                    {session.sessionType === 'patient-specific' && (
                                      <Users className="h-3 w-3 text-blue-500 flex-shrink-0" />
                                    )}
                                    <p className="text-sm font-medium text-slate-700 truncate" style={{ maxWidth: '160px' }}>
                                      {session.title}
                                    </p>
                                  </div>
                                  <p className="text-xs text-slate-400 mt-0.5 truncate">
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
                                      if (confirm('Delete this clinical case?')) {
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
                    <Brain className="h-4 w-4 text-blue-500" />
                    <span>RAG Clinical Decision Support</span>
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
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <Button 
                variant="ghost" 
                size="sm"
                onClick={() => navigate('/doctor/dashboard')}
                className="text-slate-600 hover:text-slate-800"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back
              </Button>
            </div>
            <NotificationDropdown />
          </div>

          {/* Main Card */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex-1 flex flex-col min-h-0"
          >
            <Card className="flex flex-col h-full bg-gradient-to-b from-white to-slate-50/50 rounded-2xl shadow-2xl border-slate-200/60 overflow-hidden">
              {/* Header */}
              <div className="border-b border-slate-200/60 bg-white/80 backdrop-blur-sm px-6 py-5 flex-shrink-0">
                <div className="flex items-center gap-4">
                  <motion.div 
                    className="bg-gradient-to-br from-blue-500 to-teal-600 p-3 rounded-2xl shadow-lg"
                    whileHover={{ scale: 1.05, rotate: 6 }}
                  >
                    <Sparkles className="h-6 w-6 text-white" />
                  </motion.div>
                  <div className="flex-1">
                    <h2 className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-teal-600 bg-clip-text text-transparent">
                      Clinical AI Assistant
                    </h2>
                    <p className="text-sm text-slate-600 mt-1">
                      RAG-powered clinical decision support with patient context
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {/* Patient Selector */}
                    <div className="relative">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setShowPatientSelector(!showPatientSelector)}
                        className={`border-blue-200 hover:bg-blue-50 ${selectedPatientId ? 'bg-blue-50 text-blue-700' : 'text-blue-600'}`}
                      >
                        <Users className="h-4 w-4 mr-2" />
                        {selectedPatientId 
                          ? patients.find(p => p._id === selectedPatientId)?.name || 'Patient Selected'
                          : 'Select Patient'}
                      </Button>
                      {showPatientSelector && (
                        <div className="absolute right-0 top-full mt-2 w-72 bg-white rounded-xl shadow-xl border border-slate-200 z-50 max-h-80 overflow-hidden">
                          <div className="p-3 border-b border-slate-100 bg-gradient-to-r from-blue-50 to-teal-50">
                            <p className="text-xs text-slate-600 font-semibold">Select patient for medical history context</p>
                          </div>
                          <div className="max-h-64 overflow-y-auto">
                            <div
                              onClick={() => {
                                setSelectedPatientId(null);
                                setShowPatientSelector(false);
                              }}
                              className={`p-3 cursor-pointer hover:bg-slate-50 transition-colors ${!selectedPatientId ? 'bg-blue-50 border-l-2 border-blue-500' : ''}`}
                            >
                              <p className="text-sm font-medium text-slate-700">No Patient (General Query)</p>
                              <p className="text-xs text-slate-400 mt-0.5">Clinical query without patient context</p>
                            </div>
                            {isLoadingPatients ? (
                              <div className="p-6 flex items-center justify-center">
                                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500" />
                              </div>
                            ) : patients.length === 0 ? (
                              <div className="p-4 text-center">
                                <Users className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                                <p className="text-sm text-slate-500">No patients yet</p>
                                <p className="text-xs text-slate-400 mt-1">Patients with appointments will appear here</p>
                              </div>
                            ) : (
                              patients.map(patient => (
                                <div
                                  key={patient._id}
                                  onClick={() => {
                                    setSelectedPatientId(patient._id);
                                    setShowPatientSelector(false);
                                  }}
                                  className={`p-3 cursor-pointer hover:bg-slate-50 border-t border-slate-100 transition-colors ${
                                    selectedPatientId === patient._id ? 'bg-blue-50 border-l-2 border-blue-500' : ''
                                  }`}
                                >
                                  <div className="flex items-center gap-3">
                                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-100 to-teal-100 flex items-center justify-center">
                                      <span className="text-sm font-semibold text-blue-700">
                                        {patient.name?.charAt(0)?.toUpperCase() || 'P'}
                                      </span>
                                    </div>
                                    <div>
                                      <p className="text-sm font-medium text-slate-700">{patient.name}</p>
                                      <p className="text-xs text-slate-400">{patient.email}</p>
                                    </div>
                                  </div>
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                    <Badge variant="outline" className="bg-blue-50 text-blue-600 border-blue-200">
                      <BookOpen className="h-3 w-3 mr-1" />
                      RAG Enabled
                    </Badge>
                  </div>
                </div>
              </div>

              {/* Selected Patient Context Banner */}
              {selectedPatientId && (
                <div className="mx-6 mt-2 mb-0 p-3 bg-gradient-to-r from-blue-50 to-teal-50 rounded-lg border border-blue-200/50">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-teal-500 flex items-center justify-center">
                        <Users className="h-4 w-4 text-white" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-slate-700">
                          Patient Context: {patients.find(p => p._id === selectedPatientId)?.name}
                        </p>
                        <p className="text-xs text-slate-500">Medical history will be included in AI analysis</p>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedPatientId(null)}
                      className="text-slate-400 hover:text-slate-600 h-8 w-8 p-0"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}

            {/* Messages Area */}
            <CardContent className="flex-1 overflow-y-auto p-6 space-y-6">
              {messages.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex flex-col items-center justify-center h-full text-center py-12"
                >
                  <div className="bg-gradient-to-br from-blue-100 to-teal-100 p-6 rounded-3xl mb-4">
                    <Bot className="h-16 w-16 text-blue-600" />
                  </div>
                  <h3 className="text-xl font-semibold text-slate-700 mb-2">
                    Start a clinical consultation 👇
                  </h3>
                  <p className="text-slate-500 text-sm max-w-md">
                    Describe symptoms, get differential diagnoses, or request treatment recommendations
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
                              ? 'bg-gradient-to-br from-blue-500 to-teal-600'
                              : 'bg-gradient-to-br from-slate-100 to-slate-200'
                          }`}
                        >
                          {message.type === 'user' ? (
                            <Stethoscope className="h-5 w-5 text-white" />
                          ) : (
                            <Bot className="h-5 w-5 text-blue-600" />
                          )}
                        </motion.div>

                        {/* Message Content */}
                        <div className="flex flex-col gap-2">
                          <motion.div
                            whileHover={{ scale: 1.01 }}
                            className={`rounded-2xl px-4 py-3 shadow-sm ${
                              message.type === 'user'
                                ? 'bg-gradient-to-br from-blue-500 to-teal-600 text-white'
                                : 'bg-slate-100 text-slate-800'
                            }`}
                          >
                            {/* Urgency Badge for AI messages */}
                            {message.type === 'ai' && message.clinicalInsights?.urgencyLevel && (
                              <Badge 
                                variant="outline" 
                                className={`mb-2 text-xs font-medium ${
                                  message.clinicalInsights.urgencyLevel === 'emergency'
                                    ? 'border-red-400 text-red-700 bg-red-50'
                                    : message.clinicalInsights.urgencyLevel === 'urgent'
                                      ? 'border-amber-400 text-amber-700 bg-amber-50'
                                      : 'border-emerald-400 text-emerald-700 bg-emerald-50'
                                }`}
                              >
                                <Activity className="h-3 w-3 mr-1" />
                                Urgency: {message.clinicalInsights.urgencyLevel.toUpperCase()}
                              </Badge>
                            )}
                            
                            {/* Patient Context Used Indicator */}
                            {message.type === 'ai' && message.patientContextUsed && (
                              <Badge 
                                variant="outline" 
                                className="mb-2 ml-1 text-xs font-medium border-blue-400 text-blue-700 bg-blue-50"
                              >
                                <Users className="h-3 w-3 mr-1" />
                                Patient History Included
                              </Badge>
                            )}
                            
                            {/* Image if present */}
                            {message.image && (
                              <img
                                src={message.image}
                                alt="Clinical Image"
                                className="mt-2 max-w-full h-auto rounded-xl border border-white/20 mb-3"
                              />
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
                          </motion.div>

                          {/* Timestamp */}
                          <span className={`text-xs text-slate-400 px-1 ${
                            message.type === 'user' ? 'text-right' : 'text-left'
                          }`}>
                            {message.timestamp.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                          </span>

                          {/* Sources - Clinical References */}
                          {message.sources && message.sources.length > 0 && (
                            <motion.div
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              className="mt-2 bg-white rounded-xl p-3 shadow-sm border border-slate-200"
                            >
                              <p className="text-xs font-semibold text-slate-700 mb-2 flex items-center gap-1">
                                <FileText className="h-3 w-3 text-blue-500" />
                                Clinical References
                              </p>
                              <div className="space-y-1.5">
                                {message.sources.slice(0, 2).map((source, idx) => (
                                  <div key={idx} className="flex items-start gap-2">
                                    <div className="w-1.5 h-1.5 bg-blue-500 rounded-full mt-1.5 flex-shrink-0" />
                                    <span className="text-xs text-slate-600 italic">
                                      "{source.content.substring(0, 120)}..."
                                    </span>
                                  </div>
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
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex items-start gap-3"
                >
                  <div className="flex-shrink-0 w-10 h-10 rounded-full bg-gradient-to-br from-slate-100 to-slate-200 flex items-center justify-center shadow-md">
                    <Bot className="h-5 w-5 text-blue-600" />
                  </div>
                  <div className="bg-slate-100 rounded-2xl px-4 py-3 shadow-sm">
                    <div className="flex gap-1.5">
                      <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                      <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                      <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                    </div>
                  </div>
                </motion.div>
              )}

              <div ref={messagesEndRef} />
            </CardContent>

            {/* Input Area */}
            <div className="p-4 border-t border-slate-100 bg-slate-50/50">
              {/* Image Preview */}
              <AnimatePresence>
                {imagePreview && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    className="mb-3 max-w-4xl mx-auto"
                  >
                    <div className="relative inline-block">
                      <img 
                        src={imagePreview} 
                        alt="Preview" 
                        className="h-20 w-20 object-cover rounded-xl border-2 border-blue-200 shadow-md"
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

              <div className="max-w-4xl mx-auto">
                <div className="flex items-center gap-3 bg-white rounded-2xl shadow-lg px-4 py-2 border border-slate-200">
                  <textarea
                    placeholder="Describe patient symptoms or case details..."
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && !e.shiftKey && handleSendMessage()}
                    disabled={isTyping}
                    rows={1}
                    className="flex-1 resize-none bg-transparent border-none focus:outline-none text-sm text-slate-700 placeholder:text-slate-400 py-2 max-h-32"
                  />
                  
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleImageSelect}
                    className="hidden"
                  />
                  
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isTyping}
                    className="flex-shrink-0 w-10 h-10 rounded-full border border-slate-300 hover:border-blue-400 hover:bg-blue-50 flex items-center justify-center disabled:opacity-50"
                  >
                    <Camera className="h-5 w-5 text-slate-600" />
                  </motion.button>
                  
                  {voiceSupported && (
                    <motion.button
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={toggleVoiceInput}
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
                    className="flex-shrink-0 w-10 h-10 rounded-full bg-gradient-to-r from-blue-500 to-teal-500 hover:from-blue-600 hover:to-teal-600 flex items-center justify-center shadow-md disabled:opacity-50"
                  >
                    <Send className="h-5 w-5 text-white" />
                  </motion.button>
                </div>
              </div>

              {/* Disclaimer */}
              <div className="mt-3 flex items-start gap-2 text-xs text-slate-500 max-w-4xl mx-auto">
                <Info className="h-4 w-4 flex-shrink-0 mt-0.5" />
                <p>
                  This clinical AI assistant provides general medical information and differential diagnoses for educational purposes. 
                  Always use your clinical judgment and follow established medical protocols. This tool is not a substitute for 
                  professional medical decision-making or consultation with specialists.
                </p>
              </div>
            </div>
          </Card>
          </motion.div>
        </div>
      </motion.div>
    </div>
  );
};

export default DoctorRAGClinicalAssistant;
