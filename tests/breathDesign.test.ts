import test from 'node:test';
import assert from 'node:assert/strict';
import { accents, knownAccent } from '../src/theme/accents';
import { breathAt, phases } from '../src/wellness/breathe/techniques';
import { authFeedback } from '../src/lib/authFeedback';

test('old and unsupported accents fall back to the reference purple', () => {
  assert.equal(knownAccent('#8DA891'), '#a4a3fc');
  assert.equal(knownAccent('#C0A8DF'), '#c0a8df');
  assert.equal(new Set(accents.map(choice => choice.value)).size, 6);
});

test('guided timing selects the correct phase across a cycle and skips zero holds', () => {
  const calm = phases(4, 0, 6);
  assert.equal(calm.length, 2);
  assert.deepEqual(breathAt(calm, 4.2), { phase: calm[1], remaining: 6 });
  assert.equal(breathAt(calm, 10).phase.label, 'Inhale');
  assert.equal(breathAt(phases(4, 7, 8), 6).phase.label, 'Hold gently');
});

test('sign-in gives specific domain and provider guidance and handles cancelled popups', () => {
  assert.match(authFeedback({ code: 'auth/unauthorized-domain' }), /Authorized domains/);
  assert.match(authFeedback({ code: 'auth/operation-not-allowed' }), /disabled/);
  assert.equal(authFeedback({ code: 'auth/popup-closed-by-user' }), '');
  assert.match(authFeedback({ code: 'auth/invalid-credential' }), /incorrect/);
});
