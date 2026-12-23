import mongoose, { Document, Schema } from 'mongoose';

export type ConsultationType = 'video' | 'in-person' | 'phone';

export interface IChatMessage {
  sender: 'doctor' | 'patient';
  message: string;
  timestamp: Date;
}

export interface IAppointment extends Document {
  patient: mongoose.Types.ObjectId;
  doctor: mongoose.Types.ObjectId;
  patientName: string;
  patientEmail: string;
  patientPhone?: string;
  patientAge?: number;
  preferredDate: string;
  preferredTime: string;
  consultationType: ConsultationType;
  symptoms?: string;
  notes?: string;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'declined';
  declineReason?: string;
  referredTo?: string;
  chatMessages?: IChatMessage[];
  verificationOTP?: string;
  otpExpiresAt?: Date;
}

const AppointmentSchema = new Schema<IAppointment>(
  {
    patient: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    doctor: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true },
    patientName: { type: String, required: true },
    patientEmail: { type: String, required: true },
    patientPhone: String,
    patientAge: Number,
    preferredDate: { type: String, required: true },
    preferredTime: { type: String, required: true },
    consultationType: { type: String, enum: ['video', 'in-person', 'phone'], required: true },
    symptoms: String,
    notes: String,
    status: { type: String, enum: ['pending', 'confirmed', 'completed', 'cancelled', 'declined'], default: 'pending' },
    declineReason: String,
    referredTo: String,
    chatMessages: [{
      sender: { type: String, enum: ['doctor', 'patient'] },
      message: String,
      timestamp: { type: Date, default: Date.now }
    }],
    verificationOTP: String,
    otpExpiresAt: Date
  },
  { timestamps: true }
);

export const Appointment = mongoose.model<IAppointment>('Appointment', AppointmentSchema);

/** populate() option: the appointment's doctor together with the doctor's user account */
export const DOCTOR_WITH_USER = {
  path: 'doctor',
  populate: { path: 'user', select: 'name email avatar' },
};

/** Appointment 'YYYY-MM-DD' + 'HH:MM' -> start Date (local time) */
export function appointmentStart(preferredDate: string, preferredTime: string): Date {
  const [hours, minutes] = String(preferredTime).split(':').map(Number);
  const start = new Date(preferredDate);
  start.setHours(hours, minutes, 0, 0);
  return start;
}
