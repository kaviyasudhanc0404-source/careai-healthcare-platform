import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { env } from '../config/env.js';

// Usage: npm run admin:super -- <admin-email>
async function setSuperAdmin() {
  const superAdminEmail = process.argv[2];
  if (!superAdminEmail) {
    console.error('Usage: npm run admin:super -- <admin-email>');
    process.exit(1);
  }

  try {
    await mongoose.connect(env.mongoUri);
    console.log('📦 Connected to MongoDB');

    const user = await User.findOne({ email: superAdminEmail });
    
    if (!user) {
      console.error(`❌ User with email ${superAdminEmail} not found`);
      process.exit(1);
    }

    if (user.role !== 'admin') {
      console.error(`❌ User ${superAdminEmail} is not an admin`);
      process.exit(1);
    }

    user.superAdmin = true;
    await user.save();

    console.log(`✅ Super Admin privileges granted to ${superAdminEmail}`);
    console.log(`   Name: ${user.name}`);
    console.log(`   Role: ${user.role}`);
    console.log(`   Super Admin: ${user.superAdmin}`);

    process.exit(0);
  } catch (error) {
    console.error('❌ Error setting super admin:', error);
    process.exit(1);
  }
}

setSuperAdmin();
