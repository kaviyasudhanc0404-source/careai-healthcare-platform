import { v2 as cloudinary, UploadApiResponse } from 'cloudinary';
import { env } from '../config/env.js';

/**
 * Cloudinary storage for profile photos (admin, doctor and patient).
 * Each user has exactly ONE photo at <folder>/avatars/<userId>: a new upload
 * replaces the old one, so nothing is left behind.
 */

const AVATAR_SIZE = 512;

export function isCloudinaryConfigured(): boolean {
  const { cloudName, apiKey, apiSecret } = env.cloudinary;
  return Boolean(cloudName && apiKey && apiSecret);
}

if (isCloudinaryConfigured()) {
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
    secure: true,
  });
}

function ensureConfigured() {
  if (!isCloudinaryConfigured()) {
    throw new Error('Cloudinary is not configured (check CLOUDINARY_* values in .env)');
  }
}

const avatarId = (userId: string) => `${env.cloudinary.folder}/avatars/${userId}`;

/** True when the URL points at a photo stored in this Cloudinary account */
export function isCloudinaryUrl(url: string | undefined | null): boolean {
  return Boolean(url && env.cloudinary.cloudName && url.startsWith(`https://res.cloudinary.com/${env.cloudinary.cloudName}/`));
}

/** Uploads (or replaces) the user's photo and returns its public URL */
export async function uploadAvatar(userId: string, image: Buffer): Promise<string> {
  ensureConfigured();
  const result = await new Promise<UploadApiResponse>((resolve, reject) => {
    cloudinary.uploader
      .upload_stream(
        {
          public_id: avatarId(userId),
          resource_type: 'image',
          overwrite: true,
          invalidate: true, // clear the old photo from the CDN cache
          allowed_formats: ['jpg', 'png', 'webp'],
          // Store a square, size-capped copy - never the full-size original
          transformation: [{ width: AVATAR_SIZE, height: AVATAR_SIZE, crop: 'fill', gravity: 'face' }],
        },
        (error, response) => (error || !response ? reject(error) : resolve(response)),
      )
      .end(image);
  });

  // The version in the URL changes on every upload, so browsers never show a stale photo.
  // f_auto/q_auto serve the smallest format each browser supports (WebP/AVIF).
  return cloudinary.url(result.public_id, {
    version: result.version,
    fetch_format: 'auto',
    quality: 'auto',
    secure: true,
  });
}

/** ".../upload/f_auto,q_auto/v1712/nalvia/avatars/<userId>" -> "nalvia/avatars/<userId>" */
const idFromUrl = (url: string) => url.match(/\/v\d+\/([^?]+?)(?:\.\w+)?(?:\?|$)/)?.[1];

/** Permanently deletes a stored photo by its URL (photos from Google and generated ones are not ours: nothing happens) */
export async function deleteAvatar(url: string | undefined): Promise<void> {
  const id = isCloudinaryUrl(url) && idFromUrl(url!);
  if (!id) return;
  ensureConfigured();
  await cloudinary.uploader.destroy(id, { resource_type: 'image', invalidate: true });
}

/** A new upload replaces the old photo, unless the old one was stored under another folder */
export const isSamePhoto = (a: string, b: string | undefined) => Boolean(b) && idFromUrl(a) === idFromUrl(b!);

export async function checkCloudinaryConnection(): Promise<boolean> {
  if (!isCloudinaryConfigured()) {
    console.warn('⚠️ Cloudinary not configured - profile photos cannot be uploaded');
    return false;
  }
  try {
    await cloudinary.api.ping();
    console.log(`✅ Cloudinary connected (cloud: ${env.cloudinary.cloudName})`);
    return true;
  } catch (err: any) {
    console.error('❌ Cloudinary connection failed:', err?.error?.message || err?.message || err);
    return false;
  }
}
