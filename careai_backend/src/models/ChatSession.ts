import mongoose, { Schema, Document } from 'mongoose';

export interface IDoctorRecommendation {
  _id: string;
  userId: string;
  doctorId: string;
  name: string;
  specialization: string;
  experience: number;
  rating: number;
  fee: number;
  avatar?: string;
  bio?: string;
  education?: string;
  languages?: string[];
  consultationTypes?: string[];
  address?: string;
}

export interface IChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  sources?: Array<{
    content: string;
    score: number;
  }>;
  doctorRecommendations?: IDoctorRecommendation[];
  detectedConditions?: string[];
}

export interface IChatSession extends Document {
  userId: mongoose.Types.ObjectId;
  title: string;
  messages: IChatMessage[];
  createdAt: Date;
  updatedAt: Date;
  isActive: boolean;
}

const DoctorRecommendationSchema = new Schema({
  _id: String,
  userId: String,
  doctorId: String,
  name: String,
  specialization: String,
  experience: Number,
  rating: Number,
  fee: Number,
  avatar: String,
  bio: String,
  education: String,
  languages: [String],
  consultationTypes: [String],
  address: String
}, { _id: false });

const ChatMessageSchema = new Schema<IChatMessage>({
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
  doctorRecommendations: [DoctorRecommendationSchema],
  detectedConditions: [String]
}, { _id: false });

const ChatSessionSchema = new Schema<IChatSession>({
  userId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  title: {
    type: String,
    required: true,
    default: 'New Chat'
  },
  messages: {
    type: [ChatMessageSchema],
    default: []
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Index for efficient queries
ChatSessionSchema.index({ userId: 1, updatedAt: -1 });
ChatSessionSchema.index({ userId: 1, isActive: 1 });

// Generate title from first user message
ChatSessionSchema.methods.generateTitle = function(): string {
  const firstUserMessage = this.messages.find((m: IChatMessage) => m.role === 'user');
  if (firstUserMessage) {
    // Take first 50 characters of the first user message
    const title = firstUserMessage.content.substring(0, 50);
    return title.length < firstUserMessage.content.length ? `${title}...` : title;
  }
  return 'New Chat';
};

export const ChatSession = mongoose.model<IChatSession>('ChatSession', ChatSessionSchema);
