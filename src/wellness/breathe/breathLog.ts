import { dateKey, updateDevice } from '../localData';
import { recordActivity } from '../activity';

export const breathLogArea = 'breathing-practices';
export const emptyBreathLog: { id: string; date: string; seconds: number }[] = [];

export function saveBreathing(accountId: string, seconds: number) {
  const id = crypto.randomUUID();
  updateDevice(accountId, breathLogArea, emptyBreathLog, current =>
    [{ id, date: dateKey(), seconds: Math.floor(seconds) }, ...current].slice(0, 2000));
  recordActivity(accountId, 'breathing', id);
}
