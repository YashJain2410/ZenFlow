import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import type { User } from 'firebase/auth';
import { getMantraStats, loadMantraHistory, saveLocalSession, syncMantraSessions } from '../src/services/mantraHistory';
import type { MantraSessionRecord } from '../src/types/mantraSession';

const practice: MantraSessionRecord = {
  id: 'practice-1',
  mantraId: 'om',
  mantraTitle: 'Om (Aum)',
  mantraText: 'Om',
  durationSeconds: 35,
  targetDurationSeconds: 35,
  repetitionCount: 5,
  completedAt: '2026-10-31T22:00:00-04:00',
  status: 'completed',
};

const originalFetch = globalThis.fetch;
const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');

function installStorage() {
  const entries: Record<string, unknown> = {
    getItem(key: string) { return entries[key] ?? null; },
    setItem(key: string, value: string) { entries[key] = value; },
  };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: entries });
}

afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage);
  else Reflect.deleteProperty(globalThis, 'localStorage');
});

test('local history keeps sessions, timestamps, and reflections scoped to the owning account', async () => {
  installStorage();
  localStorage.setItem('zenflow_offline_mantras', JSON.stringify([practice]));
  assert.equal(saveLocalSession('account-a', { ...practice, reflection: 'Quiet' }), true);
  assert.equal(saveLocalSession('account-a', practice), false);

  const signal = new AbortController().signal;
  const owner = await loadMantraHistory('account-a', null, signal);
  const other = await loadMantraHistory('account-b', null, signal);
  assert.equal(owner.sessions.length, 1);
  assert.equal(owner.sessions[0].createdAt, practice.completedAt);
  assert.equal(owner.sessions[0].reflection, 'Quiet');
  assert.deepEqual(other.sessions, []);
});

test('a failed upload stays queued, and a later sync handles newly saved records without duplicating history', async () => {
  installStorage();
  saveLocalSession('account-a', practice);
  const user = { getIdToken: async () => 'test-id-token' } as User;
  globalThis.fetch = async () => new Response(null, { status: 503 });
  await syncMantraSessions('account-a', user);

  const posts: string[] = [];
  globalThis.fetch = async (_url, request) => {
    const sent = JSON.parse(String(request?.body));
    posts.push(sent.sessionId);
    if (posts.length === 1) saveLocalSession('account-a', { ...practice, id: 'practice-2' });
    return new Response(null, { status: 201 });
  };
  await syncMantraSessions('account-a', user);
  await syncMantraSessions('account-a', user);
  assert.deepEqual(posts, ['practice-1', 'practice-2']);

  globalThis.fetch = async () => Response.json({ sessions: [{
    _id: 'database-id', sessionId: practice.id, mantraId: practice.mantraId,
    status: 'completed', createdAt: practice.completedAt, actualDuration: 35, duration: 35,
  }] });
  const result = await loadMantraHistory('account-a', user, new AbortController().signal);
  assert.equal(result.isOffline, false);
  assert.equal(result.sessions.length, 2);
  assert(result.sessions.some(session => session._id === 'database-id'));
});

test('statistics add seconds before converting to minutes and count consecutive calendar days', async () => {
  installStorage();
  saveLocalSession('account-a', { ...practice, completedAt: new Date(2026, 9, 31, 23).toISOString() });
  saveLocalSession('account-a', { ...practice, id: 'practice-2', completedAt: new Date(2026, 10, 1, 23).toISOString() });
  const { sessions } = await loadMantraHistory('account-a', null, new AbortController().signal);
  assert.deepEqual(getMantraStats(sessions, new Date(2026, 10, 2, 9)), {
    totalSessions: 2, totalMinutes: 1, streak: 2, mostUsedMantra: 'Om (Aum)',
  });
});
