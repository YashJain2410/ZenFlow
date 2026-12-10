import { updateDevice } from '../localData';

export const recoveryArea = 'recovery-history';
export interface RecoveryEntry {
  id: string;
  startedAt: string;
  minutes: number;
  source: 'self-report';
}
export const emptyRecoveries: RecoveryEntry[] = [];

export function typicalRecoveryMinutes(entries: RecoveryEntry[]) {
  const samples = entries.slice(0, 10).map(entry => entry.minutes)
    .filter(minutes => Number.isFinite(minutes) && minutes >= 1 && minutes <= 180)
    .sort((a, b) => a - b);
  if (samples.length < 3) return null;
  const middle = Math.floor(samples.length / 2);
  return samples.length % 2 ? samples[middle] : Math.round((samples[middle - 1] + samples[middle]) / 2);
}

export function saveRecovery(accountId: string, startedAt: number, minutes: number) {
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 180) throw new Error('Enter 1 to 180 minutes.');
  const id = new Date(startedAt).toISOString();
  updateDevice(accountId, recoveryArea, emptyRecoveries, entries => [
    { id, startedAt: id, minutes, source: 'self-report' as const },
    ...entries.filter(entry => entry.id !== id),
  ].slice(0, 365));
  return id;
}
