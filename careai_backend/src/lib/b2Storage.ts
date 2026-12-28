import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  ListObjectVersionsCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '../config/env.js';

/**
 * Backblaze B2 storage for patient medical report files (S3-compatible API).
 * The bucket is PRIVATE: files are only reachable through short-lived signed URLs.
 */

let client: S3Client | null = null;

export function isB2Configured(): boolean {
  const { keyId, applicationKey, bucketName, endpoint, region } = env.b2;
  return Boolean(keyId && applicationKey && bucketName && endpoint && region);
}

function getClient(): S3Client {
  if (!isB2Configured()) {
    throw new Error('Backblaze B2 is not configured (check B2_* values in .env)');
  }
  if (!client) {
    client = new S3Client({
      endpoint: env.b2.endpoint,
      region: env.b2.region,
      credentials: {
        accessKeyId: env.b2.keyId,
        secretAccessKey: env.b2.applicationKey,
      },
      // B2 does not support the newer default checksum headers of AWS SDK v3
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
    });
  }
  return client;
}

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'text/plain': 'txt',
};

const userFolder = (userId: string) => `users/${userId}/`;

/** users/<userId>/medical-reports/<id>.<ext>, or users/<userId>/chat/<id>.<ext> for files sent to Nalan */
export function buildFileKey(userId: string, folder: 'medical-reports' | 'chat', id: string, mimeType: string): string {
  return `${userFolder(userId)}${folder}/${id}.${EXTENSIONS[mimeType] || 'bin'}`;
}

export async function uploadFile(key: string, body: Buffer, mimeType: string, originalName: string) {
  await getClient().send(
    new PutObjectCommand({
      Bucket: env.b2.bucketName,
      Key: key,
      Body: body,
      ContentType: mimeType,
      Metadata: { 'original-name': encodeURIComponent(originalName) },
    }),
  );
}

/** Temporary link to view/download a private file (default: 5 minutes) */
export async function getSignedFileUrl(key: string, fileName: string, expiresInSeconds = 300) {
  return getSignedUrl(
    getClient(),
    new GetObjectCommand({
      Bucket: env.b2.bucketName,
      Key: key,
      ResponseContentDisposition: `inline; filename="${fileName.replace(/["\\\r\n]/g, '_')}"`,
    }),
    { expiresIn: expiresInSeconds },
  );
}

/**
 * Delete everything whose name starts with `prefix`, for good. Backblaze keeps old versions and
 * only hides a file on a plain delete, so every version has to be deleted by its id.
 */
async function deleteForGood(prefix: string): Promise<void> {
  const Bucket = env.b2.bucketName;
  for (;;) {
    // Always the first page: what it listed is gone on the next round
    const page = await getClient().send(new ListObjectVersionsCommand({ Bucket, Prefix: prefix, MaxKeys: 50 }));
    const versions = [...(page.Versions ?? []), ...(page.DeleteMarkers ?? [])];
    if (versions.length === 0) return;
    await Promise.all(versions.map(({ Key, VersionId }) => getClient().send(new DeleteObjectCommand({ Bucket, Key, VersionId }))));
  }
}

export const deleteFile = (key: string) => deleteForGood(key);
/** Every file of one user */
export const deleteUserFiles = (userId: string) => deleteForGood(userFolder(userId));

/** Used at startup to confirm the credentials + bucket are correct */
export async function checkB2Connection(): Promise<boolean> {
  if (!isB2Configured()) {
    console.warn('⚠️ Backblaze B2 not configured - medical report files will not be stored');
    return false;
  }
  try {
    await getClient().send(new HeadBucketCommand({ Bucket: env.b2.bucketName }));
    console.log(`✅ Backblaze B2 connected (bucket: ${env.b2.bucketName})`);
    return true;
  } catch (err: any) {
    console.error('❌ Backblaze B2 connection failed:', err?.name || err?.message || err);
    return false;
  }
}
