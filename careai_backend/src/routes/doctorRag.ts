import { Router, Request, Response } from 'express';
import { DoctorChatSession, IDoctorChatMessage, IPatientContext } from '../models/DoctorChatSession.js';
import { PatientMedicalHistory } from '../models/PatientMedicalHistory.js';
import { User } from '../models/User.js';
import { Doctor } from '../models/Doctor.js';
import { requireAuth, AuthPayload } from '../middleware/auth.js';
import { env, mlServiceHeaders } from '../config/env.js';
import { Appointment } from '../models/Appointment.js';

const router = Router();

const ML_SERVICE_URL = env.mlServiceUrl;

// Extend Request type to include auth
interface AuthenticatedRequest extends Request {
  auth?: AuthPayload;
}

// Helper function to call ML Service RAG API
async function callRAGService(endpoint: string, data: any): Promise<any> {
  const response = await fetch(`${ML_SERVICE_URL}/api/rag/${endpoint}`, {
    method: 'POST',
    headers: mlServiceHeaders(),
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Unknown error' }));
    throw new Error(error.error || `ML Service error: ${response.status}`);
  }

  return response.json();
}

// Get patient medical history for clinical context (enhanced with appointment history)
async function getPatientHistoryForClinical(patientId: string, doctorId?: string): Promise<IPatientContext | null> {
  try {
    
    const [user, medicalHistory, appointments] = await Promise.all([
      User.findById(patientId).select('name email').lean(),
      PatientMedicalHistory.findOne({ userId: patientId }).lean(),
      doctorId ? Appointment.find({ 
        patient: patientId, 
        doctor: doctorId,
        status: { $in: ['completed', 'confirmed'] }
      }).sort({ createdAt: -1 }).limit(10).lean() : Promise.resolve([])
    ]);

    if (!user) return null;

    const historyData: IPatientContext = {
      patientId,
      patientName: (user as any).name,
    };

    if (medicalHistory) {
      // Calculate age from dateOfBirth
      if ((medicalHistory as any).dateOfBirth) {
        const today = new Date();
        const birthDate = new Date((medicalHistory as any).dateOfBirth);
        let age = today.getFullYear() - birthDate.getFullYear();
        const monthDiff = today.getMonth() - birthDate.getMonth();
        if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
          age--;
        }
        historyData.age = age;
      }

      if ((medicalHistory as any).gender) historyData.gender = (medicalHistory as any).gender;
      if ((medicalHistory as any).bloodGroup) historyData.bloodGroup = (medicalHistory as any).bloodGroup;
      if ((medicalHistory as any).allergies?.length) historyData.allergies = (medicalHistory as any).allergies;
      if ((medicalHistory as any).chronicConditions?.length) historyData.chronicConditions = (medicalHistory as any).chronicConditions;
      if ((medicalHistory as any).currentMedications?.length) historyData.currentMedications = (medicalHistory as any).currentMedications;
      if ((medicalHistory as any).pastDiagnoses?.length) historyData.pastDiagnoses = (medicalHistory as any).pastDiagnoses;
      if ((medicalHistory as any).recentSymptoms?.length) historyData.recentSymptoms = (medicalHistory as any).recentSymptoms;
      if ((medicalHistory as any).familyHistory) historyData.familyHistory = (medicalHistory as any).familyHistory;
      
      // Add height and weight if available
      if ((medicalHistory as any).height) historyData.height = (medicalHistory as any).height;
      if ((medicalHistory as any).weight) historyData.weight = (medicalHistory as any).weight;
      
      // Add lifestyle info
      const lifestyle: string[] = [];
      if ((medicalHistory as any).smokingStatus) lifestyle.push(`Smoking: ${(medicalHistory as any).smokingStatus}`);
      if ((medicalHistory as any).alcoholConsumption) lifestyle.push(`Alcohol: ${(medicalHistory as any).alcoholConsumption}`);
      if ((medicalHistory as any).exerciseFrequency) lifestyle.push(`Exercise: ${(medicalHistory as any).exerciseFrequency}`);
      if (lifestyle.length) historyData.lifestyle = lifestyle.join(', ');
      
      // Add recent visits from medical history
      if ((medicalHistory as any).recentVisits?.length) {
        historyData.recentVisits = (medicalHistory as any).recentVisits.map((v: any) => ({
          date: v.date,
          reason: v.reason,
          diagnosis: v.diagnosis,
          notes: v.notes
        }));
      }
    }
    
    // Add appointment history with this doctor
    if (appointments && (appointments as any[]).length > 0) {
      historyData.appointmentHistory = (appointments as any[]).map(apt => ({
        date: apt.preferredDate,
        time: apt.preferredTime,
        symptoms: apt.symptoms,
        notes: apt.notes,
        status: apt.status,
        consultationType: apt.consultationType
      }));
    }

    return historyData;
  } catch (error) {
    console.error('Error fetching patient history:', error);
    return null;
  }
}

// Build clinical context string for RAG
function buildClinicalContext(patientContext: IPatientContext | null, doctorInfo: any): string {
  const parts: string[] = [];
  
  // Add doctor context
  if (doctorInfo) {
    parts.push(`Clinician: Dr. ${doctorInfo.name}, Specialization: ${doctorInfo.specialization}`);
  }
  
  // Add patient context if available
  if (patientContext) {
    parts.push('\n=== PATIENT MEDICAL RECORD ===');
    if (patientContext.patientName) parts.push(`Patient Name: ${patientContext.patientName}`);
    
    // Demographics
    const demographics: string[] = [];
    if (patientContext.age) demographics.push(`Age: ${patientContext.age} years`);
    if (patientContext.gender) demographics.push(`Gender: ${patientContext.gender}`);
    if (patientContext.bloodGroup) demographics.push(`Blood Group: ${patientContext.bloodGroup}`);
    if (patientContext.height) demographics.push(`Height: ${patientContext.height} cm`);
    if (patientContext.weight) demographics.push(`Weight: ${patientContext.weight} kg`);
    if (demographics.length) parts.push(`Demographics: ${demographics.join(', ')}`);
    
    // Medical History
    if (patientContext.allergies?.length) {
      parts.push(`⚠️ ALLERGIES: ${patientContext.allergies.join(', ')}`);
    }
    if (patientContext.chronicConditions?.length) {
      parts.push(`Chronic Conditions: ${patientContext.chronicConditions.join(', ')}`);
    }
    if (patientContext.currentMedications?.length) {
      parts.push(`Current Medications: ${patientContext.currentMedications.join(', ')}`);
    }
    if (patientContext.pastDiagnoses?.length) {
      parts.push(`Past Diagnoses: ${patientContext.pastDiagnoses.join(', ')}`);
    }
    if (patientContext.recentSymptoms?.length) {
      parts.push(`Recent Symptoms: ${patientContext.recentSymptoms.join(', ')}`);
    }
    if (patientContext.familyHistory) {
      parts.push(`Family History: ${patientContext.familyHistory}`);
    }
    if (patientContext.lifestyle) {
      parts.push(`Lifestyle Factors: ${patientContext.lifestyle}`);
    }
    
    // Past Appointment History with this Doctor
    if (patientContext.appointmentHistory?.length) {
      parts.push('\n--- PREVIOUS CONSULTATIONS WITH YOU ---');
      patientContext.appointmentHistory.slice(0, 5).forEach((apt, idx) => {
        parts.push(`${idx + 1}. Date: ${apt.date}, Type: ${apt.consultationType}`);
        if (apt.symptoms) parts.push(`   Chief Complaint: ${apt.symptoms}`);
        if (apt.notes) parts.push(`   Clinical Notes: ${apt.notes}`);
      });
    }
    
    // Recent medical visits
    if (patientContext.recentVisits?.length) {
      parts.push('\n--- RECENT MEDICAL VISITS ---');
      patientContext.recentVisits.slice(0, 3).forEach((visit, idx) => {
        const visitDate = new Date(visit.date).toLocaleDateString();
        parts.push(`${idx + 1}. ${visitDate}: ${visit.reason}`);
        if (visit.diagnosis) parts.push(`   Diagnosis: ${visit.diagnosis}`);
        if (visit.notes) parts.push(`   Notes: ${visit.notes}`);
      });
    }
    
    parts.push('=== END PATIENT RECORD ===\n');
  } else {
    parts.push('\n[No specific patient selected - General clinical query]');
  }
  
  return parts.join('\n');
}

// ============== DOCTOR RAG CHAT ENDPOINT ==============
router.post('/chat', requireAuth, async (req: Request, res: Response) => {
  try {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.auth?.userId;
    const role = authReq.auth?.role;

    if (!userId || role !== 'doctor') {
      return res.status(403).json({ message: 'Doctor access required' });
    }

    // For doctors, userId is the doctor's user ID, we need to find the doctor record
    const doctor = await Doctor.findOne({ user: userId }).select('_id name specialization').lean();
    
    if (!doctor) {
      return res.status(404).json({ message: 'Doctor profile not found' });
    }
    
    const doctorId = doctor._id;

    const { message, sessionId, patientId } = req.body;

    if (!message) {
      return res.status(400).json({ message: 'Message is required' });
    }

    // A doctor may only open the records of their own patients
    if (patientId && !(await Appointment.exists({ doctor: doctorId, patient: patientId }))) {
      return res.status(403).json({ message: 'This patient has no appointments with you' });
    }

    // Get or create session
    let session;
    if (sessionId) {
      session = await DoctorChatSession.findOne({
        _id: sessionId,
        doctorId,
        isActive: true
      });
      
      if (!session) {
        return res.status(404).json({ message: 'Chat session not found' });
      }
    } else {
      // Create new session
      session = new DoctorChatSession({
        doctorId,
        patientId: patientId || undefined,
        title: 'New Clinical Case',
        messages: [],
        sessionType: patientId ? 'patient-specific' : 'general'
      });
    }

    // Get patient context if patientId is provided
    let patientContext: IPatientContext | null = null;
    if (patientId || session.patientId) {
      const targetPatientId = (patientId || session.patientId).toString();
      console.log(`\n=== Fetching patient context ===`);
      console.log(`Patient ID: ${targetPatientId}`);
      console.log(`Doctor ID: ${doctorId.toString()}`);
      
      patientContext = await getPatientHistoryForClinical(
        targetPatientId,
        doctorId.toString()
      );
      
      console.log(`Patient context fetched: ${patientContext ? 'YES' : 'NO'}`);
      if (patientContext) {
        console.log(`Patient name: ${patientContext.patientName}`);
        console.log(`Has allergies: ${patientContext.allergies?.length || 0}`);
        console.log(`Has chronic conditions: ${patientContext.chronicConditions?.length || 0}`);
        console.log(`Has appointment history: ${patientContext.appointmentHistory?.length || 0}`);
      }
    } else {
      console.log('\n=== No patient ID provided - general query ===');
    }

    // Build clinical context
    const clinicalContext = buildClinicalContext(patientContext, doctor);
    console.log(`\n=== Clinical context built ===`);
    console.log(`Clinical context length: ${clinicalContext.length} chars`);
    console.log(`Preview: ${clinicalContext.substring(0, 300)}...`);

    // Build conversation history for context
    const conversationHistory = session.messages.slice(-6).map(msg => ({
      role: msg.role,
      content: msg.content
    }));

    // Add user message to session
    const userMessage: IDoctorChatMessage = {
      role: 'user',
      content: message,
      timestamp: new Date(),
      patientContext: patientContext || undefined
    };
    session.messages.push(userMessage);

    // Call RAG service with clinical context
    console.log(`\n=== Calling RAG service ===`);
    console.log(`Sending patient_context: ${patientContext ? 'YES' : 'NO'}`);
    
    let ragResponse;
    try {
      ragResponse = await callRAGService('doctor-chat', {
        message,
        conversation_history: conversationHistory,
        clinical_context: clinicalContext,
        doctor_specialization: doctor?.specialization || 'General Medicine',
        patient_context: patientContext
      });
    } catch (ragError: any) {
      console.error('Doctor RAG chat error:', ragError);
      // Fallback: Use Groq API directly when RAG service is unavailable
      try {
        const Groq = (await import('groq-sdk')).default;
        const groq = new Groq({ apiKey: env.groqApiKey });

        const systemPrompt = `You are an expert clinical AI assistant for doctors. Provide evidence-based clinical decision support, differential diagnoses, and treatment recommendations.${clinicalContext ? `\n\nClinical Context:\n${clinicalContext}` : ''}`;

        const messages = [
          { role: 'system', content: systemPrompt },
          ...conversationHistory,
          { role: 'user', content: message },
        ] as any;

        const completion = await groq.chat.completions.create({
          model: env.groqModel,
          messages,
          temperature: 0.7,
          max_tokens: 1500,
        });

        ragResponse = {
          response: completion.choices[0]?.message?.content || 'Unable to generate clinical response',
          sources: [],
          clinical_context_used: !!clinicalContext,
        };
      } catch (groqError: any) {
        console.error('Groq fallback error:', groqError);
        ragResponse = {
          response: "I apologize, but I encountered an error processing your clinical query. Please try again.",
          sources: [],
          clinical_context_used: !!clinicalContext,
        };
      }
    }

    // Parse clinical insights from response
    const clinicalInsights = extractClinicalInsights(ragResponse.response);

    // Create assistant message
    const assistantMessage: IDoctorChatMessage = {
      role: 'assistant',
      content: ragResponse.response,
      timestamp: new Date(),
      sources: ragResponse.sources?.map((s: any) => ({
        content: s.content?.substring(0, 200) || '',
        score: s.score || 0
      })),
      differentialDiagnosis: clinicalInsights.differentialDiagnosis,
      recommendedTests: clinicalInsights.recommendedTests,
      treatmentSuggestions: clinicalInsights.treatmentSuggestions,
      urgencyLevel: clinicalInsights.urgencyLevel
    };
    session.messages.push(assistantMessage);

    // Update title if this is the first message
    if (session.messages.filter(m => m.role === 'user').length === 1) {
      session.title = message.substring(0, 50) + (message.length > 50 ? '...' : '');
    }

    await session.save();

    return res.json({
      response: ragResponse.response,
      sources: ragResponse.sources,
      sessionId: session._id,
      sessionTitle: session.title,
      patientContextUsed: !!patientContext,
      clinicalInsights: {
        differentialDiagnosis: clinicalInsights.differentialDiagnosis,
        recommendedTests: clinicalInsights.recommendedTests,
        treatmentSuggestions: clinicalInsights.treatmentSuggestions,
        urgencyLevel: clinicalInsights.urgencyLevel
      }
    });

  } catch (error) {
    console.error('Doctor RAG chat error:', error);
    return res.status(500).json({ message: 'Failed to process clinical query' });
  }
});

// Helper function to extract clinical insights from AI response
function extractClinicalInsights(response: string): {
  differentialDiagnosis: string[];
  recommendedTests: string[];
  treatmentSuggestions: string[];
  urgencyLevel?: 'routine' | 'urgent' | 'emergency';
} {
  const insights = {
    differentialDiagnosis: [] as string[],
    recommendedTests: [] as string[],
    treatmentSuggestions: [] as string[],
    urgencyLevel: undefined as 'routine' | 'urgent' | 'emergency' | undefined
  };

  const lowerResponse = response.toLowerCase();
  
  // Detect urgency level
  if (lowerResponse.includes('emergency') || lowerResponse.includes('immediate') || 
      lowerResponse.includes('urgent care') || lowerResponse.includes('life-threatening')) {
    insights.urgencyLevel = 'emergency';
  } else if (lowerResponse.includes('urgent') || lowerResponse.includes('soon as possible') ||
             lowerResponse.includes('within 24 hours') || lowerResponse.includes('promptly')) {
    insights.urgencyLevel = 'urgent';
  } else {
    insights.urgencyLevel = 'routine';
  }

  return insights;
}

// ============== SESSION MANAGEMENT ENDPOINTS ==============

// Helper function to get doctor ID from auth
async function getDoctorIdFromAuth(authReq: AuthenticatedRequest): Promise<string | null> {
  const userId = authReq.auth?.userId;
  const role = authReq.auth?.role;
  
  if (!userId || role !== 'doctor') {
    return null;
  }
  
  const doctor = await Doctor.findOne({ user: userId }).select('_id').lean();
  return doctor ? (doctor._id as any).toString() : null;
}

// Get all doctor chat sessions
router.get('/sessions', requireAuth, async (req: Request, res: Response) => {
  try {
    const authReq = req as AuthenticatedRequest;
    const doctorId = await getDoctorIdFromAuth(authReq);

    if (!doctorId) {
      return res.status(403).json({ message: 'Doctor access required' });
    }

    const sessions = await DoctorChatSession.find({
      doctorId,
      isActive: true
    })
    .select('_id title updatedAt createdAt sessionType patientId')
    .sort({ updatedAt: -1 })
    .limit(50)
    .lean();

    return res.json({ sessions });
  } catch (error) {
    console.error('Error fetching doctor sessions:', error);
    return res.status(500).json({ message: 'Failed to fetch sessions' });
  }
});

// Get a specific session with messages
router.get('/sessions/:sessionId', requireAuth, async (req: Request, res: Response) => {
  try {
    const authReq = req as AuthenticatedRequest;
    const doctorId = await getDoctorIdFromAuth(authReq);
    const { sessionId } = req.params;

    if (!doctorId) {
      return res.status(403).json({ message: 'Doctor access required' });
    }

    const session = await DoctorChatSession.findOne({
      _id: sessionId,
      doctorId,
      isActive: true
    }).lean();

    if (!session) {
      return res.status(404).json({ message: 'Session not found' });
    }

    return res.json({ session });
  } catch (error) {
    console.error('Error fetching session:', error);
    return res.status(500).json({ message: 'Failed to fetch session' });
  }
});

// Delete a session
router.delete('/sessions/:sessionId', requireAuth, async (req: Request, res: Response) => {
  try {
    const authReq = req as AuthenticatedRequest;
    const doctorId = await getDoctorIdFromAuth(authReq);
    const { sessionId } = req.params;

    if (!doctorId) {
      return res.status(403).json({ message: 'Doctor access required' });
    }

    const session = await DoctorChatSession.findOneAndUpdate(
      { _id: sessionId, doctorId },
      { isActive: false },
      { new: true }
    );

    if (!session) {
      return res.status(404).json({ message: 'Session not found' });
    }

    return res.json({ message: 'Session deleted successfully' });
  } catch (error) {
    console.error('Error deleting session:', error);
    return res.status(500).json({ message: 'Failed to delete session' });
  }
});

// Rename a session
router.patch('/sessions/:sessionId', requireAuth, async (req: Request, res: Response) => {
  try {
    const authReq = req as AuthenticatedRequest;
    const doctorId = await getDoctorIdFromAuth(authReq);
    const { sessionId } = req.params;
    const { title } = req.body;

    if (!doctorId) {
      return res.status(403).json({ message: 'Doctor access required' });
    }

    if (!title || typeof title !== 'string') {
      return res.status(400).json({ message: 'Title is required' });
    }

    const session = await DoctorChatSession.findOneAndUpdate(
      { _id: sessionId, doctorId, isActive: true },
      { title: title.substring(0, 100) },
      { new: true }
    );

    if (!session) {
      return res.status(404).json({ message: 'Session not found' });
    }

    return res.json({ 
      session: {
        _id: session._id,
        title: session.title,
      }
    });
  } catch (error) {
    console.error('Error renaming session:', error);
    return res.status(500).json({ message: 'Failed to rename session' });
  }
});

// Get patients list for doctor (for patient selection in chat)
router.get('/patients', requireAuth, async (req: Request, res: Response) => {
  try {
    const authReq = req as AuthenticatedRequest;
    const doctorId = await getDoctorIdFromAuth(authReq);

    if (!doctorId) {
      return res.status(403).json({ message: 'Doctor access required' });
    }

    // Get patients who have had appointments with this doctor
    
    const appointments = await Appointment.find({
      doctor: doctorId,
      status: { $in: ['completed', 'confirmed', 'scheduled', 'pending'] }
    })
    .select('patient')
    .lean();

    const patientIds = [...new Set(appointments.map(a => (a as any).patient?.toString()).filter(Boolean))];

    const patients = await User.find({
      _id: { $in: patientIds },
      role: 'patient'
    })
    .select('_id name email')
    .lean();

    return res.json({ patients });
  } catch (error) {
    console.error('Error fetching patients:', error);
    return res.status(500).json({ message: 'Failed to fetch patients' });
  }
});

export default router;
