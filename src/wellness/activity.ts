import { dateKey, updateDevice } from './localData';

export const activityArea = 'anchor-activity';

export interface Activity {
  id: string;
  kind: 'check-in' | 'journal' | 'exposure' | 'meditation' | 'practice' | 'game' | 'recovery' | 'mantra' | 'breathing';
  day: string;
}

export const emptyActivity: Activity[] = [];

export function recordActivity(accountId: string, kind: Activity['kind'], reference: string = crypto.randomUUID()) {
  const id = `${kind}:${reference}`;
  try {
    updateDevice(accountId, activityArea, emptyActivity, current => current.some(entry => entry.id === id)
      ? current : [{ id, kind, day: dateKey() }, ...current].slice(0, 2000));
  } catch {
    // A completed exercise remains useful when device storage is full.
  }
}

export function activityStreak(entries: Activity[], today = new Date()) {
  const days = new Set(entries.map(entry => entry.day));
  const cursor = new Date(today);
  cursor.setHours(12, 0, 0, 0);
  if (!days.has(dateKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (days.has(dateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}
