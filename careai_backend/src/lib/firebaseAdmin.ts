import admin from 'firebase-admin';
import fs from 'fs';
import path from 'path';

const keyPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;

let firebaseAdmin: typeof admin | null = null;

if (keyPath) {
  try {
    const fullPath = path.resolve(process.cwd(), keyPath);
    const raw = fs.readFileSync(fullPath, 'utf8');
    const serviceAccount = JSON.parse(raw);
    
    if (!admin.apps.length) {
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount as admin.ServiceAccount),
      });
    }
    firebaseAdmin = admin;
    console.log('✓ Firebase Admin SDK initialized successfully');
  } catch (err) {
    console.warn('⚠ Failed to initialize Firebase Admin SDK:', err);
  }
} else {
  console.warn('⚠ FIREBASE_SERVICE_ACCOUNT_PATH not set - Firebase Admin not initialized');
  console.warn('  Google authentication will not work without Firebase Admin SDK');
}

export default firebaseAdmin;
