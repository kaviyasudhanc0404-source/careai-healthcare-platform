import mongoose, { Document, Schema } from 'mongoose';

export interface IAvailability {
  day: string;
  enabled: boolean;
  start: string;
  end: string;
}

export interface IDoctor extends Document {
  user: mongoose.Types.ObjectId;
  specialization: string;
  experience: number;
  fee: number;
  rating: number; // average of patient ratings (0 = no ratings yet)
  ratingCount: number;
  isApproved?: boolean;
  isBlocked?: boolean;
  profileCompleted?: boolean;
  phone?: string;
  address?: string;
  bio?: string;
  languages?: string[];
  education?: string;
  certifications?: string[];
  availability?: IAvailability[];
  consultationTypes?: string[];
  maxPatientsPerDay?: number;
  name?: string;
  dateOfBirth?: Date;
  upiId?: string;
  gender?: string;
  createdAt: Date;
  updatedAt: Date;
}

const AvailabilitySchema = new Schema({
  day: { type: String, required: true },
  enabled: { type: Boolean, default: true },
  start: { type: String, required: true },
  end: { type: String, required: true }
}, { _id: false });

const DoctorSchema = new Schema<IDoctor>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    specialization: { type: String, required: true },
    experience: { type: Number, default: 0 },
    fee: { type: Number, default: 0 },
    rating: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
    isApproved: { type: Boolean, default: false },
    isBlocked: { type: Boolean, default: false },
    profileCompleted: { type: Boolean, default: false },
    phone: String,
    address: String,
    bio: String,
    languages: [String],
    education: String,
    certifications: [String],
    availability: [AvailabilitySchema],
    consultationTypes: [String],
    maxPatientsPerDay: { type: Number, default: 8 },
    name: String,
    dateOfBirth: Date,
    upiId: String,
    gender: String
  },
  { timestamps: true }
);

export const Doctor = mongoose.model<IDoctor>('Doctor', DoctorSchema);




