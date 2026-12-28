import { Doctor } from '../models/Doctor.js';
import type { IDoctorRecommendation } from '../models/ChatSession.js';

/** Fields Nalan may send a patient to; the spelling is the one doctors choose from when they sign up */
export const SPECIALISTS = [
  'General Medicine', 'Cardiology', 'Dermatology', 'Emergency Medicine', 'Endocrinology', 'Gastroenterology', 'Geriatrics',
  'Hematology', 'Infectious Disease', 'Nephrology', 'Neurology', 'Obstetrics and Gynecology', 'Oncology', 'Ophthalmology',
  'Orthopedics', 'Otolaryngology (ENT)', 'Pediatrics', 'Physical Medicine and Rehabilitation', 'Psychiatry', 'Pulmonology',
  'Rheumatology', 'Surgery', 'Urology',
];
const GENERAL = ['General Medicine', 'Family Medicine', 'Internal Medicine'];

const find = async (fields: string[], limit: number): Promise<IDoctorRecommendation[]> => {
  const doctors = await Doctor.find({ specialization: { $in: fields }, isApproved: true, isBlocked: { $ne: true } })
    .collation({ locale: 'en', strength: 2 }).populate<{ user: { _id: unknown; name: string; avatar?: string } | null }>('user', 'name avatar')
    .sort({ rating: -1, experience: -1 }).limit(limit).lean();

  return doctors.filter(({ user }) => user).map((doctor) => ({
    _id: String(doctor._id),
    userId: String(doctor.user!._id),
    doctorId: String(doctor._id),
    name: doctor.name || doctor.user!.name,
    specialization: doctor.specialization,
    experience: doctor.experience,
    rating: doctor.rating,
    fee: doctor.fee,
    avatar: doctor.user!.avatar,
    consultationTypes: doctor.consultationTypes,
  }));
};

/** Doctors a patient can book for this field, best rated first; general doctors when nobody of the field is here yet */
export async function doctorsFor(specialist: string, limit = 3): Promise<IDoctorRecommendation[]> {
  const found = GENERAL.includes(specialist) ? [] : await find([specialist], limit);
  return found.length ? found : find(GENERAL, limit);
}
