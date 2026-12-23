import mongoose, { Document, Schema } from 'mongoose';

/** Platform settings edited in Admin -> Settings. Every field here is enforced by the backend. */
export interface ISystemSettings extends Document {
  // Contact page
  supportEmail: string;
  supportPhone: string;

  // Registration & doctors
  allowUserRegistration: boolean;
  allowDoctorRegistration: boolean;
  autoApproveDoctors: boolean;
  doctorVerificationDays: number; // days before an incomplete doctor account is deleted

  // Appointments
  maxAppointmentsPerPatientPerDay: number;
  appointmentCancellationHours: number; // patients cannot cancel later than this before the start
  enableAppointmentRating: boolean;
  enablePlatformReviews: boolean;

  // Password rules
  passwordMinLength: number;
  passwordRequireUppercase: boolean;
  passwordRequireNumbers: boolean;
  passwordRequireSymbols: boolean;

  lastUpdatedBy?: mongoose.Types.ObjectId;
}

const SystemSettingsSchema = new Schema<ISystemSettings>(
  {
    supportEmail: { type: String, default: '' },
    supportPhone: { type: String, default: '' },

    allowUserRegistration: { type: Boolean, default: true },
    allowDoctorRegistration: { type: Boolean, default: true },
    autoApproveDoctors: { type: Boolean, default: false },
    doctorVerificationDays: { type: Number, default: 7, min: 1 },

    maxAppointmentsPerPatientPerDay: { type: Number, default: 3, min: 1 },
    appointmentCancellationHours: { type: Number, default: 24, min: 0 },
    enableAppointmentRating: { type: Boolean, default: true },
    enablePlatformReviews: { type: Boolean, default: true },

    passwordMinLength: { type: Number, default: 8, min: 6 },
    passwordRequireUppercase: { type: Boolean, default: true },
    passwordRequireNumbers: { type: Boolean, default: true },
    passwordRequireSymbols: { type: Boolean, default: false },

    lastUpdatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const SystemSettings = mongoose.model<ISystemSettings>('SystemSettings', SystemSettingsSchema);
