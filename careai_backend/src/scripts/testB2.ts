/**
 * Quick Backblaze B2 check: upload -> signed link -> download -> delete for good.
 * Run: npx tsx src/scripts/testB2.ts
 */
import { checkB2Connection, uploadFile, getSignedFileUrl, deleteFile } from '../lib/b2Storage.js';

const key = `_healthcheck/test-${Date.now()}.txt`;
const content = `Nalvia B2 test ${new Date().toISOString()}`;

async function main() {
  if (!(await checkB2Connection())) process.exit(1);

  await uploadFile(key, Buffer.from(content), 'text/plain', 'test.txt');
  console.log('✅ Upload OK:', key);

  const url = await getSignedFileUrl(key, 'test.txt', 60);
  const res = await fetch(url);
  const body = await res.text();
  console.log(res.ok && body === content ? '✅ Signed URL download OK' : `❌ Download mismatch (HTTP ${res.status})`);

  const unsigned = await fetch(url.split('?')[0]);
  console.log(unsigned.ok ? '❌ File is PUBLIC - make the bucket private!' : `✅ Bucket is private (unsigned request -> HTTP ${unsigned.status})`);

  await deleteFile(key);
  console.log('✅ Delete OK');
}

main().catch((err) => {
  console.error('❌ B2 test failed:', err?.name, err?.message);
  process.exit(1);
});
