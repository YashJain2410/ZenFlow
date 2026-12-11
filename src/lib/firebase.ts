import { initializeApp, getApps, getApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const env = import.meta.env;
const sameOriginEmulator = env.DEV && env.VITE_FIREBASE_AUTH_EMULATOR_SAME_ORIGIN === 'true';
const emulator = env.DEV ? (sameOriginEmulator ? window.location.origin : env.VITE_FIREBASE_AUTH_EMULATOR_URL?.trim()) : undefined;
export const isAuthEmulated = Boolean(emulator);
const apiKey = sameOriginEmulator ? 'AIzaZenFlowEmulator' : env.VITE_FIREBASE_API_KEY?.trim();
const projectId = sameOriginEmulator ? 'demo-zenflow' : env.VITE_FIREBASE_PROJECT_ID?.trim();
export const isFirebaseConfigured = Boolean(
  apiKey && /^AIza[\w-]+$/.test(apiKey) && projectId && /^[\w-]+$/.test(projectId)
);

const app = isFirebaseConfigured ? (getApps().length ? getApp() : initializeApp(sameOriginEmulator ? {
  apiKey, projectId, authDomain: window.location.host,
} : {
  apiKey,
  projectId,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || `${projectId}.firebaseapp.com`,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
  measurementId: env.VITE_FIREBASE_MEASUREMENT_ID,
})) : null;

const databaseId = env.VITE_FIREBASE_DATABASE_ID;
export const auth = app ? getAuth(app) : null;
if (auth && emulator && !auth.emulatorConfig) {
  connectAuthEmulator(auth, emulator);
}
export const db = app && !isAuthEmulated
  ? databaseId && databaseId !== '(default)' ? getFirestore(app, databaseId) : getFirestore(app)
  : null;
