import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { test } from 'node:test';
import type { Response } from 'express';
import jwt from 'jsonwebtoken';
import { requireAuth, type AuthRequest } from '../src/backend/middleware/auth';

test('Firebase authentication accepts a verified token scoped to the configured project', async context => {
  const projectId = 'zenflow-test';
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const previousProject = process.env.VITE_FIREBASE_PROJECT_ID;
  process.env.VITE_FIREBASE_PROJECT_ID = projectId;
  context.after(() => {
    if (previousProject === undefined) delete process.env.VITE_FIREBASE_PROJECT_ID;
    else process.env.VITE_FIREBASE_PROJECT_ID = previousProject;
  });
  const fetch = context.mock.method(globalThis, 'fetch', async () => Response.json({
    'firebase-test-key': publicKey.export({ format: 'pem', type: 'spki' }),
  }, { headers: { 'Cache-Control': 'public, max-age=3600' } }));

  const token = (audience: string, lifetime = 60) => jwt.sign({
    auth_time: Math.floor(Date.now() / 1000) - 10,
  }, privateKey, {
    algorithm: 'RS256', keyid: 'firebase-test-key', subject: 'verified-user',
    issuer: `https://securetoken.google.com/${audience}`, audience, expiresIn: lifetime,
  });

  async function authorize(value?: string) {
    const req = { headers: { authorization: value ? `Bearer ${value}` : undefined } } as AuthRequest;
    let status = 200;
    let nextCalls = 0;
    const response = { status(code: number) { status = code; return response; }, json() {} } as unknown as Response;
    await requireAuth(req, response, () => { nextCalls += 1; });
    return { status, nextCalls, userId: req.user?.id };
  }

  assert.deepEqual(await authorize(token(projectId)), { status: 200, nextCalls: 1, userId: 'verified-user' });
  for (const rejected of [undefined, 'invalid', token('another-project'), token(projectId, -1)]) {
    assert.deepEqual(await authorize(rejected), { status: 401, nextCalls: 0, userId: undefined });
  }
  assert.equal(fetch.mock.callCount(), 1);
});
