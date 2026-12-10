import test from 'node:test';
import assert from 'node:assert/strict';
import { breathingWeek } from '../src/wellness/breathe/breathLog';

test('the home breathing week combines practice by local date and includes empty days', () => {
  const recent = breathingWeek([
    { date: '2025-12-27', seconds: 60 },
    { date: '2025-12-28', seconds: 30 },
    { date: '2026-01-02', seconds: 15 },
    { date: '2026-01-03', seconds: 40 },
    { date: '2026-01-03', seconds: 60 },
    { date: '2026-01-04', seconds: 60 },
  ], new Date(2026, 0, 3, 12));

  assert.equal(recent.length, 7);
  assert.deepEqual(recent[0], { date: '2025-12-28', seconds: 30 });
  assert.deepEqual(recent[1], { date: '2025-12-29', seconds: 0 });
  assert.deepEqual(recent.at(-1), { date: '2026-01-03', seconds: 100 });
  assert.equal(recent.filter(day => day.seconds > 0).length, 3);
});
