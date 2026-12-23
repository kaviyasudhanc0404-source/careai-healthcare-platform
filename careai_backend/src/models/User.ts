import mongoose, { Document, Schema } from 'mongoose';

export type UserRole = 'patient' | 'doctor' | 'admin';

export interface IUser extends Document {
  name: string;
  email: string;
  username?: string;
  passwordHash: string;
  role: UserRole;
  superAdmin?: boolean;
  avatar?: string;
  specialization?: string;
  experience?: number;
  rating?: number;
  fee?: number;
  phone?: string;
  dateOfBirth?: Date;
  address?: string;
  isBlocked?: boolean;
  bloodType?: string;
  allergies?: string;
  emergencyContact?: string;
  gender?: string;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true },
  email: { type: String, required: true, unique: true, index: true },
  username: { type: String, required: true, unique: true, index: true },
  passwordHash: { type: String, required: true },
    role: { type: String, enum: ['patient', 'doctor', 'admin'], required: true },
    superAdmin: { type: Boolean, default: false },
    avatar: String,
    specialization: String,
    experience: Number,
    rating: Number,
    fee: Number,
    phone: String,
    dateOfBirth: Date,
    address: String,
    isBlocked: { type: Boolean, default: false },
    bloodType: String,
    allergies: String,
    emergencyContact: String,
    gender: String,
  },
  { timestamps: true }
);

export const User = mongoose.model<IUser>('User', UserSchema);




