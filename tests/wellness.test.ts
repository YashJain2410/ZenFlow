import test from 'node:test';
import assert from 'node:assert/strict';
import { activityStreak } from '../src/wellness/activity';
import { buildWellnessOutlook } from '../src/wellness/checkins/checkinData';
import { parseWearables, mergeWearables } from '../src/wellness/checkins/wearableImport';
import { estimatePulse } from '../src/wellness/crisis/pulseSignal';
import { typicalRecoveryMinutes, type RecoveryEntry } from '../src/wellness/crisis/recoveryHistory';
import { recentDates } from '../src/wellness/localData';
import type { JournalEntry } from '../src/wellness/recovery/Journal';
import { suggestedScenario } from '../src/wellness/tools/practicePlan';
import { randomizePractice } from '../src/wellness/tools/practicePreferences';

test('weekly outlook requires enough observed days and gives grounded suggestions', () => {
  const today = new Date(2026, 11, 10, 12);
  assert.equal(buildWellnessOutlook({}, today).week, null);
  assert.equal(buildWellnessOutlook({ '2026-12-10': { stress: 4 } }, today).week, null);
  const output = buildWellnessOutlook({
    '2026-12-08': { sleepHours: 8, stress: 0 },
    '2026-12-09': { sleepHours: 6, stress: 2 },
    '2026-12-10': { stress: 4, mood: 'Tense', noise: 4, alcohol: 2, aqi: 110, temperature: 35 },
  }, today);
  assert.equal(output.daysLogged, 3);
  assert.equal(output.timeline[0].score, null);
  assert.equal(output.timeline.at(-1)?.day, '2026-12-10');
  assert(output.week !== null && output.week > 0 && output.week <= 100);
  assert(output.suggestions.some(line => line.includes('air-quality')));
  assert(output.suggestions.some(line => line.includes('higher stress')));
});

test('dates cross year boundaries using local calendar days', () => {
  const now = new Date(2027, 0, 2, 15);
  assert.deepEqual(recentDates(3, now), ['2026-12-31', '2027-01-01', '2027-01-02']);
  assert.equal(activityStreak([
    { id: 'a', kind: 'journal', day: '2027-01-01' },
    { id: 'b', kind: 'meditation', day: '2026-12-31' },
    { id: 'c', kind: 'game', day: '2026-12-29' },
  ], now), 2);
});

test('wearable JSON and CSV reject bad fields and keep existing manual values', () => {
  const imported = parseWearables(JSON.stringify({ days: [
    { date: '2026-12-10', hrvMs: 40, restingBpm: 72, sleepHours: -10 },
    { date: '2026-02-30', sleepHours: 8 },
    null,
  ] }));
  const csv = parseWearables('date,sleepHours,restingBpm,hrvMs\n2026-12-09,7.5,,43\n2026-12-10,7.2,74,50');
  assert.deepEqual(imported, [{ date: '2026-12-10', hrvMs: 40, restingBpm: 72 }]);
  assert.deepEqual(mergeWearables({ '2026-12-10': { stress: 3, sleepHours: 8 } }, csv), {
    '2026-12-09': { sleepHours: 7.5, hrvMs: 43 },
    '2026-12-10': { stress: 3, sleepHours: 8, hrvMs: 50, restingBpm: 74 },
  });
});

test('Apple Health import merges overlapping actual sleep and ignores in-bed time', () => {
  const xml = `<?xml version="1.0"?><HealthData>
    <Record type="HKCategoryTypeIdentifierSleepAnalysis" value="HKCategoryValueSleepAnalysisAsleepCore" startDate="2026-12-09 23:00:00 +0530" endDate="2026-12-10 03:00:00 +0530"/>
    <Record type="HKCategoryTypeIdentifierSleepAnalysis" value="HKCategoryValueSleepAnalysisAsleepDeep" startDate="2026-12-10 02:00:00 +0530" endDate="2026-12-10 05:00:00 +0530"/>
    <Record type="HKCategoryTypeIdentifierSleepAnalysis" value="HKCategoryValueSleepAnalysisInBed" startDate="2026-12-09 22:00:00 +0530" endDate="2026-12-10 08:00:00 +0530"/>
    <Record type="HKQuantityTypeIdentifierRestingHeartRate" unit="count/min" value="63" startDate="2026-12-10 09:00:00 +0530"/>
  </HealthData>`;
  assert.deepEqual(parseWearables(xml), [{ date: '2026-12-10', sleepHours: 6, restingBpm: 63 }]);
});

test('pulse estimator tracks a clean optical signal and rejects weak, clipped, short, or conflicting data', () => {
  const make = (value: (time: number) => number, count = 285) =>
    Array.from({ length: count }, (_, i) => {
      const time = i / 30 + (i % 3) * 0.0005;
      return { seconds: time, value: value(time) };
    });
  for (const bpm of [54, 72, 111]) {
    const signal = make(time => 121 + time * 0.04 + 2 * Math.sin(2 * Math.PI * bpm * time / 60));
    const actual = estimatePulse(signal);
    assert(actual !== null && Math.abs(actual - bpm) <= 1);
  }
  assert.equal(estimatePulse(make(() => 121)), null);
  assert.equal(estimatePulse(make(() => 255)), null);
  assert.equal(estimatePulse(make(time => 130 + Math.sin(7 * time), 60)), null);
  assert.equal(estimatePulse(make(time => 130 + 2 * Math.sin(2 * Math.PI * 1.1 * time) + 2 * Math.sin(2 * Math.PI * 1.7 * time))), null);
});

test('recovery summary uses reported times and shows no estimate from fewer than three', () => {
  const records = [4, 7, 12, 9].map((minutes, i): RecoveryEntry =>
    ({ id: String(i), minutes, startedAt: '2026-12-10T01:00:00Z', source: 'self-report' }));
  assert.equal(typicalRecoveryMinutes(records.slice(0, 2)), null);
  assert.equal(typicalRecoveryMinutes(records), 8);
});

test('practice choices use recent local triggers, and federated votes are randomized', () => {
  const entry = (trigger: string): JournalEntry => ({
    id: trigger, kind: 'panic', date: '2026-12-10', title: '', thoughts: '', trigger,
    feelings: '', helped: '', audio: false, image: false,
  });
  assert.equal(suggestedScenario([]), 'waiting');
  assert.equal(suggestedScenario([entry('train'), entry('bus'), entry('crowds')]), 'travel');
  assert.equal(randomizePractice('meditation', 0.59), 'meditation');
  assert.equal(randomizePractice('meditation', 0.61), 'practice');
  assert.equal(randomizePractice('meditation', 0.9), 'game');
});

test('the local stress model abstains on sparse data and can learn a consistent observed pattern', async () => {
  const { nextDayStressNudge } = await import('../src/wellness/checkins/stressModel');
  const today = new Date(2026, 11, 10, 12);
  const days = recentDates(51, today);
  const entries = Object.fromEntries(days.map((day, index) => [day, {
    sleepHours: index % 2 ? 9 : 3,
    caffeine: index % 2 ? 0 : 6,
    stress: index % 2 ? 4 : 0,
  }]));
  assert.equal(nextDayStressNudge({}, today), false);
  assert.equal(nextDayStressNudge(entries, today), true);
});
