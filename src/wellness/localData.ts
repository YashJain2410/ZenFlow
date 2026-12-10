import { useCallback, useSyncExternalStore } from 'react';
import { accountStorageKey, readStored, writeStored } from '../lib/accountStorage';

const changeEvent = 'panicanchor:device-data';
const snapshots = new Map<string, { raw: string | null; value: unknown }>();

export function readDevice<T>(accountId: string, area: string, fallback: T): T {
  return readStored(accountStorageKey(accountId, area), fallback);
}

export function updateDevice<T>(accountId: string, area: string, fallback: T, update: (current: T) => T) {
  const key = accountStorageKey(accountId, area);
  const value = update(readStored(key, fallback));
  writeStored(key, value);
  window.dispatchEvent(new CustomEvent(changeEvent, { detail: key }));
  return value;
}

export function useDeviceData<T>(accountId: string, area: string, fallback: T) {
  const key = accountStorageKey(accountId, area);
  const subscribe = useCallback((notify: () => void) => {
    const localChange = (event: Event) => {
      if ((event as CustomEvent).detail === key) notify();
    };
    const otherTabChange = (event: StorageEvent) => {
      if (event.key === key || event.key === null) notify();
    };
    window.addEventListener(changeEvent, localChange);
    window.addEventListener('storage', otherTabChange);
    return () => {
      window.removeEventListener(changeEvent, localChange);
      window.removeEventListener('storage', otherTabChange);
    };
  }, [key]);

  return useSyncExternalStore(subscribe, () => {
    let raw: string | null;
    try { raw = localStorage.getItem(key); } catch { return fallback; }
    if (raw === null) return fallback;

    const last = snapshots.get(key);
    if (last?.raw === raw) return last.value as T;
    const value = readStored(key, fallback);
    snapshots.set(key, { raw, value });
    return value;
  });
}

export function dateKey(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function recentDates(days: number, today = new Date()) {
  const day = new Date(today);
  day.setHours(12, 0, 0, 0);
  day.setDate(day.getDate() - days + 1);
  return Array.from({ length: days }, () => {
    const key = dateKey(day);
    day.setDate(day.getDate() + 1);
    return key;
  });
}
