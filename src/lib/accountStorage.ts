export function readStored<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : ((JSON.parse(value) as T) ?? fallback);
  } catch {
    return fallback;
  }
}

export function writeStored(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value));
}

export function accountStorageKey(accountId: string, area: string) {
  return `zenflow:${encodeURIComponent(accountId)}:${area}`;
}
