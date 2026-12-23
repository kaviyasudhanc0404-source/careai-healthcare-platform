import mongoose, { Schema, Document } from 'mongoose';

export interface IMessage extends Document {
  appointment: mongoose.Types.ObjectId;
  sender: mongoose.Types.ObjectId;
  senderRole: 'patient' | 'doctor';
  content: string;
  read: boolean;
  createdAt: Date;
}

const MessageSchema = new Schema<IMessage>({
  appointment: { type: Schema.Types.ObjectId, ref: 'Appointment', required: true },
  sender: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  senderRole: { type: String, enum: ['patient', 'doctor'], required: true },
  content: { type: String, required: true },
  read: { type: Boolean, default: false },
}, {
  timestamps: true
});

MessageSchema.index({ appointment: 1, createdAt: 1 });
MessageSchema.index({ appointment: 1, read: 1, sender: 1 });

export default mongoose.model<IMessage>('Message', MessageSchema);


