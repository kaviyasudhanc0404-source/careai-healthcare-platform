import mongoose, { Document, Schema } from 'mongoose';
import { clinicDateTime } from '../lib/clinicTime.js';

export type ConsultationType = 'video' | 'in-person' | 'phone';

export interface IChatMessage {
  sender: 'doctor' | 'patient';
  message: string;
  timestamp: Date;
}

export interface IAppointment extends Document {
  id: string;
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
  verificationOTP?: string; // SHA-256 of the OTP, never the OTP itself
  otpExpiresAt?: Date;
  otpAttempts?: number;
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
    verificationOTP: { type: String, select: false },
    otpExpiresAt: Date,
    otpAttempts: { type: Number, default: 0 }
  },
  { timestamps: true }
);

// Slot, capacity and daily-limit checks filter on these
AppointmentSchema.index({ doctor: 1, preferredDate: 1, status: 1 });
AppointmentSchema.index({ patient: 1, preferredDate: 1, status: 1 });
AppointmentSchema.index({ status: 1, preferredDate: 1 });

export const Appointment = mongoose.model<IAppointment>('Appointment', AppointmentSchema);

/** populate() option: what the other side of a visit may know about the doctor */
export const DOCTOR_WITH_USER = {
  path: 'doctor',
  select: 'user name specialization fee',
  populate: { path: 'user', select: 'name email avatar' },
};

/** Appointment 'YYYY-MM-DD' + 'HH:MM' (clinic time zone) -> the real start instant */
export function appointmentStart(preferredDate: string, preferredTime: string): Date {
  return clinicDateTime(preferredDate, preferredTime);
}
