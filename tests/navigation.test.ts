import test from 'node:test';
import assert from 'node:assert/strict';
import { destinations, mainDestination, screenFromHash, screenHash, type Screen } from '../src/navigation/screens';

test('every screen has a unique link that opens the intended destination', () => {
  const screens = Object.keys(destinations) as Screen[];
  assert.equal(new Set(screens.map(screenHash)).size, screens.length);
  for (const screen of screens) assert.equal(screenFromHash(screenHash(screen)), screen);
  assert.equal(screenFromHash(''), 'home');
  assert.equal(screenFromHash('#/unknown'), 'home');
});

test('tool pages select Tools and Settings selects Profile', () => {
  assert.equal(mainDestination('recovery'), 'tools');
  assert.equal(mainDestination('chat'), 'tools');
  assert.equal(mainDestination('settings'), 'profile');
  assert.equal(mainDestination('relief'), 'relief');
});
