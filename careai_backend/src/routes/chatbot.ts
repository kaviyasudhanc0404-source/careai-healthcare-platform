import { Router } from 'express';
import { analyzeSymptoms } from '../services/healthAssistantService.js';
import { requireAuth } from '../middleware/auth.js';
import { Doctor, IDoctor } from '../models/Doctor.js';
import { IUser } from '../models/User.js';

const router = Router();

type DoctorRecommendation = {
  doctorId: string;
  userId: string;
  name: string;
  email: string;
  specialization: string;
  experience: number;
  rating: number;
  fee: number;
  avatar?: string | null;
};

function buildDoctorRecommendation(doc: IDoctor & { user: IUser | null }): DoctorRecommendation | null {
  if (!doc.user) {
    return null;
  }

  const doctorId = (doc as unknown as { _id?: { toString(): string } })._id?.toString?.();
  const userId = (doc.user as unknown as { _id?: { toString(): string } })._id?.toString?.();

  if (!doctorId || !userId) {
    return null;
  }

  const rating = typeof doc.rating === 'number' ? doc.rating : 0;

  return {
    doctorId,
    userId,
    name: doc.user.name,
    email: doc.user.email,
    specialization: doc.specialization,
    experience: doc.experience,
    rating,
    fee: doc.fee,
    avatar: doc.user.avatar ?? null,
  };
}

async function fetchDoctorRecommendations(specializations: string[]): Promise<DoctorRecommendation[]> {
  if (!Array.isArray(specializations) || specializations.length === 0) {
    return [];
  }

  const specializationFilters = specializations
    .map((spec) => spec.trim())
    .filter(Boolean)
    .map((spec) => ({
      specialization: {
        $regex: `^${spec.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
        $options: 'i',
      },
    }));

  if (specializationFilters.length === 0) {
    return [];
  }

  // Find doctors matching specializations and sort by quality metrics
  // Only doctors patients can actually book
  const doctors = await Doctor.find({ $or: specializationFilters, isApproved: true, isBlocked: { $ne: true } })
    .populate('user', 'name email avatar role')
    .exec();

  // Sort doctors by ranking: rating (40%), experience (40%), lower fee (20%)
  const rankedDoctors = doctors
    .map((doc) => buildDoctorRecommendation(doc as unknown as IDoctor & { user: IUser | null }))
    .filter((rec): rec is DoctorRecommendation => Boolean(rec))
    .sort((a, b) => {
      // Rating score (0-5) normalized to 0-40
      const ratingScoreA = (a.rating / 5) * 40;
      const ratingScoreB = (b.rating / 5) * 40;
      
      // Experience score (0-50 years) normalized to 0-40
      const expScoreA = Math.min((a.experience / 50) * 40, 40);
      const expScoreB = Math.min((b.experience / 50) * 40, 40);
      
      // Fee score - lower is better (inverse, max 10000) normalized to 0-20
      const maxFee = 10000;
      const feeScoreA = a.fee > 0 ? ((maxFee - Math.min(a.fee, maxFee)) / maxFee) * 20 : 10;
      const feeScoreB = b.fee > 0 ? ((maxFee - Math.min(b.fee, maxFee)) / maxFee) * 20 : 10;
      
      const totalScoreA = ratingScoreA + expScoreA + feeScoreA;
      const totalScoreB = ratingScoreB + expScoreB + feeScoreB;
      
      return totalScoreB - totalScoreA; // Higher score first
    })
    .slice(0, 6); // Return top 6 doctors

  return rankedDoctors;
}

router.post('/analyze-symptoms', requireAuth, async (req, res) => {
  const { symptoms } = req.body || {};
  if (!symptoms || typeof symptoms !== 'string') {
    return res.status(400).json({ message: 'Symptoms are required' });
  }

  try {
    const analysis = await analyzeSymptoms(symptoms);
    let doctorRecommendations: DoctorRecommendation[] = [];

    try {
      doctorRecommendations = await fetchDoctorRecommendations(analysis.suggestedSpecializations);
      console.log(`Found ${doctorRecommendations.length} doctors for specializations:`, analysis.suggestedSpecializations);
    } catch (recommendationError) {
      console.error('Doctor recommendation lookup failed:', recommendationError);
    }

    return res.json({ ...analysis, doctorRecommendations });
  } catch (error) {
    console.error('Symptom analysis error:', error);
    return res.status(502).json({ message: 'Failed to analyze symptoms. Please try again.' });
  }
});

export default router;


