import type { User } from 'firebase/auth';
import { accountStorageKey, readStored, writeStored } from '../lib/accountStorage';
import type { MantraSessionRecord, SessionStatus } from '../types/mantraSession';
import { PREDEFINED_MANTRAS } from '../data/mantras';

export interface HistorySession {
  _id: string;
  sessionId?: string;
  mantraId: string;
  customMantra?: string;
  duration: number;
  actualDuration: number;
  status: SessionStatus;
  moodBefore?: string;
  moodAfter?: string;
  reflection?: string;
  createdAt: string;
}

interface LocalSession {
  record: MantraSessionRecord;
  synced?: boolean;
}

function sessionPrefix(accountId: string) {
  return accountStorageKey(accountId, 'mantra:');
}

function listLocalSessions(accountId: string) {
  const prefix = sessionPrefix(accountId);
  try {
    return Object.keys(localStorage)
      .filter(key => key.startsWith(prefix))
      .flatMap(key => {
        const value = readStored<LocalSession | null>(key, null);
        return value?.record ? [{ key, ...value }] : [];
      })
      .sort((a, b) => b.record.completedAt.localeCompare(a.record.completedAt));
  } catch {
    return [];
  }
}

export function toHistorySession(record: MantraSessionRecord): HistorySession {
  return {
    _id: record.id,
    sessionId: record.id,
    mantraId: record.mantraId,
    customMantra: PREDEFINED_MANTRAS.some(mantra => mantra.id === record.mantraId)
      ? undefined : record.mantraTitle,
    duration: record.targetDurationSeconds ?? record.durationSeconds,
    actualDuration: record.durationSeconds,
    status: record.status ?? 'completed',
    moodAfter: record.feelingAfter,
    reflection: record.reflection,
    createdAt: record.completedAt,
  };
}

export function saveLocalSession(accountId: string, record: MantraSessionRecord) {
  const key = sessionPrefix(accountId) + record.id;
  const existing = readStored<LocalSession | null>(key, null);
  if (existing) return false;
  writeStored(key, { record } satisfies LocalSession);
  return true;
}

export function latestLocalSession(accountId: string) {
  return listLocalSessions(accountId)[0]?.record ?? null;
}

const syncing = new Map<string, Promise<void>>();

export function syncMantraSessions(accountId: string, user: User) {
  const pending = syncing.get(accountId);
  if (pending) return pending;

  const sync = (async () => {
    const attempted = new Set<string>();
    let token: string | undefined;
    for (;;) {
      const next = listLocalSessions(accountId).reverse().find(session => !session.synced && !attempted.has(session.key));
      if (!next) return;
      const { key, record } = next;
      attempted.add(key);
      token ??= await user.getIdToken();
      const response = await fetch('/api/mantra/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ...toHistorySession(record), audioMode: record.audioMode }),
        signal: AbortSignal.timeout(7000),
      });
      // Preserve rejected records in local history and continue syncing other sessions.
      if (response.status === 400) continue;
      if (!response.ok) return;
      writeStored(key, { record, synced: true } satisfies LocalSession);
    }
  })().catch(() => {
    // The saved records remain queued when the connection or storage is unavailable.
  }).finally(() => { syncing.delete(accountId); });

  syncing.set(accountId, sync);
  return sync;
}

export async function loadMantraHistory(accountId: string, user: User | null, signal: AbortSignal) {
  const local = listLocalSessions(accountId).map(({ record }) => toHistorySession(record));
  if (!user) return { sessions: local, isOffline: false };

  try {
    const token = await user.getIdToken();
    const response = await fetch('/api/mantra/sessions?limit=100', {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
    });
    if (!response.ok) throw new Error('Session history is unavailable');

    const { sessions }: { sessions: HistorySession[] } = await response.json();
    const merged = new Map(local.map(session => [session.sessionId, session]));
    for (const session of sessions) merged.set(session.sessionId ?? session._id, session);
    return {
      sessions: [...merged.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      isOffline: false,
    };
  } catch {
    return { sessions: local, isOffline: true };
  }
}

export function getMantraTitle(session: HistorySession) {
  return PREDEFINED_MANTRAS.find(mantra => mantra.id === session.mantraId)?.title
    ?? session.customMantra ?? 'Custom Mantra';
}

function localDay(timestamp: string | Date) {
  const date = new Date(timestamp);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

export function getMantraStats(sessions: HistorySession[], today = new Date()) {
  const completed = sessions.filter(session => session.status === 'completed');
  const counts = new Map<string, number>();
  const practicedDays = new Set<number>();
  let totalSeconds = 0;

  for (const session of completed) {
    const title = getMantraTitle(session);
    counts.set(title, (counts.get(title) ?? 0) + 1);
    practicedDays.add(localDay(session.createdAt));
    totalSeconds += session.actualDuration;
  }

  const day = new Date(today);
  day.setHours(0, 0, 0, 0);
  if (!practicedDays.has(day.getTime())) day.setDate(day.getDate() - 1);
  let streak = 0;
  while (practicedDays.has(day.getTime())) {
    streak += 1;
    day.setDate(day.getDate() - 1);
  }

  return {
    totalSessions: completed.length,
    totalMinutes: Math.floor(totalSeconds / 60),
    streak,
    mostUsedMantra: [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'None yet',
  };
}
