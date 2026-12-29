import { connectToDatabase } from '../lib/db.js';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { Doctor } from '../models/Doctor.js';
import crypto from 'crypto';
import { hashPassword } from '../services/accountService.js';

/** npm run seed -- <admin-email>: the first admin with a random password, and while developing three sample doctors */
const newPassword = () => `Aa1${crypto.randomBytes(12).toString('base64url')}`;

async function run() {
  await connectToDatabase(env.mongoUri);

  // Create admin user
  const adminEmail = process.argv[2]?.trim().toLowerCase();
  if (!adminEmail?.includes('@')) throw new Error('Usage: npm run seed -- <admin-email>');
  const existingAdmin = await User.findOne({ email: adminEmail });
  if (!existingAdmin) {
    const password = newPassword();
    await User.create({
      name: 'Admin',
      email: adminEmail,
      username: 'admin',
      passwordHash: await hashPassword(password),
      role: 'admin',
    });
    console.log(`Admin created. Sign in as ${adminEmail} with this password and change it at once: ${password}`);
  }

  const doctorsSeed = [
    { name: 'Dr. Sarah Johnson', email: 'sarah@example.com', specialization: 'Dermatology', experience: 8, fee: 10000, rating: 4.9 },
    { name: 'Dr. Michael Chen', email: 'michael@example.com', specialization: 'Cardiology', experience: 12, fee: 12500, rating: 4.8 },
    { name: 'Dr. Emily Davis', email: 'emily@example.com', specialization: 'General Medicine', experience: 6, fee: 8000, rating: 4.7 },
  ];

  for (const d of env.isDevelopment ? doctorsSeed : []) {
    const existing = await User.findOne({ email: d.email });
    if (existing) continue;
    const password = newPassword();
    const user = await User.create({
      name: d.name,
      email: d.email,
      username: d.email.split('@')[0],
      passwordHash: await hashPassword(password),
      role: 'doctor',
    });
    await Doctor.create({
      user: user._id,
      specialization: d.specialization,
      experience: d.experience,
      fee: d.fee,
      rating: d.rating,
    });
    console.log(`Sample doctor ${d.email}: ${password}`);
  }
  // eslint-disable-next-line no-console
  console.log('Seed complete');
  process.exit(0);
}

run().catch((e) => {
  // eslint-disable-next-line no-console
  console.error(e);
  process.exit(1);
});




