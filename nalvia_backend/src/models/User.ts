import mongoose, { Document, Schema } from 'mongoose';
import { deleteAvatar, isCloudinaryUrl } from '../lib/cloudinary.js';

export type UserRole = 'patient' | 'doctor' | 'admin';

export interface IUser extends Document {
  id: string;
  name: string;
  email: string;
  /** false until the owner proves the address with a code or Google. Accounts from before this check have no value. */
  emailVerified?: boolean;
  username?: string;
  /** Never loaded unless a query asks for it with '+passwordHash' */
  passwordHash: string;
  /** Sessions started before this moment are no longer valid */
  passwordChangedAt?: Date;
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
    emailVerified: Boolean,
    username: { type: String, required: true, unique: true, index: true },
    passwordHash: { type: String, required: true, select: false },
    passwordChangedAt: Date,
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

// Deleting an account (findByIdAndDelete) also deletes its Cloudinary profile photo
UserSchema.post('findOneAndDelete', (doc: IUser | null) => {
  if (doc && isCloudinaryUrl(doc.avatar)) {
    deleteAvatar(doc.avatar!).catch((err) => console.error('Could not delete profile photo:', err?.message || err));
  }
});

export const User = mongoose.model<IUser>('User', UserSchema);

/** The account someone means when they type an email or a username, with its password hash */
export async function findByLogin(login: unknown): Promise<IUser | null> {
  const text = typeof login === 'string' ? login.trim() : '';
  return text ? User.findOne({ $or: [{ email: { $in: [text, text.toLowerCase()] } }, { username: text }] }).select('+passwordHash') : null;
}
