import type { User } from 'firebase/auth';
import {
  collection, doc, getDocs, limit, onSnapshot, orderBy, query, runTransaction,
  serverTimestamp, Timestamp, type DocumentData, type DocumentReference, type Transaction,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { MantraSessionRecord } from '../types/mantraSession';

export type StressLevel = 'low' | 'normal' | 'high' | 'crisis';

export interface WellnessProfile {
  userName: string;
  photoURL: string;
  calmScore: number;
  streak: number;
  mood: string;
  lastEntry: string;
  stressLevel: StressLevel;
  lastMantraSession?: MantraSessionRecord;
}

export interface DiaryEntry {
  id: string;
  title: string;
  content: string;
  mood: string;
  timestamp: string;
}

export interface ExposureStep {
  id: string;
  title: string;
  completed: boolean;
  order: number;
}

export const defaultSteps: ExposureStep[] = [
  { id: '1', title: 'Visit a quiet cafe', completed: false, order: 1 },
  { id: '2', title: 'Drive for 15 minutes', completed: false, order: 2 },
  { id: '3', title: 'Sit in a crowded mall', completed: false, order: 3 },
  { id: '4', title: 'Order food in person', completed: false, order: 4 },
  { id: '5', title: 'Attend a small social gathering', completed: false, order: 5 },
];

export function defaultProfile(user: User | null): WellnessProfile {
  return {
    userName: user?.displayName || user?.email?.split('@')[0] || (user ? 'User' : 'Guest'),
    photoURL: user?.photoURL || '',
    calmScore: 0,
    streak: 0,
    mood: 'Neutral',
    lastEntry: 'No entries yet',
    stressLevel: 'normal',
  };
}

function userDocument(uid: string) {
  if (!db) throw new Error('Firestore is unavailable');
  return doc(db, 'users', uid);
}

export function subscribeToProfile(user: User, onChange: (data: WellnessProfile) => void) {
  return onSnapshot(userDocument(user.uid), snapshot => {
    onChange({ ...defaultProfile(user), ...snapshot.data() });
  }, () => console.warn('Could not load the ZenFlow profile'));
}

function writeProfile(
  transaction: Transaction,
  ref: DocumentReference,
  user: User,
  existing: DocumentData | undefined,
  changes: Partial<WellnessProfile>,
) {
  transaction.set(ref, {
    ...(existing ? {} : {
      ...defaultProfile(user), uid: user.uid, email: user.email ?? '', createdAt: serverTimestamp(),
    }),
    ...changes,
  }, { merge: true });
}

export function saveCloudProfile(
  user: User,
  changes: Partial<WellnessProfile>,
  writeRelated?: (transaction: Transaction) => void,
) {
  if (!db) throw new Error('Firestore is unavailable');
  const ref = userDocument(user.uid);
  return runTransaction(db, async transaction => {
    const snapshot = await transaction.get(ref);
    writeProfile(transaction, ref, user, snapshot.data(), changes);
    writeRelated?.(transaction);
  });
}

export function profileAfterPractice(
  current: WellnessProfile,
  session: MantraSessionRecord,
): Partial<WellnessProfile> {
  return {
    calmScore: Math.min(100, current.calmScore + (session.status === 'completed' ? 4 : 0)),
    lastEntry: `Mantra Calm (${session.mantraTitle})`,
    lastMantraSession: session,
    ...(session.feelingAfter?.toLowerCase().includes('calmer') ? { mood: '😇' } : {}),
  };
}

function mantraCollection(uid: string) {
  return collection(userDocument(uid), 'mantraSessions');
}

export function saveCloudPractice(user: User, session: MantraSessionRecord) {
  if (!db) throw new Error('Firestore is unavailable');
  const ref = userDocument(user.uid);
  const practice = doc(mantraCollection(user.uid), session.id);
  return runTransaction(db, async transaction => {
    const [profile, existing] = await Promise.all([transaction.get(ref), transaction.get(practice)]);
    if (existing.exists()) return;
    transaction.set(practice, {
      ...session, uid: user.uid, timestamp: Timestamp.fromDate(new Date(session.completedAt)),
    });
    const current = { ...defaultProfile(user), ...profile.data() };
    writeProfile(transaction, ref, user, profile.data(), profileAfterPractice(current, session));
  });
}

export async function loadCloudPractices(uid: string) {
  const snapshots = await getDocs(query(mantraCollection(uid), orderBy('timestamp', 'desc'), limit(100)));
  return snapshots.docs.flatMap(snapshot => {
    const data = snapshot.data();
    const date = typeof data.timestamp?.toDate === 'function' ? data.timestamp.toDate() : null;
    if (!date || !Number.isFinite(date.getTime()) || typeof data.mantraId !== 'string') return [];
    return [{
      ...data, id: snapshot.id, completedAt: date.toISOString(),
    } as MantraSessionRecord];
  });
}

export function saveCloudDiaryEntry(user: User, entry: DiaryEntry) {
  const ref = doc(collection(userDocument(user.uid), 'diary'), entry.id);
  return saveCloudProfile(user, { lastEntry: 'Just now', mood: entry.mood }, transaction => {
    transaction.set(ref, {
      uid: user.uid, title: entry.title, content: entry.content,
      mood: entry.mood, timestamp: Timestamp.fromDate(new Date(entry.timestamp)),
    });
  });
}

export function subscribeToDiary(uid: string, onChange: (entries: DiaryEntry[]) => void, onError: () => void) {
  const diary = query(collection(userDocument(uid), 'diary'), orderBy('timestamp', 'desc'));
  return onSnapshot(diary, snapshot => {
    onChange(snapshot.docs.map(entry => {
      const data = entry.data();
      return {
        id: entry.id, title: data.title, content: data.content, mood: data.mood,
        timestamp: data.timestamp?.toDate?.().toISOString() ?? '',
      };
    }));
  }, onError);
}

export function subscribeToExposure(uid: string, onChange: (steps: ExposureStep[]) => void, onError: () => void) {
  const steps = query(collection(userDocument(uid), 'exposureSteps'), orderBy('order'));
  return onSnapshot(steps, snapshot => {
    onChange(snapshot.docs.map(step => ({ ...step.data(), id: step.id } as ExposureStep)));
  }, onError);
}

export function diaryEntryDocument(uid: string, entryId: string) {
  return doc(userDocument(uid), 'diary', entryId);
}

export function exposureDocument(uid: string, stepId: string) {
  return doc(userDocument(uid), 'exposureSteps', stepId);
}
