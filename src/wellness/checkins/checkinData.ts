import { nextDayStressNudge } from './stressModel';
import { recordActivity } from '../activity';
import { recentDates, updateDevice } from '../localData';

export interface CheckIn {
  sleepHours?: number;
  restingBpm?: number;
  hrvMs?: number;
  caffeine?: number;
  alcohol?: number;
  stress?: number;
  mood?: string;
  noise?: number;
  aqi?: number;
  temperature?: number;
  weather?: string;
}

export const checkInArea = 'anchor-check-ins';
export const emptyCheckIns: Record<string, CheckIn> = {};
export const checkInMoods = ['Steady', 'Neutral', 'Tense', 'Low'] as const;
export type CheckInMood = typeof checkInMoods[number];

export function saveCheckIn(accountId: string, day: string, observations: CheckIn, replaceObservations = false) {
  updateDevice(accountId, checkInArea, emptyCheckIns, current => ({
    ...current,
    [day]: { ...(replaceObservations ? { weather: current[day]?.weather } : current[day]), ...observations },
  }));
  recordActivity(accountId, 'check-in', day);
}

const symptoms = [
  { name: 'sleep', weight: 3, value: (item: CheckIn) => item.sleepHours === undefined ? null : Math.max(0, Math.min(1, (7.5 - item.sleepHours) / 4)) },
  { name: 'stress', weight: 3, value: (item: CheckIn) => item.stress === undefined ? null : item.stress / 4 },
  { name: 'caffeine', weight: 1, value: (item: CheckIn) => item.caffeine === undefined ? null : Math.min(1, item.caffeine / 5) },
  { name: 'alcohol', weight: 1, value: (item: CheckIn) => item.alcohol === undefined ? null : Math.min(1, item.alcohol / 4) },
  { name: 'noise', weight: 1, value: (item: CheckIn) => item.noise === undefined ? null : item.noise / 4 },
  { name: 'air quality', weight: 1, value: (item: CheckIn) => item.aqi === undefined ? null : Math.max(0, Math.min(1, (item.aqi - 50) / 150)) },
  { name: 'mood', weight: 2, value: (item: CheckIn) => item.mood === undefined ? null : ['Tense', 'Low'].includes(item.mood) ? 0.75 : item.mood === 'Steady' ? 0 : 0.25 },
];

function average(nums: number[]) {
  return nums.length ? nums.reduce((sum, n) => sum + n, 0) / nums.length : null;
}

export function buildWellnessOutlook(logs: Record<string, CheckIn>, today = new Date()) {
  const days = recentDates(7, today);
  const baselineDays = recentDates(28, today).slice(0, -7).map(day => logs[day] ?? {});
  const heartBaseline = baselineDays.flatMap(day => day.restingBpm ?? []);
  const hrvBaseline = baselineDays.flatMap(day => day.hrvMs ?? []);
  const bpm = heartBaseline.length >= 5 ? average(heartBaseline) : null;
  const hrv = hrvBaseline.length >= 5 ? average(hrvBaseline) : null;

  function dailyScore(item: CheckIn) {
    const observed = symptoms.flatMap(factor => {
      const value = factor.value(item);
      return value === null ? [] : [value * factor.weight];
    });
    if (item.restingBpm !== undefined && bpm !== null) observed.push(Math.max(0, Math.min(1, (item.restingBpm - bpm) / 20)));
    if (item.hrvMs !== undefined && hrv !== null) observed.push(Math.max(0, Math.min(1, (hrv - item.hrvMs) / Math.max(hrv, 1))));
    // Use a fixed scale so skipped inputs cannot inflate a score.
    return observed.length ? Math.round(100 * observed.reduce((sum, value) => sum + value, 0) / 14) : null;
  }

  const timeline = days.map(day => ({ day, score: dailyScore(logs[day] ?? {}) }));
  const available = timeline.flatMap(day => day.score ?? []);
  const week = available.length >= 3 ? Math.round(average(available)!) : null;
  const latest = logs[days.at(-1)!] ?? {};
  const suggestions: string[] = [];
  if (latest.stress !== undefined && latest.stress >= 3) suggestions.push('You logged higher stress today. Try a brief grounding or breathing break.');
  if (latest.sleepHours !== undefined && latest.sleepHours < 6.5) suggestions.push('You logged a shorter night. Consider adding some downtime today.');
  if (latest.caffeine !== undefined && latest.caffeine >= 3) suggestions.push('Notice how you feel after caffeine. A lower-caffeine option may suit your next break.');
  if (latest.alcohol !== undefined && latest.alcohol >= 2) suggestions.push('You logged alcohol today. See if an alcohol-free option feels better for your next break.');
  if (latest.noise !== undefined && latest.noise >= 3) suggestions.push('You logged a loud environment. Take a quieter break if one is available.');
  if (latest.aqi !== undefined && latest.aqi >= 101) suggestions.push('The local US air-quality index is elevated. Consider indoor practice.');
  if (latest.temperature !== undefined && (latest.temperature >= 32 || latest.temperature <= 0)) suggestions.push('You logged very warm or cold weather. Choose a comfortable place for a break.');
  if (nextDayStressNudge(logs, today) && !suggestions.some(message => message.includes('higher stress'))) {
    suggestions.push('On days with similar check-ins, you often logged more stress the next day. If it helps, leave time for a short reset.');
  }
  return { timeline, week, daysLogged: available.length, suggestions };
}
