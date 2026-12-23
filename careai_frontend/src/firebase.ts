import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';

const firebaseConfig = {
  apiKey: 'AIzaSyCh271PXD-huZG6abjNRc17h650vE10Srw',
  authDomain: 'careai-6fad8.firebaseapp.com',
  projectId: 'careai-6fad8',
  storageBucket: 'careai-6fad8.firebasestorage.app',
  messagingSenderId: '744576896786',
  appId: '1:744576896786:web:f3a530a992262151b4edcb',
  measurementId: 'G-2QDYGCLLW6'
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export default app;
