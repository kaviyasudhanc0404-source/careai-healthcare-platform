import mongoose, { Document, Schema } from 'mongoose';

export interface IRating extends Document {
  patient: mongoose.Types.ObjectId;
  doctor: mongoose.Types.ObjectId;
  appointment: mongoose.Types.ObjectId;
  rating: number;
  review: string;
  createdAt: Date;
  updatedAt: Date;
}

const RatingSchema = new Schema<IRating>(
  {
    patient: { 
      type: Schema.Types.ObjectId, 
      ref: 'User', 
      required: true 
    },
    doctor: { 
      type: Schema.Types.ObjectId, 
      ref: 'Doctor', 
      required: true 
    },
    appointment: { 
      type: Schema.Types.ObjectId, 
      ref: 'Appointment', 
      required: true,
      unique: true // One rating per appointment
    },
    rating: { 
      type: Number, 
      required: true,
      min: 1,
      max: 5
    },
    review: { 
      type: String, 
      default: '' 
    }
  },
  { 
    timestamps: true 
  }
);

// Index for faster queries
RatingSchema.index({ doctor: 1, createdAt: -1 });
RatingSchema.index({ patient: 1, createdAt: -1 });
// Note: appointment field already has unique index from schema definition

export const Rating = mongoose.model<IRating>('Rating', RatingSchema);
