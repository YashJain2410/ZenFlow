import test from 'node:test';
import assert from 'node:assert/strict';
import { dateKey, recentDates } from '../src/wellness/localData';
import type { EpisodeReports } from '../src/wellness/forecast/episodeData';
import { buildForecastFeatures, forecastDates, labelNextWeek, type ForecastHistory } from '../src/wellness/forecast/features';
import { estimateEpisodeOutlook, scoreResearchModel } from '../src/wellness/forecast/episodeForecast';

test('forecast spans seven local calendar days across daylight saving and year boundaries', () => {
  assert.deepEqual(forecastDates(new Date(2025, 11, 30)), [
    '2025-12-31', '2026-01-01', '2026-01-02', '2026-01-03', '2026-01-04', '2026-01-05', '2026-01-06',
  ]);
  const crossingDst = forecastDates(new Date(2026, 2, 6));
  assert.equal(crossingDst.length, 7);
  assert.equal(crossingDst.at(-1), '2026-03-13');
});

test('labels require a closed window and explicit negatives', () => {
  const anchor = new Date(2026, 0, 1);
  const days = forecastDates(anchor);
  const history: ForecastHistory = Object.fromEntries(days.map(day => [day, { episode: 'no' }]));
  assert.equal(labelNextWeek(history, anchor, '2026-01-08'), 0);
  history[days[1]].episode = 'skipped';
  assert.equal(labelNextWeek(history, anchor, '2026-01-08'), null);
  history[days[4]].episode = 'yes';
  assert.equal(labelNextWeek(history, anchor, '2026-01-07'), null);
  assert.equal(labelNextWeek(history, anchor, '2026-01-08'), 1);
});

test('features ignore future data and preserve missingness', () => {
  const history: ForecastHistory = {
    '2026-01-01': { episode: 'yes', sleepHours: 7 },
    '2026-01-02': { episode: 'no', sleepHours: 6 },
    '2026-01-03': { episode: 'skipped', sleepHours: 0 },
    '2026-01-04': { episode: 'yes', sleepHours: 23 },
  };
  const features = buildForecastFeatures(history, new Date(2026, 0, 3));
  assert.equal(features.episodeDays7, 1);
  assert.equal(features.answeredDays28, 2);
  assert.equal(features.sleepDays7, 2);
  assert.equal(features.meanSleepHours7, 6.5);
  assert.equal(buildForecastFeatures({}, new Date(2026, 0, 3)).meanSleepHours7, null);
});

test('browser inference matches scikit-learn on the synthetic parity fixture', () => {
  const score = scoreResearchModel({
    episodeDays7: 1, answeredDays7: 5, episodeDays28: 2, answeredDays28: 16,
    meanSleepHours7: null, sleepDays7: 0,
  });
  assert.ok(score !== null);
  assert.ok(Math.abs(score - 0.4469253147148189) < 1e-10);
});

test('routine app views hide the research score and the preview abstains on sparse data', () => {
  const now = new Date(2026, 0, 12, 10);
  const anchor = new Date(2026, 0, 11, 23);
  const reports: EpisodeReports = Object.fromEntries(recentDates(7, anchor).map(day => [
    day, { answer: 'no', recordedAt: new Date(`${day}T18:00:00`).toISOString() },
  ]));
  assert.equal(estimateEpisodeOutlook({}, reports, now).status, 'research-only');
  assert.equal(estimateEpisodeOutlook({}, {}, now, true).status, 'insufficient-data');

  const forecast = estimateEpisodeOutlook({}, reports, now, true);
  assert.equal(forecast.status, 'estimate');
  if (forecast.status !== 'estimate') throw new Error('Expected a research forecast');
  assert.equal(forecast.asOf, '2026-01-11');
  assert.equal(forecast.start, '2026-01-12');
  assert.equal(forecast.end, '2026-01-18');

  reports[dateKey(anchor)].recordedAt = new Date(2026, 0, 13).toISOString();
  assert.equal(estimateEpisodeOutlook({}, reports, now, true).status, 'insufficient-data');
});
