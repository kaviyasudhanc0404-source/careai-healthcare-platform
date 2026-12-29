import fs from 'fs';
import path from 'path';
import { cert, initializeApp } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';

/** Checks Google sign-ins. Null when no service account is set up; Google sign-in is then switched off. */
export const googleAuth: Auth | null = connect();

function connect(): Auth | null {
  const keyPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
  if (!keyPath) {
    console.warn('⚠️ FIREBASE_SERVICE_ACCOUNT_PATH not set - Google sign-in is off');
    return null;
  }
  try {
    const key = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), keyPath), 'utf8'));
    return getAuth(initializeApp({ credential: cert(key) }));
  } catch (error) {
    // Only the message: the error object can hold parts of the key file
    console.warn('⚠️ Google sign-in is off, the service account could not be used:', (error as Error).message);
    return null;
  }
}

/** Remove the record that Google sign-in left in Firebase. Accounts made with a password have none. */
export async function deleteGoogleSignIn(email: string): Promise<void> {
  if (!googleAuth) return;
  try {
    const { uid } = await googleAuth.getUserByEmail(email);
    await googleAuth.deleteUser(uid);
  } catch (error: any) {
    if (error?.code !== 'auth/user-not-found') throw error;
  }
}
