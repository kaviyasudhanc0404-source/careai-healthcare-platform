import mongoose, { Document, Schema } from 'mongoose';

export interface IVideoMessage {
  sender: 'doctor' | 'patient';
  senderName: string;
  message: string;
  timestamp: Date;
}

export interface IVideoConsultation extends Document {
  appointment: mongoose.Types.ObjectId;
  doctor: mongoose.Types.ObjectId;
  patient: mongoose.Types.ObjectId;
  jitsiRoomId: string;
  jitsiRoomName: string;
  scheduledStartTime: Date;
  actualStartTime?: Date;
  actualEndTime?: Date;
  duration?: number; // in minutes
  maxDuration: number; // 15 minutes for video consultations
  status: 'scheduled' | 'waiting' | 'in-progress' | 'completed' | 'cancelled' | 'no-show';
  cancellationReason?: string;
  doctorJoined: boolean;
  patientJoined: boolean;
  doctorJoinedAt?: Date;
  patientJoinedAt?: Date;
  chatMessages: IVideoMessage[];
  consultationType: 'video' | 'in-person';
  remindersSent: {
    tenMinutes: boolean;
    fiveMinutes: boolean;
  };
  callQualityMetrics?: {
    networkQuality?: string;
    audioQuality?: string;
    videoQuality?: string;
  };
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const VideoMessageSchema = new Schema({
  sender: { 
    type: String, 
    enum: ['doctor', 'patient'], 
    required: true 
  },
  senderName: { 
    type: String, 
    required: true 
  },
  message: { 
    type: String, 
    required: true 
  },
  timestamp: { 
    type: Date, 
    default: Date.now 
  }
}, { _id: true });

const VideoConsultationSchema = new Schema<IVideoConsultation>(
  {
    appointment: { 
      type: Schema.Types.ObjectId, 
      ref: 'Appointment', 
      required: true,
      unique: true 
    },
    doctor: { 
      type: Schema.Types.ObjectId, 
      ref: 'Doctor', 
      required: true 
    },
    patient: { 
      type: Schema.Types.ObjectId, 
      ref: 'User', 
      required: true 
    },
    jitsiRoomId: { 
      type: String, 
      required: true,
      unique: true 
    },
    jitsiRoomName: { 
      type: String, 
      required: true 
    },
    scheduledStartTime: { 
      type: Date, 
      required: true 
    },
    actualStartTime: Date,
    actualEndTime: Date,
    duration: Number,
    maxDuration: { 
      type: Number, 
      default: 15 // 15 minutes max for video consultation
    },
    status: { 
      type: String, 
      enum: ['scheduled', 'waiting', 'in-progress', 'completed', 'cancelled', 'no-show'],
      default: 'scheduled'
    },
    cancellationReason: String,
    doctorJoined: { 
      type: Boolean, 
      default: false 
    },
    patientJoined: { 
      type: Boolean, 
      default: false 
    },
    doctorJoinedAt: Date,
    patientJoinedAt: Date,
    chatMessages: [VideoMessageSchema],
    consultationType: { 
      type: String, 
      enum: ['video', 'in-person'], 
      default: 'video' 
    },
    remindersSent: {
      tenMinutes: { type: Boolean, default: false },
      fiveMinutes: { type: Boolean, default: false }
    },
    callQualityMetrics: {
      networkQuality: String,
      audioQuality: String,
      videoQuality: String
    },
    notes: String
  },
  { timestamps: true }
);

// Index for efficient queries
VideoConsultationSchema.index({ doctor: 1, scheduledStartTime: 1 });
VideoConsultationSchema.index({ patient: 1, scheduledStartTime: 1 });
VideoConsultationSchema.index({ status: 1 });
// Note: jitsiRoomId already has unique: true in schema, no need for duplicate index

export const VideoConsultation = mongoose.model<IVideoConsultation>('VideoConsultation', VideoConsultationSchema);
