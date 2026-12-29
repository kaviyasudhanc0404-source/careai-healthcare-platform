import { Router } from 'express';
import { HttpError } from '../lib/httpError.js';
import { cleanEmail, cleanText, pageOf, wholeNumber } from '../lib/input.js';
import { allowOnly, visitorIp } from '../lib/rateLimit.js';
import { requireAdmin } from '../middleware/auth.js';
import { route } from '../middleware/errors.js';
import { checkIds } from '../middleware/safeInput.js';
import { PlatformReview } from '../models/PlatformReview.js';
import { getSettings } from '../services/settingsService.js';

const router = Router();
checkIds(router, 'id');

const ROLES = ['Patient', 'Doctor', 'Visitor'] as const;

// Submit a platform review (public); an admin decides whether it is shown
router.post('/', route(async (req, res) => {
  if (!(await getSettings()).enablePlatformReviews) throw new HttpError(403, 'Reviews are currently turned off');
  allowOnly(`review:${visitorIp(req)}`, 5, 60, 'Too many reviews. Please try again later.');
  const name = cleanText(req.body.name, 80);
  const review = cleanText(req.body.review, 1000);
  if (!name || !review) throw new HttpError(400, 'Please write your name and your review');
  const email = req.body.email ? cleanEmail(req.body.email) : undefined;
  if (email === null) throw new HttpError(400, 'Please enter a valid email address');

  await PlatformReview.create({
    name, email, review,
    role: ROLES.find((role) => role === req.body.role) ?? 'Visitor',
    rating: wholeNumber(req.body.rating, 1, 5, 'Rating must be between 1 and 5'),
  });
  res.json({ message: 'Thank you for your review! It will be published after admin approval.' });
}));

// Get published reviews (public), without the writers' email addresses
router.get('/published', route(async (req, res) => {
  const published = { isPublished: true };
  const [reviews, [stats]] = await Promise.all([
    PlatformReview.find(published).select('name role rating review createdAt').sort({ createdAt: -1 }).limit(pageOf(req.query).limit),
    PlatformReview.aggregate([{ $match: published }, { $group: { _id: null, avgRating: { $avg: '$rating' }, totalReviews: { $sum: 1 } } }]),
  ]);
  res.json({ reviews, stats: stats || { avgRating: 0, totalReviews: 0 } });
}));

// Get all platform reviews (admin only)
router.get('/admin/all', requireAdmin, route(async (req, res) => {
  const { page, limit, skip } = pageOf(req.query);
  const [reviews, total] = await Promise.all([PlatformReview.find().sort({ createdAt: -1 }).skip(skip).limit(limit), PlatformReview.countDocuments()]);
  res.json({ reviews, total, page, pages: Math.ceil(total / limit) });
}));

// Toggle publish status (admin only)
router.put('/:id/publish', requireAdmin, route(async (req, res) => {
  const review = await PlatformReview.findById(req.params.id);
  if (!review) throw new HttpError(404, 'Review not found');
  review.isPublished = !review.isPublished;
  await review.save();
  res.json({ message: `Review ${review.isPublished ? 'published' : 'unpublished'} successfully`, review });
}));

// Delete a platform review (admin only)
router.delete('/:id', requireAdmin, route(async (req, res) => {
  if (!(await PlatformReview.findByIdAndDelete(req.params.id))) throw new HttpError(404, 'Review not found');
  res.json({ message: 'Review deleted successfully' });
}));

export default router;
