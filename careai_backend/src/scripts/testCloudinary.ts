/**
 * Quick Cloudinary check: connect -> upload a tiny photo -> open its URL -> delete it.
 * Run: npm run test:cloudinary
 */
import { checkCloudinaryConnection, deleteAvatar, uploadAvatar } from '../lib/cloudinary.js';

// 1x1 PNG
const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);
const testId = `_healthcheck-${Date.now()}`;

async function main() {
  if (!(await checkCloudinaryConnection())) process.exit(1);

  const url = await uploadAvatar(testId, PIXEL);
  console.log('✅ Upload OK');

  const res = await fetch(url);
  console.log(res.ok ? `✅ Photo URL works (${res.headers.get('content-type')})` : `❌ Photo URL failed (HTTP ${res.status})`);

  await deleteAvatar(testId);
  console.log('✅ Delete OK');
}

main().catch((err) => {
  console.error('❌ Cloudinary test failed:', err?.error?.message || err?.message || err);
  process.exit(1);
});
