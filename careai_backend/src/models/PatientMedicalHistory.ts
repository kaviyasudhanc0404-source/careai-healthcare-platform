import mongoose, { Schema, Document } from 'mongoose';

export interface IPatientMedicalHistory extends Document {
  userId: mongoose.Types.ObjectId;
  // Basic Info
  dateOfBirth?: Date;
  gender?: string;
  bloodGroup?: string;
  height?: number; // in cm
  weight?: number; // in kg
  
  // Medical History
  allergies: string[];
  chronicConditions: string[];
  currentMedications: string[];
  pastDiagnoses: string[];
  pastSurgeries: string[];
  
  // Family History
  familyHistory?: string;
  
  // Lifestyle
  smokingStatus?: 'never' | 'former' | 'current';
  alcoholConsumption?: 'none' | 'occasional' | 'moderate' | 'heavy';
  exerciseFrequency?: 'sedentary' | 'light' | 'moderate' | 'active';
  dietType?: string;
  
  // Recent Health Events
  recentSymptoms: string[];
  recentVisits: Array<{
    date: Date;
    reason: string;
    diagnosis?: string;
    notes?: string;
  }>;
  
  // Uploaded Documents (OCR)
  uploadedDocuments?: Array<{
    _id?: mongoose.Types.ObjectId;
    documentType: string;
    uploadDate: Date;
    extractedData: {
      diagnoses: string[];
      medications: string[];
      labResults: string[];
      allergies: string[];
      dates: string[];
      rawText: string;
    };
    fileName: string;
    // Original file stored in Backblaze B2 (private bucket)
    fileKey?: string;
    fileSize?: number;
    mimeType?: string;
    notes?: string;
  }>;
  
  // Emergency Contact
  emergencyContact?: {
    name: string;
    relationship: string;
    phone: string;
  };
  
  // Timestamps
  createdAt: Date;
  updatedAt: Date;
}

const PatientMedicalHistorySchema = new Schema<IPatientMedicalHistory>({
  userId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true,
    index: true
  },
  
  // Basic Info
  dateOfBirth: Date,
  gender: {
    type: String,
    enum: ['male', 'female', 'other', 'prefer_not_to_say']
  },
  bloodGroup: {
    type: String,
    enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown']
  },
  height: Number,
  weight: Number,
  
  // Medical History
  allergies: {
    type: [String],
    default: []
  },
  chronicConditions: {
    type: [String],
    default: []
  },
  currentMedications: {
    type: [String],
    default: []
  },
  pastDiagnoses: {
    type: [String],
    default: []
  },
  pastSurgeries: {
    type: [String],
    default: []
  },
  
  // Family History
  familyHistory: String,
  
  // Lifestyle
  smokingStatus: {
    type: String,
    enum: ['never', 'former', 'current']
  },
  alcoholConsumption: {
    type: String,
    enum: ['none', 'occasional', 'moderate', 'heavy']
  },
  exerciseFrequency: {
    type: String,
    enum: ['sedentary', 'light', 'moderate', 'active']
  },
  dietType: String,
  
  // Recent Health Events
  recentSymptoms: {
    type: [String],
    default: []
  },
  recentVisits: [{
    date: Date,
    reason: String,
    diagnosis: String,
    notes: String
  }],
  
  // Emergency Contact
  emergencyContact: {
    name: String,
    relationship: String,
    phone: String
  },
  
  // Uploaded Documents (OCR)
  uploadedDocuments: [{
    documentType: String,
    uploadDate: Date,
    extractedData: {
      diagnoses: [String],
      medications: [String],
      labResults: [String],
      allergies: [String],
      dates: [String],
      rawText: String
    },
    fileName: String,
    fileKey: String,
    fileSize: Number,
    mimeType: String,
    notes: String
  }]
}, {
  timestamps: true
});

// Calculate age from date of birth
PatientMedicalHistorySchema.virtual('age').get(function() {
  if (!this.dateOfBirth) return null;
  const today = new Date();
  const birthDate = new Date(this.dateOfBirth);
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age;
});

// Calculate BMI
PatientMedicalHistorySchema.virtual('bmi').get(function() {
  if (!this.height || !this.weight) return null;
  const heightInMeters = this.height / 100;
  return (this.weight / (heightInMeters * heightInMeters)).toFixed(1);
});

// Ensure virtuals are included when converting to JSON
PatientMedicalHistorySchema.set('toJSON', { virtuals: true });
PatientMedicalHistorySchema.set('toObject', { virtuals: true });

export const PatientMedicalHistory = mongoose.model<IPatientMedicalHistory>(
  'PatientMedicalHistory',
  PatientMedicalHistorySchema
);

export default PatientMedicalHistory;
