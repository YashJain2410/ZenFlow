import { readDevice, updateDevice } from '../localData';

export function deviceToken(accountId: string, kind: 'community' | 'learning') {
  const key = `${kind}-device-token`;
  return readDevice(accountId, key, '') || updateDevice(accountId, key, '', value =>
    value || crypto.randomUUID().replaceAll('-', '') + crypto.randomUUID().replaceAll('-', ''));
}

export async function anchorRequest<T>(path: string, options: {
  token?: string; method?: string; body?: object; signal?: AbortSignal;
} = {}): Promise<T> {
  const response = await fetch('/api/anchor' + path, {
    method: options.method ?? 'GET',
    headers: {
      ...(options.token ? { 'X-Anchor-Device': options.token } : {}),
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
    signal: options.signal ?? AbortSignal.timeout(7000),
  });
  if (response.status === 204) return undefined as T;
  const payload = await response.json();
  if (!response.ok) throw new Error(typeof payload.detail === 'string' ? payload.detail : 'The service could not process the request.');
  return payload as T;
}
