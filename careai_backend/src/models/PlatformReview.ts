import mongoose, { Document, Schema } from 'mongoose';

export interface IPlatformReview extends Document {
  name: string;
  email?: string;
  role: 'Patient' | 'Doctor' | 'Visitor';
  rating: number;
  review: string;
  isPublished: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const platformReviewSchema = new Schema<IPlatformReview>(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },
    email: {
      type: String,
      trim: true,
      lowercase: true
    },
    role: {
      type: String,
      enum: ['Patient', 'Doctor', 'Visitor'],
      required: true,
      default: 'Visitor'
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5
    },
    review: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000
    },
    isPublished: {
      type: Boolean,
      default: false
    }
  },
  {
    timestamps: true
  }
);

// Index for queries
platformReviewSchema.index({ isPublished: 1, createdAt: -1 });
platformReviewSchema.index({ rating: 1 });

export const PlatformReview = mongoose.model<IPlatformReview>('PlatformReview', platformReviewSchema);
