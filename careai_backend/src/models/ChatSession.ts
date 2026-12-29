import mongoose, { Schema, Document } from 'mongoose';

export type Urgency = 'low' | 'medium' | 'high';

/** A file that was sent in the chat */
export interface IChatAttachment {
  id: string;
  fileName: string;
  mimeType: string;
  size: number;
  /** What was read from it, so later questions can come back to it */
  text: string;
  /** Original in Backblaze B2 (private bucket) */
  fileKey?: string;
}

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
  attachments?: IChatAttachment[];
  doctorRecommendations?: IDoctorRecommendation[];
  urgency?: Urgency;
  conditions?: string[];
  /** Questions to ask next */
  followUps?: string[];
  /** Names of the documents in Records the answer relies on */
  recordsUsed?: string[];
}

/** What the conversations of patients and doctors have in common */
export interface IConversation extends Document {
  id: string;
  title: string;
  messages: IChatMessage[];
  createdAt: Date;
  updatedAt: Date;
  /** False for chats that were "deleted" before deleting became permanent */
  isActive: boolean;
}

export interface IChatSession extends IConversation {
  userId: mongoose.Types.ObjectId;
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

const AttachmentSchema = new Schema<IChatAttachment>({
  id: { type: String, required: true },
  fileName: { type: String, required: true },
  mimeType: String,
  size: Number,
  text: String,
  fileKey: String,
}, { _id: false });

export const ChatMessageSchema = new Schema<IChatMessage>({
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
  attachments: { type: [AttachmentSchema], default: undefined },
  doctorRecommendations: { type: [DoctorRecommendationSchema], default: undefined },
  urgency: { type: String, enum: ['low', 'medium', 'high'] },
  conditions: { type: [String], default: undefined },
  followUps: { type: [String], default: undefined },
  recordsUsed: { type: [String], default: undefined }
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

export const ChatSession = mongoose.model<IChatSession>('ChatSession', ChatSessionSchema);
