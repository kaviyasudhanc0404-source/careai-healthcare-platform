import mongoose, { Schema } from 'mongoose';
import { ChatMessageSchema, IConversation } from './ChatSession.js';

export interface IDoctorChatSession extends IConversation {
  doctorId: mongoose.Types.ObjectId;
  /** The patient this conversation is about. It never changes, so two records cannot mix. Missing: a general question. */
  patientId?: mongoose.Types.ObjectId;
  /** The name the visit was booked under; it can differ from the name of the account */
  patientName?: string;
}

const DoctorChatSessionSchema = new Schema<IDoctorChatSession>({
  doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true, index: true },
  patientId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
  patientName: String,
  title: { type: String, required: true },
  messages: { type: [ChatMessageSchema], default: [] },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

DoctorChatSessionSchema.index({ doctorId: 1, updatedAt: -1 });
DoctorChatSessionSchema.index({ doctorId: 1, patientId: 1 });

export const DoctorChatSession = mongoose.model<IDoctorChatSession>('DoctorChatSession', DoctorChatSessionSchema);
