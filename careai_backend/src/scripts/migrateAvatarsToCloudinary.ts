/**
 * One-time move of old profile photos (base64 text saved inside MongoDB) to Cloudinary.
 *   npm run migrate:avatars            -> dry run: only counts them
 *   npm run migrate:avatars -- --apply -> uploads each photo and saves its Cloudinary URL
 * Google and generated (dicebear) photo links are already URLs and are left as they are.
 */
import mongoose from 'mongoose';
import { connectToDatabase } from '../lib/db.js';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { checkCloudinaryConnection, uploadAvatar } from '../lib/cloudinary.js';

const apply = process.argv.includes('--apply');

async function run() {
  await connectToDatabase(env.mongoUri);
  const users = await User.find({ avatar: /^data:image\// }).select('_id role avatar').lean();
  console.log(`Found ${users.length} profile photo(s) stored as base64 in MongoDB`);

  if (!apply || users.length === 0) {
    if (users.length) console.log('Dry run - nothing changed. Run again with --apply to move them to Cloudinary.');
    return;
  }
  if (!(await checkCloudinaryConnection())) process.exit(1);

  let moved = 0;
  for (const user of users) {
    const id = String(user._id);
    try {
      const base64 = user.avatar!.slice(user.avatar!.indexOf(',') + 1);
      const avatar = await uploadAvatar(id, Buffer.from(base64, 'base64'));
      await User.updateOne({ _id: id }, { $set: { avatar } });
      moved++;
      console.log(`✅ ${user.role} ${id}`);
    } catch (err: any) {
      console.error(`❌ ${user.role} ${id}:`, err?.error?.message || err?.message || err);
    }
  }
  console.log(`Moved ${moved} of ${users.length} photo(s) to Cloudinary`);
}

run()
  .catch((err) => {
    console.error('Migration failed:', err?.message || err);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
