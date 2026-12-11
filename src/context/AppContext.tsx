import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  createUserWithEmailAndPassword, GoogleAuthProvider, onAuthStateChanged,
  signInWithEmailAndPassword, signInWithPopup, sendPasswordResetEmail, signOut, type User,
} from 'firebase/auth';
import { deleteDoc, setDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { accountStorageKey, readStored, writeStored } from '../lib/accountStorage';
import {
  defaultProfile, defaultSteps, diaryEntryDocument, exposureDocument,
  profileAfterPractice, saveCloudDiaryEntry, saveCloudPractice, saveCloudProfile, subscribeToDiary, subscribeToExposure, subscribeToProfile,
  type DiaryEntry, type ExposureStep, type StressLevel, type WellnessProfile,
} from '../services/wellnessProfile';
import { latestLocalSession, saveLocalSession, syncMantraSessions } from '../services/mantraHistory';
import { recordActivity } from '../wellness/activity';
import type { MantraSessionRecord } from '../types/mantraSession';

export type { StressLevel } from '../services/wellnessProfile';

const DEMO_LOGIN_KEY = 'zenflow:demo-active';

function rememberDemo(active: boolean) {
  try { writeStored(DEMO_LOGIN_KEY, active); } catch { /* The choice still applies in this tab. */ }
}

const AuthContext = createContext<{
  firebaseUser: User | null;
  accountId: string | null;
  loading: boolean;
  loginWithEmail: (email: string, password: string, createAccount: boolean) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  enterDemo: () => void;
  logoutUser: () => Promise<void>;
} | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [demo, setDemo] = useState(() => readStored(DEMO_LOGIN_KEY, false));
  const [loading, setLoading] = useState(Boolean(auth));

  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, user => {
      setFirebaseUser(user);
      setLoading(false);
      if (user) {
        setDemo(false);
        rememberDemo(false);
      }
    }, () => setLoading(false));
  }, []);

  const loginWithEmail = async (email: string, password: string, createAccount: boolean) => {
    if (!auth) throw new Error('Firebase sign-in is unavailable');
    const login = createAccount ? createUserWithEmailAndPassword : signInWithEmailAndPassword;
    await login(auth, email.trim(), password);
  };

  const loginWithGoogle = async () => {
    if (!auth) throw new Error('Firebase sign-in is unavailable');
    await signInWithPopup(auth, new GoogleAuthProvider());
  };

  const resetPassword = async (email: string) => {
    if (!auth) throw new Error('Firebase sign-in is unavailable');
    await sendPasswordResetEmail(auth, email.trim());
  };

  const enterDemo = () => {
    setDemo(true);
    rememberDemo(true);
  };

  const logoutUser = async () => {
    if (firebaseUser && auth) await signOut(auth);
    setDemo(false);
    rememberDemo(false);
  };

  const accountId = firebaseUser
    ? `firebase:${auth?.app.options.projectId}:${firebaseUser.uid}`
    : demo ? 'demo' : null;

  return (
    <AuthContext.Provider value={{ firebaseUser, accountId, loading, loginWithEmail, loginWithGoogle, resetPassword, enterDemo, logoutUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useZenFlowAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useZenFlowAuth requires AppProvider');
  return context;
}

interface AccountContextType extends WellnessProfile {
  accountId: string;
  setStressLevel: (level: StressLevel) => void;
  updateProfile: (data: Pick<WellnessProfile, 'userName' | 'photoURL'>) => Promise<void>;
  diaryEntries: DiaryEntry[];
  exposureSteps: ExposureStep[];
  therapyLoadError: boolean;
  addDiaryEntry: (title: string, content: string, mood?: string) => Promise<void>;
  deleteDiaryEntry: (entryId: string) => Promise<void>;
  toggleExposureStep: (stepId: string, completed: boolean) => Promise<void>;
  logMantraSession: (session: MantraSessionRecord) => void;
}

const AccountContext = createContext<AccountContextType | null>(null);

export function AccountProvider({ accountId, children }: { accountId: string; children: ReactNode }) {
  const { firebaseUser } = useZenFlowAuth();
  const profileKey = accountStorageKey(accountId, 'profile');
  const [profile, setProfile] = useState(() => readStored(profileKey, defaultProfile(firebaseUser)));
  const stressKey = accountStorageKey(accountId, 'stress-view');
  const [localStress, setLocalStress] = useState<StressLevel>(() => {
    const saved = readStored<StressLevel>(stressKey, 'normal');
    return saved === 'crisis' ? 'normal' : saved;
  });
  const [lastMantra, setLastMantra] = useState(() => latestLocalSession(accountId));
  const diaryKey = accountStorageKey(accountId, 'diary');
  const exposureKey = accountStorageKey(accountId, 'exposure');
  const [diaryEntries, setDiaryEntries] = useState(() => readStored<DiaryEntry[]>(diaryKey, []));
  const [exposureSteps, setExposureSteps] = useState(() => readStored(exposureKey, defaultSteps));
  const [therapyLoadError, setTherapyLoadError] = useState(false);

  useEffect(() => {
    if (!firebaseUser || !db) return;
    const uid = firebaseUser.uid;
    const onError = () => setTherapyLoadError(true);
    const unsubscribe = [
      subscribeToProfile(firebaseUser, setProfile),
      subscribeToDiary(uid, setDiaryEntries, onError),
      subscribeToExposure(uid, saved => {
        const byId = new Map(defaultSteps.concat(saved).map(step => [step.id, step]));
        setExposureSteps([...byId.values()].sort((a, b) => a.order - b.order));
      }, onError),
    ];
    const sync = () => { void syncMantraSessions(accountId, firebaseUser); };
    sync();
    window.addEventListener('online', sync);
    return () => {
      unsubscribe.forEach(stop => stop());
      window.removeEventListener('online', sync);
    };
  }, [accountId, firebaseUser]);

  const persistProfile = async (changes: Partial<WellnessProfile>) => {
    if (firebaseUser && db) {
      await saveCloudProfile(firebaseUser, changes);
    } else {
      const next = { ...readStored(profileKey, profile), ...changes };
      writeStored(profileKey, next);
      setProfile(next);
    }
  };

  const setStressLevel = (stressLevel: StressLevel) => {
    setLocalStress(stressLevel);
    try { writeStored(stressKey, stressLevel); } catch { /* The view still updates for this session. */ }
  };

  const addDiaryEntry = async (title: string, content: string, mood = 'Neutral') => {
    const entry: DiaryEntry = {
      id: crypto.randomUUID(), title, content, mood, timestamp: new Date().toISOString(),
    };
    if (firebaseUser && db) {
      await saveCloudDiaryEntry(firebaseUser, entry);
    } else {
      const next = [entry, ...readStored<DiaryEntry[]>(diaryKey, [])];
      writeStored(diaryKey, next);
      setDiaryEntries(next);
      setProfile({ ...profile, lastEntry: 'Just now', mood });
      try { await persistProfile({ lastEntry: 'Just now', mood }); } catch { /* The entry is saved. */ }
    }
  };

  const deleteDiaryEntry = async (entryId: string) => {
    if (firebaseUser && db) {
      await deleteDoc(diaryEntryDocument(firebaseUser.uid, entryId));
    } else {
      const next = readStored<DiaryEntry[]>(diaryKey, []).filter(entry => entry.id !== entryId);
      writeStored(diaryKey, next);
      setDiaryEntries(next);
    }
  };

  const toggleExposureStep = async (stepId: string, completed: boolean) => {
    const step = exposureSteps.find(candidate => candidate.id === stepId);
    if (!step) return;
    if (firebaseUser && db) {
      await setDoc(exposureDocument(firebaseUser.uid, stepId), {
        ...step, uid: firebaseUser.uid, completed,
      }, { merge: true });
    } else {
      const next = readStored(exposureKey, defaultSteps).map(candidate =>
        candidate.id === stepId ? { ...candidate, completed } : candidate
      );
      writeStored(exposureKey, next);
      setExposureSteps(next);
    }
  };

  const logMantraSession = (session: MantraSessionRecord) => {
    if (!saveLocalSession(accountId, session)) return;
    setLastMantra(session);
    if (session.status === 'completed') recordActivity(accountId, 'mantra', session.id);
    setProfile(current => ({ ...current, ...profileAfterPractice(current, session) }));
    if (firebaseUser && db) {
      void syncMantraSessions(accountId, firebaseUser);
      void saveCloudPractice(firebaseUser, session).catch(() => console.warn('Could not back up the practice to Firestore'));
    } else {
      const stored = readStored(profileKey, profile);
      try {
        writeStored(profileKey, { ...stored, ...profileAfterPractice(stored, session) });
      } catch { /* The session is saved. */ }
    }
  };

  return (
    <AccountContext.Provider value={{
      ...profile,
      accountId,
      stressLevel: localStress,
      lastMantraSession: lastMantra ?? profile.lastMantraSession,
      setStressLevel,
      updateProfile: persistProfile,
      diaryEntries, exposureSteps, therapyLoadError,
      addDiaryEntry, deleteDiaryEntry, toggleExposureStep, logMantraSession,
    }}>
      {children}
    </AccountContext.Provider>
  );
}

export function useAppContext() {
  const context = useContext(AccountContext);
  if (!context) throw new Error('useAppContext requires AccountProvider');
  return context;
}
