import React, { useState, useEffect, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { Send, Loader2, MessageCircle, CheckCheck, Clock } from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';

interface Message {
  _id: string;
  sender: {
    _id: string;
    name: string;
    avatar?: string;
  };
  senderRole: 'patient' | 'doctor';
  content: string;
  createdAt: string;
  read: boolean;
}

interface AppointmentChatProps {
  isOpen: boolean;
  onClose: () => void;
  appointmentId: string;
  doctorName?: string;
  patientName?: string;
}

const AppointmentChat: React.FC<AppointmentChatProps> = ({
  isOpen,
  onClose,
  appointmentId,
  doctorName,
  patientName
}) => {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [isOtherPartyOnline, setIsOtherPartyOnline] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen && appointmentId) {
      fetchMessages();
      checkOnlineStatus();
      // Poll for new messages every 5 seconds
      const interval = setInterval(() => {
        fetchMessages();
        checkOnlineStatus();
      }, 5000);
      return () => clearInterval(interval);
    }
  }, [isOpen, appointmentId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const checkOnlineStatus = async () => {
    try {
      // Check if the other party has recent activity (within last 2 minutes)
      const response = await apiFetch<{ messages: Message[] }>(
        `/api/messages/appointment/${appointmentId}`
      );
      
      if (response.messages && response.messages.length > 0) {
        const lastMessage = response.messages[response.messages.length - 1];
        const lastMessageTime = new Date(lastMessage.createdAt).getTime();
        const now = new Date().getTime();
        const twoMinutes = 2 * 60 * 1000;
        
        // Consider online if last message was sent in the last 2 minutes by the other party
        const isOnline = (now - lastMessageTime < twoMinutes) && !isMyMessage(lastMessage);
        setIsOtherPartyOnline(isOnline);
      }
    } catch (error) {
      console.error('Error checking online status:', error);
      setIsOtherPartyOnline(false);
    }
  };

  const fetchMessages = async () => {
    try {
      setLoading(true);
      const response = await apiFetch<{ messages: Message[] }>(
        `/api/messages/appointment/${appointmentId}`
      );
      setMessages(response.messages || []);
      
      // Mark messages as read
      if (response.messages && response.messages.length > 0) {
        await apiFetch(`/api/messages/appointment/${appointmentId}/read`, {
          method: 'PUT'
        }).catch(() => {}); // Silent fail
      }
    } catch (error) {
      console.error('Error fetching messages:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!newMessage.trim() || sending) return;

    const messageContent = newMessage.trim();
    setNewMessage('');
    setSending(true);

    try {
      const response = await apiFetch<{ message: Message }>(
        `/api/messages/appointment/${appointmentId}`,
        {
          method: 'POST',
          body: JSON.stringify({ content: messageContent })
        }
      );
      
      setMessages(prev => [...prev, response.message]);
      scrollToBottom();
    } catch (error) {
      toast.error('Failed to send message');
      setNewMessage(messageContent); // Restore message on error
    } finally {
      setSending(false);
    }
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = (now.getTime() - date.getTime()) / (1000 * 60 * 60);

    if (diffInHours < 24) {
      return date.toLocaleTimeString('en-US', { 
        hour: 'numeric', 
        minute: '2-digit',
        hour12: true 
      });
    } else {
      return date.toLocaleDateString('en-US', { 
        month: 'short', 
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      });
    }
  };

  const isMyMessage = (message: Message) => {
    return message.sender._id === user?.id;
  };

  const otherPartyName = user?.role === 'doctor' ? patientName : doctorName;
  const otherPartyInitial = otherPartyName?.charAt(0).toUpperCase() || 'U';

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[650px] max-w-[95vw] h-[700px] max-h-[90vh] flex flex-col p-0 gap-0 bg-gradient-to-b from-white to-slate-50 overflow-hidden">
        {/* Enhanced Header with Avatar and Status */}
        <div className="relative flex-shrink-0">
          <div className="absolute inset-0 bg-gradient-to-r from-primary/10 via-primary/5 to-transparent" />
          <DialogHeader className="relative px-4 sm:px-6 py-4 sm:py-5 border-b border-slate-200/80 backdrop-blur-sm">
            <div className="flex items-center gap-3 sm:gap-4">
              <div className="relative flex-shrink-0">
                <Avatar className="h-10 w-10 sm:h-12 sm:w-12 border-2 border-white shadow-md">
                  <AvatarImage src="" />
                  <AvatarFallback className="bg-gradient-to-br from-primary to-primary/70 text-white font-semibold text-base sm:text-lg">
                    {otherPartyInitial}
                  </AvatarFallback>
                </Avatar>
                {isOtherPartyOnline && (
                  <div className="absolute -bottom-0.5 -right-0.5 sm:-bottom-1 sm:-right-1 w-3 h-3 sm:w-4 sm:h-4 bg-green-500 border-2 border-white rounded-full" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <DialogTitle className="text-base sm:text-xl font-bold bg-gradient-to-r from-slate-900 to-slate-600 bg-clip-text text-transparent truncate">
                  {otherPartyName || 'User'}
                </DialogTitle>
                {isOtherPartyOnline && (
                  <p className="text-xs text-slate-500 font-medium flex items-center gap-1.5 mt-0.5">
                    <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                    Active now
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <div className="px-2 sm:px-3 py-1 sm:py-1.5 bg-primary/10 rounded-full">
                  <MessageCircle className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-primary" />
                </div>
              </div>
            </div>
          </DialogHeader>
        </div>

        {/* Messages Area with Enhanced Design */}
        <ScrollArea className="flex-1 px-4 sm:px-6 py-4 sm:py-6 bg-gradient-to-b from-transparent to-slate-50/50">
          {loading && messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full space-y-4">
              <div className="relative">
                <div className="absolute inset-0 bg-primary/20 blur-xl rounded-full animate-pulse" />
                <Loader2 className="h-8 w-8 sm:h-10 sm:w-10 animate-spin text-primary relative z-10" />
              </div>
              <p className="text-xs sm:text-sm text-slate-500 font-medium">Loading conversation...</p>
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full space-y-4 px-4">
              <div className="relative p-4 sm:p-6 bg-gradient-to-br from-primary/10 to-primary/5 rounded-full">
                <MessageCircle className="h-10 w-10 sm:h-12 sm:w-12 text-primary" />
              </div>
              <div className="text-center space-y-2">
                <p className="text-sm sm:text-base font-semibold text-slate-900">No messages yet</p>
                <p className="text-xs sm:text-sm text-slate-500">Start the conversation by sending a message!</p>
              </div>
            </div>
          ) : (
            <div className="space-y-3 sm:space-y-4">
              <AnimatePresence initial={false}>
                {messages.map((message, index) => {
                  const isMine = isMyMessage(message);
                  const showAvatar = index === 0 || messages[index - 1]?.sender._id !== message.sender._id;
                  
                  return (
                    <motion.div
                      key={message._id}
                      initial={{ opacity: 0, y: 20, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      transition={{ type: "spring", duration: 0.4, bounce: 0.3 }}
                      className={`flex items-end gap-1.5 sm:gap-2 ${isMine ? 'justify-end' : 'justify-start'}`}
                    >
                      {!isMine && (
                        <Avatar className={`h-6 w-6 sm:h-8 sm:w-8 border-2 border-white shadow-sm flex-shrink-0 ${showAvatar ? 'opacity-100' : 'opacity-0'}`}>
                          <AvatarFallback className="bg-gradient-to-br from-slate-400 to-slate-500 text-white text-xs">
                            {message.sender.name?.charAt(0) || 'U'}
                          </AvatarFallback>
                        </Avatar>
                      )}
                      
                      <div className={`flex flex-col ${isMine ? 'items-end' : 'items-start'} max-w-[80%] sm:max-w-[75%]`}>
                        <motion.div
                          whileHover={{ scale: 1.02 }}
                          transition={{ type: "spring", stiffness: 400 }}
                          className={`relative group ${
                            isMine
                              ? 'bg-gradient-to-br from-primary to-primary/90 text-white rounded-2xl rounded-br-md'
                              : 'bg-white text-slate-900 rounded-2xl rounded-bl-md border border-slate-200 shadow-sm'
                          } px-3 sm:px-4 py-2 sm:py-3`}
                        >
                          {/* Message Content */}
                          <p className={`text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words ${
                            isMine ? 'text-white' : 'text-slate-900'
                          }`}>
                            {message.content}
                          </p>
                          
                          {/* Timestamp and Status */}
                          <div className={`flex items-center gap-1 sm:gap-1.5 mt-1 sm:mt-1.5 ${
                            isMine ? 'justify-end' : 'justify-start'
                          }`}>
                            <p className={`text-[10px] sm:text-xs font-medium ${
                              isMine ? 'text-white/70' : 'text-slate-400'
                            }`}>
                              {formatTime(message.createdAt)}
                            </p>
                            {isMine && (
                              <CheckCheck className={`h-3 w-3 sm:h-3.5 sm:w-3.5 ${
                                message.read ? 'text-blue-200' : 'text-white/50'
                              }`} />
                            )}
                          </div>

                          {/* Decorative tail */}
                          <div className={`absolute bottom-0 ${
                            isMine ? '-right-1' : '-left-1'
                          }`}>
                            <div className={`w-2 h-2 sm:w-3 sm:h-3 ${
                              isMine 
                                ? 'bg-gradient-to-br from-primary to-primary/90' 
                                : 'bg-white border-l border-b border-slate-200'
                            } transform rotate-45`} />
                          </div>
                        </motion.div>
                      </div>

                      {isMine && (
                        <Avatar className={`h-6 w-6 sm:h-8 sm:w-8 border-2 border-white shadow-sm flex-shrink-0 ${showAvatar ? 'opacity-100' : 'opacity-0'}`}>
                          <AvatarFallback className="bg-gradient-to-br from-primary to-primary/70 text-white text-xs font-semibold">
                            {user?.name?.charAt(0) || 'Y'}
                          </AvatarFallback>
                        </Avatar>
                      )}
                    </motion.div>
                  );
                })}
              </AnimatePresence>
              <div ref={messagesEndRef} />
            </div>
          )}
        </ScrollArea>

        {/* Enhanced Input Area */}
        <div className="relative flex-shrink-0">
          <div className="absolute inset-0 bg-gradient-to-t from-white to-transparent pointer-events-none" />
          <form onSubmit={handleSendMessage} className="relative border-t border-slate-200 bg-white px-4 sm:px-6 py-3 sm:py-4">
            <div className="flex items-end gap-2 sm:gap-3">
              <div className="flex-1 relative">
                <Input
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="Type your message..."
                  disabled={sending}
                  className="h-11 sm:h-12 pl-3 sm:pl-4 pr-3 sm:pr-4 rounded-xl border-2 border-slate-200 focus:border-primary transition-all bg-slate-50 focus:bg-white text-sm resize-none placeholder:text-slate-400"
                  style={{ minHeight: '44px', maxHeight: '120px' }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSendMessage(e);
                    }
                  }}
                />
                {newMessage.trim() && !sending && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 hidden sm:block"
                  >
                    <div className="text-xs text-slate-400 font-medium">
                      Enter ↵
                    </div>
                  </motion.div>
                )}
              </div>
              
              <Button 
                type="submit" 
                disabled={!newMessage.trim() || sending}
                className="h-11 w-11 sm:h-12 sm:w-12 rounded-full bg-gradient-to-br from-primary to-primary/80 hover:from-primary/90 hover:to-primary/70 shadow-md hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed group p-0 flex items-center justify-center"
              >
                {sending ? (
                  <Loader2 className="h-4 w-4 sm:h-5 sm:w-5 animate-spin" />
                ) : (
                  <Send className="h-4 w-4 sm:h-5 sm:w-5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                )}
              </Button>
            </div>
            
            <p className="text-[10px] sm:text-xs text-slate-400 mt-2 sm:mt-2.5 flex items-center gap-1 sm:gap-1.5">
              <Clock className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
              Messages are updated in real-time
            </p>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default AppointmentChat;
