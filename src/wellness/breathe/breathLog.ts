import { dateKey, recentDates, updateDevice } from '../localData';
import { recordActivity } from '../activity';

export const breathLogArea = 'breathing-practices';
interface BreathingPractice { id: string; date: string; seconds: number }
export const emptyBreathLog: BreathingPractice[] = [];

export function breathingWeek(practices: readonly Pick<BreathingPractice, 'date' | 'seconds'>[], today = new Date()) {
  const dailySeconds = new Map<string, number>();
  for (const practice of practices) dailySeconds.set(practice.date, (dailySeconds.get(practice.date) ?? 0) + practice.seconds);
  return recentDates(7, today).map(date => ({ date, seconds: dailySeconds.get(date) ?? 0 }));
}

export function saveBreathing(accountId: string, seconds: number) {
  const id = typeof crypto.randomUUID === 'function' ? crypto.randomUUID()
    : Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
  updateDevice(accountId, breathLogArea, emptyBreathLog, current =>
    [{ id, date: dateKey(), seconds: Math.floor(seconds) }, ...current].slice(0, 2000));
  recordActivity(accountId, 'breathing', id);
}
