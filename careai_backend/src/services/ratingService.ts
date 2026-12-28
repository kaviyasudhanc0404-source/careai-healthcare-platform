import mongoose from 'mongoose';
import { Doctor } from '../models/Doctor.js';
import { Rating } from '../models/Rating.js';

/** Recalculate a doctor's average rating and rating count from the ratings collection */
export async function updateDoctorRating(doctorId: string) {
  const [stats] = await Rating.aggregate([
    { $match: { doctor: new mongoose.Types.ObjectId(doctorId) } },
    { $group: { _id: null, avgRating: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  await Doctor.findByIdAndUpdate(doctorId, {
    rating: stats ? Math.round(stats.avgRating * 10) / 10 : 0,
    ratingCount: stats?.count ?? 0,
  });
}
