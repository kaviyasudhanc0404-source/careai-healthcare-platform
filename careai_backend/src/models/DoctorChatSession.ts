import mongoose, { Schema, Document } from 'mongoose';

export interface IPatientContext {
  patientId?: string;
  patientName?: string;
  age?: number;
  gender?: string;
  bloodGroup?: string;
  height?: number;
  weight?: number;
  allergies?: string[];
  chronicConditions?: string[];
  currentMedications?: string[];
  pastDiagnoses?: string[];
  recentSymptoms?: string[];
  familyHistory?: string;
  lifestyle?: string;
  recentVisits?: Array<{
    date: Date;
    reason: string;
    diagnosis?: string;
    notes?: string;
  }>;
  appointmentHistory?: Array<{
    date: string;
    time: string;
    symptoms?: string;
    notes?: string;
    status: string;
    consultationType: string;
  }>;
}

export interface IDoctorChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  sources?: Array<{
    content: string;
    score: number;
  }>;
  patientContext?: IPatientContext;
  differentialDiagnosis?: string[];
  recommendedTests?: string[];
  treatmentSuggestions?: string[];
  clinicalNotes?: string;
  urgencyLevel?: 'routine' | 'urgent' | 'emergency';
}

export interface IDoctorChatSession extends Document {
  doctorId: mongoose.Types.ObjectId;
  patientId?: mongoose.Types.ObjectId;
  title: string;
  messages: IDoctorChatMessage[];
  createdAt: Date;
  updatedAt: Date;
  isActive: boolean;
  sessionType: 'general' | 'patient-specific';
}

const PatientContextSchema = new Schema({
  patientId: String,
  patientName: String,
  age: Number,
  gender: String,
  bloodGroup: String,
  allergies: [String],
  chronicConditions: [String],
  currentMedications: [String],
  pastDiagnoses: [String],
  recentSymptoms: [String],
  familyHistory: String,
  lifestyle: String
}, { _id: false });

const DoctorChatMessageSchema = new Schema<IDoctorChatMessage>({
  role: {
    type: String,
    enum: ['user', 'assistant'],
    required: true
  },
  content: {
    type: String,
    required: true
  },
  timestamp: {
    type: Date,
    default: Date.now
  },
  sources: [{
    content: String,
    score: Number
  }],
  patientContext: PatientContextSchema,
  differentialDiagnosis: [String],
  recommendedTests: [String],
  treatmentSuggestions: [String],
  clinicalNotes: String,
  urgencyLevel: {
    type: String,
    enum: ['routine', 'urgent', 'emergency']
  }
}, { _id: false });

const DoctorChatSessionSchema = new Schema<IDoctorChatSession>({
  doctorId: {
    type: Schema.Types.ObjectId,
    ref: 'Doctor',
    required: true,
    index: true
  },
  patientId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    index: true
  },
  title: {
    type: String,
    required: true,
    default: 'New Clinical Case'
  },
  messages: {
    type: [DoctorChatMessageSchema],
    default: []
  },
  isActive: {
    type: Boolean,
    default: true
  },
  sessionType: {
    type: String,
    enum: ['general', 'patient-specific'],
    default: 'general'
  }
}, {
  timestamps: true
});

// Indexes for efficient queries
DoctorChatSessionSchema.index({ doctorId: 1, updatedAt: -1 });
DoctorChatSessionSchema.index({ doctorId: 1, isActive: 1 });
DoctorChatSessionSchema.index({ doctorId: 1, patientId: 1 });

// Generate title from first user message
DoctorChatSessionSchema.methods.generateTitle = function(): string {
  const firstUserMessage = this.messages.find((m: IDoctorChatMessage) => m.role === 'user');
  if (firstUserMessage) {
    const title = firstUserMessage.content.substring(0, 50);
    return title.length < firstUserMessage.content.length ? `${title}...` : title;
  }
  return 'New Clinical Case';
};

export const DoctorChatSession = mongoose.model<IDoctorChatSession>('DoctorChatSession', DoctorChatSessionSchema);
