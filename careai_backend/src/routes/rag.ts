import { Router, Request, Response } from 'express';
import { ChatSession, IChatMessage } from '../models/ChatSession.js';
import { PatientMedicalHistory } from '../models/PatientMedicalHistory.js';
import { User } from '../models/User.js';
import { Doctor } from '../models/Doctor.js';
import { requireAuth, AuthPayload } from '../middleware/auth.js';
import { env, mlServiceHeaders } from '../config/env.js';

const router = Router();

const ML_SERVICE_URL = env.mlServiceUrl;

// Condition to specialization keywords mapping (flexible matching)
// Each condition maps to keywords that might appear in doctor specializations
const conditionToSpecializationKeywords: Record<string, string[]> = {
  // Skin conditions
  'acne': ['dermat', 'skin'],
  'eczema': ['dermat', 'skin', 'allerg'],
  'psoriasis': ['dermat', 'skin'],
  'rash': ['dermat', 'skin', 'allerg'],
  'skin': ['dermat', 'skin'],
  'dermatitis': ['dermat', 'skin'],
  'vitiligo': ['dermat', 'skin'],
  
  // Heart & cardiovascular
  'heart': ['cardio', 'general', 'internal'],
  'chest pain': ['cardio', 'general', 'internal', 'emergency'],
  'blood pressure': ['cardio', 'general', 'internal'],
  'hypertension': ['cardio', 'general', 'internal'],
  'palpitation': ['cardio'],
  'cardiovascular': ['cardio'],
  
  // Respiratory
  'breathing': ['pulmon', 'general', 'internal', 'chest'],
  'asthma': ['pulmon', 'allerg', 'chest'],
  'cough': ['pulmon', 'general', 'ent', 'chest'],
  'cold': ['general', 'ent', 'internal'],
  'flu': ['general', 'internal'],
  'respiratory': ['pulmon', 'chest'],
  
  // Digestive
  'stomach': ['gastro', 'general', 'internal'],
  'digestion': ['gastro', 'general', 'internal'],
  'acid reflux': ['gastro'],
  'gastric': ['gastro'],
  'liver': ['gastro', 'hepat'],
  
  // Neurological
  'headache': ['neuro', 'general', 'internal'],
  'migraine': ['neuro'],
  'seizure': ['neuro'],
  'brain': ['neuro'],
  'nerve': ['neuro'],
  'dizziness': ['neuro', 'ent'],
  
  // Mental health
  'anxiety': ['psych', 'mental'],
  'depression': ['psych', 'mental'],
  'stress': ['psych', 'mental', 'general'],
  'mental': ['psych', 'mental'],
  'sleep': ['psych', 'general'],
  'insomnia': ['psych', 'sleep'],
  
  // Orthopedic - Priority for bone and skeletal issues
  'bone': ['ortho', 'orthop'],
  'bones': ['ortho', 'orthop'],
  'weak bones': ['ortho', 'orthop'],
  'joint': ['ortho', 'orthop', 'rheumat'],
  'arthritis': ['rheumat', 'ortho', 'orthop'],
  'back pain': ['ortho', 'orthop'],
  'back': ['ortho', 'orthop'],
  'knee': ['ortho', 'orthop'],
  'spine': ['ortho', 'orthop'],
  'fracture': ['ortho', 'orthop'],
  'fractures': ['ortho', 'orthop'],
  'osteoporosis': ['ortho', 'orthop'],
  'height loss': ['ortho', 'orthop'],
  'loss of height': ['ortho', 'orthop'],
  
  // Eye
  'eye': ['ophthal', 'eye'],
  'vision': ['ophthal', 'eye'],
  'cataract': ['ophthal', 'eye'],
  
  // ENT
  'ear': ['ent', 'otol'],
  'nose': ['ent'],
  'throat': ['ent'],
  'sinus': ['ent'],
  'hearing': ['ent', 'audio'],
  
  // Dental
  'tooth': ['dent'],
  'dental': ['dent'],
  'gum': ['dent', 'period'],
  
  // Women's health
  'pregnancy': ['gynec', 'obstet'],
  'menstrual': ['gynec'],
  'ovary': ['gynec'],
  'uterus': ['gynec'],
  'pcos': ['gynec', 'endocrin'],
  
  // Children
  'child': ['pediat', 'paediat'],
  'baby': ['pediat', 'paediat'],
  'infant': ['pediat', 'paediat'],
  
  // Diabetes & hormones
  'diabetes': ['endocrin', 'diabet', 'general', 'internal'],
  'thyroid': ['endocrin'],
  'hormone': ['endocrin'],
  
  // Kidney
  'kidney': ['nephro', 'urolo'],
  'urine': ['urolo', 'nephro'],
  'urinary': ['urolo'],
  
  // Cancer
  'cancer': ['oncol'],
  'tumor': ['oncol', 'surg'],
  
  // Allergies
  'allergy': ['allerg', 'immun'],
  'allergic': ['allerg', 'immun'],
  
  // General
  'fever': ['general', 'internal', 'family'],
  'infection': ['general', 'internal', 'infect'],
  'pain': ['general', 'internal'],
  'fatigue': ['general', 'internal', 'endocrin'],
  'weakness': ['general', 'internal', 'neuro'],
};

// Extend Request type to include auth
interface AuthenticatedRequest extends Request {
  auth?: AuthPayload;
}

// Helper function to call ML Service RAG API
async function callRAGService(endpoint: string, data: any): Promise<any> {
  try {
    console.log(`\n=== Calling RAG Service ===`);
    console.log(`URL: ${ML_SERVICE_URL}/api/rag/${endpoint}`);
    console.log(`ML_SERVICE_URL value: ${ML_SERVICE_URL}`);
    
    const response = await fetch(`${ML_SERVICE_URL}/api/rag/${endpoint}`, {
      method: 'POST',
      headers: mlServiceHeaders(),
      body: JSON.stringify(data),
    });

    console.log(`Response status: ${response.status}`);

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(error.error || `ML Service error: ${response.status}`);
    }

    return response.json();
  } catch (err: any) {
    console.error('RAG service detailed error:', err);
    console.error('Error name:', err.name);
    console.error('Error message:', err.message);
    throw new Error(err.message || 'Unknown error');
  }
}

// Get patient medical history for RAG context
async function getPatientHistoryForRAG(userId: string): Promise<any> {
  try {
    const [user, medicalHistory] = await Promise.all([
      User.findById(userId).select('name email').lean(),
      PatientMedicalHistory.findOne({ userId }).lean(),
    ]);

    if (!user) return null;

    const historyData: any = {
      name: user.name,
    };

    if (medicalHistory) {
      // Calculate age from dateOfBirth
      if (medicalHistory.dateOfBirth) {
        const today = new Date();
        const birthDate = new Date(medicalHistory.dateOfBirth);
        let age = today.getFullYear() - birthDate.getFullYear();
        const monthDiff = today.getMonth() - birthDate.getMonth();
        if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
          age--;
        }
        historyData.age = age;
      }

      if (medicalHistory.gender) historyData.gender = medicalHistory.gender;
      if (medicalHistory.bloodGroup) historyData.bloodGroup = medicalHistory.bloodGroup;
      if (medicalHistory.allergies?.length) historyData.allergies = medicalHistory.allergies;
      if (medicalHistory.chronicConditions?.length) historyData.chronicConditions = medicalHistory.chronicConditions;
      if (medicalHistory.currentMedications?.length) historyData.currentMedications = medicalHistory.currentMedications;
      if (medicalHistory.pastDiagnoses?.length) historyData.pastDiagnoses = medicalHistory.pastDiagnoses;
      if (medicalHistory.recentSymptoms?.length) historyData.recentSymptoms = medicalHistory.recentSymptoms;
      if (medicalHistory.familyHistory) historyData.familyHistory = medicalHistory.familyHistory;
      
      // Add lifestyle info
      const lifestyle: string[] = [];
      if (medicalHistory.smokingStatus) lifestyle.push(`Smoking: ${medicalHistory.smokingStatus}`);
      if (medicalHistory.alcoholConsumption) lifestyle.push(`Alcohol: ${medicalHistory.alcoholConsumption}`);
      if (medicalHistory.exerciseFrequency) lifestyle.push(`Exercise: ${medicalHistory.exerciseFrequency}`);
      if (lifestyle.length) historyData.lifestyle = lifestyle.join(', ');
    }

    return historyData;
  } catch (error) {
    console.error('Error fetching patient history:', error);
    return null;
  }
}

// Detect health conditions from message and AI response
function detectConditions(message: string, aiResponse: string): string[] {
  const text = `${message} ${aiResponse}`.toLowerCase();
  const detectedConditions: Set<string> = new Set();
  
  // Check for condition keywords using the new keyword mapping
  for (const condition of Object.keys(conditionToSpecializationKeywords)) {
    if (text.includes(condition.toLowerCase())) {
      detectedConditions.add(condition);
    }
  }
  
  return Array.from(detectedConditions);
}

// Get specialization keywords from detected conditions
function getSpecializationKeywordsForConditions(conditions: string[]): string[] {
  const keywords: Set<string> = new Set();
  
  for (const condition of conditions) {
    const conditionLower = condition.toLowerCase();
    const conditionKeywords = conditionToSpecializationKeywords[conditionLower];
    if (conditionKeywords) {
      conditionKeywords.forEach(k => keywords.add(k));
    }
  }
  
  // Always include general as fallback
  if (keywords.size === 0) {
    keywords.add('general');
  }
  
  return Array.from(keywords);
}

// Find recommended doctors based on conditions
async function findDoctorsForConditions(conditions: string[], limit: number = 3): Promise<any[]> {
  try {
    // Get keyword patterns for the detected conditions
    const keywords = getSpecializationKeywordsForConditions(conditions);
    
    console.log('Detected conditions:', conditions);
    console.log('Specialization keywords to search:', keywords);
    
    // Create regex patterns for flexible matching (case insensitive, partial match)
    const specRegexPatterns = keywords.map(k => new RegExp(k, 'i'));
    
    // Build the $or query to match any of the specialization keywords
    const orConditions = specRegexPatterns.map(regex => ({ specialization: regex }));
    
    console.log('Searching for doctors with query:', JSON.stringify(orConditions.map(c => c.specialization.toString())));
    
    // Find approved doctors with matching specializations
    const doctors = await Doctor.find({
      isApproved: true,
      isBlocked: { $ne: true },
      $or: orConditions
    })
    .populate('user', 'name email avatar')
    .sort({ rating: -1, experience: -1 })
    .limit(limit * 3) // Get more to filter and sort
    .lean();
    
    console.log(`Found ${doctors.length} doctors matching criteria`);
    
    // Score and sort doctors based on multiple factors
    const scoredDoctors = doctors.map((doc: any) => {
      let score = 0;
      
      // Rating weight (0-50 points)
      score += (doc.rating || 4.0) * 10;
      
      // Experience weight (0-30 points, max at 15 years)
      score += Math.min((doc.experience || 0) * 2, 30);
      
      // Completeness of profile (0-20 points)
      if (doc.bio && doc.bio.length > 50) score += 5;
      if (doc.education && doc.education.length > 20) score += 5;
      if (doc.languages && doc.languages.length > 0) score += 5;
      if (doc.user?.avatar) score += 5;
      
      return { ...doc, matchScore: score };
    });
    
    // Sort by score descending
    scoredDoctors.sort((a: any, b: any) => b.matchScore - a.matchScore);
    
    // Map to response format with full details
    const doctorRecommendations = scoredDoctors.slice(0, limit).map((doc: any) => ({
      _id: doc._id.toString(),
      userId: doc.user?._id?.toString() || doc.user?.toString() || doc._id.toString(), // User ID for routing
      doctorId: doc._id.toString(), // Doctor document ID
      name: doc.name || doc.user?.name || 'Doctor',
      specialization: doc.specialization,
      experience: doc.experience || 0,
      rating: doc.rating || 4.5,
      fee: doc.fee || 500,
      avatar: doc.user?.avatar || null,
      bio: doc.bio || '',
      education: doc.education || '',
      languages: doc.languages || [],
      consultationTypes: doc.consultationTypes || [],
      address: doc.address || '',
      phone: doc.phone || ''
    }));
    
    console.log(`Returning ${doctorRecommendations.length} doctor recommendations`);
    
    return doctorRecommendations;
  } catch (error) {
    console.error('Error finding doctors:', error);
    return [];
  }
}

// Check if message is health-related and might need doctor recommendation
function shouldRecommendDoctor(message: string, aiResponse: string): boolean {
  const userMessage = message.toLowerCase();
  const response = aiResponse.toLowerCase();
  
  // User explicitly asks for doctor recommendation
  const explicitDoctorRequest = [
    'recommend doctor', 'find doctor', 'need doctor', 'see doctor',
    'consult doctor', 'which doctor', 'suggest doctor', 'doctor for',
    'specialist for', 'book appointment', 'need consultation'
  ];
  
  const asksForDoctor = explicitDoctorRequest.some(phrase => userMessage.includes(phrase));
  
  // User mentions specific symptoms (not just casual conversation)
  const symptomsKeywords = [
    'symptom', 'pain', 'ache', 'fever', 'cough', 'breathing problem',
    'chest pain', 'headache', 'dizzy', 'nausea', 'vomiting', 'rash',
    'infection', 'bleeding', 'swelling', 'injury'
  ];
  
  const mentionsSymptoms = symptomsKeywords.some(keyword => userMessage.includes(keyword));
  
  // AI response suggests seeing a doctor
  const aiSuggestsDoctor = [
    'consult a doctor', 'see a doctor', 'medical attention',
    'healthcare professional', 'visit a doctor', 'seek medical'
  ];
  
  const aiRecommends = aiSuggestsDoctor.some(phrase => response.includes(phrase));
  
  // Check if conditions were detected (at least 2 conditions for better accuracy)
  const conditions = detectConditions(message, aiResponse);
  const hasSignificantConditions = conditions.length >= 2;
  
  // Recommend doctor only if:
  // 1. User explicitly asks for doctor, OR
  // 2. User mentions symptoms AND has significant conditions detected, OR
  // 3. AI response explicitly suggests seeing a doctor
  return asksForDoctor || (mentionsSymptoms && hasSignificantConditions) || aiRecommends;
}

// ============== CHAT SESSION ENDPOINTS ==============

// Get all chat sessions for a user
router.get('/sessions', requireAuth, async (req: Request, res: Response) => {
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.auth!.userId;

    const sessions = await ChatSession.find({ 
      userId, 
      isActive: true 
    })
      .select('_id title updatedAt createdAt')
      .sort({ updatedAt: -1 })
      .limit(50)
      .lean();

    return res.json({ sessions });
  } catch (error) {
    console.error('Error fetching chat sessions:', error);
    return res.status(500).json({ message: 'Failed to fetch chat sessions' });
  }
});

// Get a specific chat session with messages
router.get('/sessions/:sessionId', requireAuth, async (req: Request, res: Response) => {
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.auth!.userId;
    const { sessionId } = req.params;

    const session = await ChatSession.findOne({ 
      _id: sessionId, 
      userId,
      isActive: true 
    }).lean();

    if (!session) {
      return res.status(404).json({ message: 'Chat session not found' });
    }

    return res.json({ session });
  } catch (error) {
    console.error('Error fetching chat session:', error);
    return res.status(500).json({ message: 'Failed to fetch chat session' });
  }
});

// Delete a chat session (soft delete)
router.delete('/sessions/:sessionId', requireAuth, async (req: Request, res: Response) => {
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.auth!.userId;
    const { sessionId } = req.params;

    const session = await ChatSession.findOneAndUpdate(
      { _id: sessionId, userId },
      { isActive: false },
      { new: true }
    );

    if (!session) {
      return res.status(404).json({ message: 'Chat session not found' });
    }

    return res.json({ message: 'Chat session deleted successfully' });
  } catch (error) {
    console.error('Error deleting chat session:', error);
    return res.status(500).json({ message: 'Failed to delete chat session' });
  }
});

// Rename a chat session
router.patch('/sessions/:sessionId', requireAuth, async (req: Request, res: Response) => {
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.auth!.userId;
    const { sessionId } = req.params;
    const { title } = req.body;

    if (!title || typeof title !== 'string') {
      return res.status(400).json({ message: 'Title is required' });
    }

    const session = await ChatSession.findOneAndUpdate(
      { _id: sessionId, userId, isActive: true },
      { title: title.substring(0, 100) },
      { new: true }
    );

    if (!session) {
      return res.status(404).json({ message: 'Chat session not found' });
    }

    return res.json({ 
      session: {
        _id: session._id,
        title: session.title,
      }
    });
  } catch (error) {
    console.error('Error updating chat session:', error);
    return res.status(500).json({ message: 'Failed to update chat session' });
  }
});

// ============== RAG CHAT ENDPOINT ==============

// Send a message and get RAG-enhanced response
router.post('/chat', requireAuth, async (req: Request, res: Response) => {
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.auth!.userId;

    const { message, sessionId } = req.body;

    if (!message || typeof message !== 'string') {
      return res.status(400).json({ message: 'Message is required' });
    }

    // Get or create session
    let session;
    if (sessionId) {
      session = await ChatSession.findOne({ _id: sessionId, userId, isActive: true });
      if (!session) {
        return res.status(404).json({ message: 'Chat session not found' });
      }
    } else {
      // Create new session
      session = new ChatSession({
        userId,
        title: message.substring(0, 50) + (message.length > 50 ? '...' : ''),
        messages: [],
      });
    }

    // Get patient medical history
    const patientHistory = await getPatientHistoryForRAG(userId);

    // Get past chat sessions to provide more context
    const pastSessions = await ChatSession.find({
      userId,
      _id: { $ne: session._id }, // Exclude current session
      isActive: true
    })
      .sort({ updatedAt: -1 })
      .limit(3) // Last 3 sessions
      .lean();

    // Extract recent messages from past sessions
    const pastConversationContext: { role: string; content: string; }[] = [];
    for (const pastSession of pastSessions) {
      // Get last 3 messages from each past session
      const recentMessages = pastSession.messages.slice(-3);
      pastConversationContext.push(...recentMessages.map(m => ({
        role: m.role,
        content: m.content
      })));
    }

    // Add user message to session FIRST
    const userMessage: IChatMessage = {
      role: 'user',
      content: message,
      timestamp: new Date(),
    };
    session.messages.push(userMessage);

    // Build conversation history from session AFTER adding current message
    const currentSessionHistory = session.messages.slice(-10).map(m => ({
      role: m.role,
      content: m.content,
    }));

    // Combine past context with current session (put past context first)
    const conversationHistory = [
      ...pastConversationContext.slice(-6), // Last 6 messages from past sessions
      ...currentSessionHistory // Current session messages
    ];

    // Debug logging
    console.log('\n=== CONVERSATION HISTORY DEBUG ===');
    console.log(`Session ID: ${session._id}`);
    console.log(`Total messages in current session: ${session.messages.length}`);
    console.log(`Messages from past sessions: ${pastConversationContext.length}`);
    console.log(`Total conversation history length: ${conversationHistory.length}`);
    console.log('Last 5 messages:');
    conversationHistory.slice(-5).forEach((msg, i) => {
      console.log(`  [${i + 1}] ${msg.role}: ${msg.content.substring(0, 100)}...`);
    });
    console.log('===================================\n');

    // Call RAG service
    let ragResponse;
    try {
      ragResponse = await callRAGService('query', {
        query: message,
        patientHistory,
        conversationHistory,
        role: 'patient',
        userId, // from the verified login token - lets the AI read ONLY this user's reports
      });
    } catch (ragError: any) {
      console.error('RAG service error:', ragError);
      // Fallback: Use Groq API directly when RAG service is unavailable
      try {
        const Groq = (await import('groq-sdk')).default;
        const groq = new Groq({ apiKey: env.groqApiKey });

        const systemPrompt = `You are a helpful AI medical assistant. Provide accurate, empathetic health information.${patientHistory ? `\n\nPatient Context: ${JSON.stringify(patientHistory)}` : ''}`;

        const messages = [
          { role: 'system', content: systemPrompt },
          ...conversationHistory,
          { role: 'user', content: message },
        ] as any;

        const completion = await groq.chat.completions.create({
          model: env.groqModel,
          messages,
          temperature: 0.7,
          max_tokens: 1000,
        });

        ragResponse = {
          response: completion.choices[0]?.message?.content || 'Unable to generate response',
          sources: [],
          patient_context_used: !!patientHistory,
        };
      } catch (groqError: any) {
        console.error('Groq fallback error:', groqError);
        ragResponse = {
          response: "I apologize, but I'm having trouble processing your request. Please try again or consult with a healthcare professional for immediate assistance.",
          sources: [],
          patient_context_used: !!patientHistory,
        };
      }
    }

    // Check if we should recommend doctors BEFORE saving session
    let doctorRecommendations: any[] = [];
    let detectedConditions: string[] = [];
    
    if (shouldRecommendDoctor(message, ragResponse.response)) {
      detectedConditions = detectConditions(message, ragResponse.response);
      if (detectedConditions.length > 0) {
        doctorRecommendations = await findDoctorsForConditions(detectedConditions, 3);
      }
    }

    // Add assistant message to session with doctor recommendations
    const assistantMessage: IChatMessage = {
      role: 'assistant',
      content: ragResponse.response,
      timestamp: new Date(),
      sources: ragResponse.sources,
      doctorRecommendations: doctorRecommendations.length > 0 ? doctorRecommendations : undefined,
      detectedConditions: detectedConditions.length > 0 ? detectedConditions : undefined,
    };
    session.messages.push(assistantMessage);

    // Update session title if it's the first message
    if (session.messages.filter(m => m.role === 'user').length === 1) {
      session.title = message.substring(0, 50) + (message.length > 50 ? '...' : '');
    }

    await session.save();

    return res.json({
      response: ragResponse.response,
      sources: ragResponse.sources,
      patientContextUsed: ragResponse.patient_context_used,
      sessionId: session._id,
      sessionTitle: session.title,
      doctorRecommendations,
      detectedConditions,
    });
  } catch (error: any) {
    console.error('RAG chat error:', error);
    return res.status(500).json({ 
      message: error.message || 'Failed to generate response' 
    });
  }
});

// ============== PATIENT MEDICAL HISTORY ENDPOINTS ==============

// AI-enhanced medical document parsing
router.post('/parse-medical-document', requireAuth, async (req: Request, res: Response) => {
  try {
    const { text, basicParsing } = req.body;

    if (!text) {
      return res.status(400).json({ message: 'Text is required' });
    }

    // Use Groq to enhance parsing
    const Groq = (await import('groq-sdk')).default;
    const groq = new Groq({ apiKey: env.groqApiKey });

    const prompt = `You are a medical document parser. Extract the following information from this medical document text:

Text to analyze:
${text}

Basic parsing found:
- Diagnoses: ${basicParsing.diagnoses.join(', ') || 'None'}
- Medications: ${basicParsing.medications.join(', ') || 'None'}
- Allergies: ${basicParsing.allergies.join(', ') || 'None'}
- Lab Results: ${basicParsing.labResults.join(', ') || 'None'}

Please review and improve this extraction. Return ONLY a JSON object with this exact structure:
{
  "diagnoses": ["array of medical diagnoses/conditions"],
  "medications": ["array of medications/drugs"],
  "labResults": ["array of lab test results with values"],
  "allergies": ["array of allergies"],
  "dates": ["array of important dates found"],
  "rawText": "cleaned version of the input text"
}

Be thorough and accurate. Include all relevant medical information found in the text.`;

    const completion = await groq.chat.completions.create({
      model: env.groqModel,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.1,
      max_tokens: 2000
    });

    const aiResponse = completion.choices[0]?.message?.content || '{}';
    
    // Extract JSON from response
    const jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsedData = JSON.parse(jsonMatch[0]);
      return res.json({
        success: true,
        data: parsedData
      });
    }

    // Fallback to basic parsing if AI fails
    return res.json({
      success: true,
      data: basicParsing
    });

  } catch (error) {
    console.error('AI parsing error:', error);
    // Return basic parsing as fallback
    return res.json({
      success: true,
      data: req.body.basicParsing
    });
  }
});

export default router;
