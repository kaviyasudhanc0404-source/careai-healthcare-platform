import mongoose, { Schema, Document } from 'mongoose';

export interface INotification extends Document {
  title: string;
  message: string;
  type: 'info' | 'warning' | 'alert' | 'success';
  targetAudience: 'all' | 'doctors' | 'patients' | 'individual';
  specificUsers?: mongoose.Types.ObjectId[]; // For individual user notifications
  recipients: number;
  sentDate: Date;
  status: 'sent' | 'scheduled' | 'failed';
  readBy: mongoose.Types.ObjectId[];
  deletedBy: mongoose.Types.ObjectId[]; // Track which users have deleted/cleared this notification
  createdBy: mongoose.Types.ObjectId;
  emailSent?: boolean; // Track if email was sent
  emailStatus?: { success: number; failed: number }; // Track email delivery status
  metadata?: {
    type?: 'doctor_registration' | 'patient_registration' | 'appointment' | 'rating';
    doctorId?: string;
    patientId?: string;
    appointmentId?: string;
    ratingId?: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

const NotificationSchema = new Schema<INotification>(
  {
    title: { type: String, required: true },
    message: { type: String, required: true },
    type: { type: String, enum: ['info', 'warning', 'alert', 'success'], default: 'info' },
    targetAudience: { type: String, enum: ['all', 'doctors', 'patients', 'individual'], default: 'all' },
    specificUsers: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    recipients: { type: Number, default: 0 },
    sentDate: { type: Date, default: Date.now },
    status: { type: String, enum: ['sent', 'scheduled', 'failed'], default: 'sent' },
    readBy: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    deletedBy: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    emailSent: { type: Boolean, default: false },
    emailStatus: {
      success: { type: Number, default: 0 },
      failed: { type: Number, default: 0 }
    },
    metadata: {
      type: {
        type: String,
        enum: ['doctor_registration', 'patient_registration', 'appointment', 'rating']
      },
      doctorId: String,
      patientId: String,
      appointmentId: String,
      ratingId: String
    }
  },
  { timestamps: true }
);

export const Notification = mongoose.model<INotification>('Notification', NotificationSchema);


