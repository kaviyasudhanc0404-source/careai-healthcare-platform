import mongoose, { Document, Schema } from 'mongoose';

export type CodePurpose = 'password' | 'delete-account';

/** The last code emailed to a user for one purpose. MongoDB removes it by itself once it has expired. */
export interface IAccountCode extends Document {
  user: mongoose.Types.ObjectId;
  purpose: CodePurpose;
  codeHash: string;
  attempts: number;
  expiresAt: Date;
}

const AccountCodeSchema = new Schema<IAccountCode>({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  purpose: { type: String, enum: ['password', 'delete-account'], required: true },
  codeHash: { type: String, required: true },
  attempts: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true, expires: 0 },
});
AccountCodeSchema.index({ user: 1, purpose: 1 }, { unique: true });

export const AccountCode = mongoose.model<IAccountCode>('AccountCode', AccountCodeSchema);
