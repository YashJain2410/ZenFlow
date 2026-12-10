import { initializeApp, getApps, getApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const env = import.meta.env;
const apiKey = env.VITE_FIREBASE_API_KEY?.trim();
const projectId = env.VITE_FIREBASE_PROJECT_ID?.trim();
export const isFirebaseConfigured = Boolean(
  apiKey && /^AIza[\w-]+$/.test(apiKey) && projectId && /^[\w-]+$/.test(projectId)
);

const app = isFirebaseConfigured ? (getApps().length ? getApp() : initializeApp({
  apiKey,
  projectId,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || `${projectId}.firebaseapp.com`,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
  measurementId: env.VITE_FIREBASE_MEASUREMENT_ID,
})) : null;

const databaseId = env.VITE_FIREBASE_DATABASE_ID;
export const auth = app ? getAuth(app) : null;
const emulator = env.VITE_FIREBASE_AUTH_EMULATOR_URL?.trim();
if (auth && env.DEV && emulator && !auth.emulatorConfig) {
  connectAuthEmulator(auth, emulator);
}
export const db = app
  ? databaseId && databaseId !== '(default)' ? getFirestore(app, databaseId) : getFirestore(app)
  : null;
