import express, { Response } from 'express';
import { allowOnly } from '../lib/rateLimit.js';
import { requireAuth } from '../middleware/auth.js';
import { route } from '../middleware/errors.js';
import { singleFileUpload } from '../middleware/upload.js';
import { User } from '../models/User.js';
import { deleteAvatar, isCloudinaryConfigured, isSamePhoto, uploadAvatar } from '../lib/cloudinary.js';

/**
 * Profile photo of the logged-in user - the same routes for admin, doctor and patient.
 *   PUT    /api/profile-photo   multipart field "file" -> { avatar }
 *   DELETE /api/profile-photo                         -> { avatar: '' }
 */
const router = express.Router();

const uploadPhoto = singleFileUpload({ maxMB: 5, types: ['image/jpeg', 'image/png', 'image/webp'] });

function storageUnavailable(res: Response) {
  return res.status(503).json({ message: 'Photo storage is not available right now. Please try later.' });
}

router.put('/', requireAuth, uploadPhoto, route(async (req, res) => {
  if (!isCloudinaryConfigured()) return storageUnavailable(res);
  allowOnly(`photo:${req.auth!.userId}`, 10, 10);
  if (!req.file) return res.status(400).json({ message: 'Please choose a photo to upload' });

  const userId = req.auth!.userId;
  try {
    const avatar = await uploadAvatar(userId, req.file.buffer);
    const updated = await User.updateOne({ _id: userId }, { $set: { avatar } });
    if (!updated.matchedCount) {
      await deleteAvatar(avatar).catch(() => undefined); // account is gone - don't keep its photo
      return res.status(404).json({ message: 'User not found' });
    }
    const old = req.account!.avatar;
    if (!isSamePhoto(avatar, old)) await deleteAvatar(old).catch((err) => console.error('Old photo was not deleted:', err?.message || err));
    res.json({ avatar, message: 'Profile photo updated' });
  } catch (err: any) {
    // Cloudinary answers 400 when the bytes are not a real image
    if (err?.http_code === 400) return res.status(400).json({ message: 'That file is not a valid image' });
    console.error('Profile photo upload failed:', err?.message || err);
    res.status(502).json({ message: 'Could not save the photo. Please try again.' });
  }
}));

router.delete('/', requireAuth, async (req, res) => {
  if (!isCloudinaryConfigured()) return storageUnavailable(res);

  try {
    await deleteAvatar(req.account!.avatar);
    await User.updateOne({ _id: req.account!._id }, { $set: { avatar: '' } });
    res.json({ avatar: '', message: 'Profile photo removed' });
  } catch (err: any) {
    console.error('Profile photo delete failed:', err?.message || err);
    res.status(502).json({ message: 'Could not remove the photo. Please try again.' });
  }
});

export default router;
