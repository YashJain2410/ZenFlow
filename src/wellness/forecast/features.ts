import { dateKey, recentDates } from '../localData';
import type { EpisodeAnswer } from './episodeData';

export const horizonDays = 7;
export const minimumHistoryDays = 7;

export interface ForecastDay {
  episode?: EpisodeAnswer;
  sleepHours?: number;
}
export type ForecastHistory = Record<string, ForecastDay>;

export const featureNames = [
  'episodeDays7', 'answeredDays7', 'episodeDays28', 'answeredDays28',
  'meanSleepHours7', 'sleepDays7',
] as const;

export type FeatureName = typeof featureNames[number];
export type ForecastFeatures = Record<FeatureName, number | null>;

export function hasAnswered(answer?: EpisodeAnswer) {
  return answer === 'yes' || answer === 'no';
}

function offsetDate(date: Date, offset: number) {
  const result = new Date(date);
  result.setHours(12, 0, 0, 0);
  result.setDate(result.getDate() + offset);
  return result;
}

export function forecastDates(anchor: Date) {
  return recentDates(horizonDays, offsetDate(anchor, horizonDays));
}

export function labelNextWeek(history: ForecastHistory, anchor: Date, through: string): 0 | 1 | null {
  const days = forecastDates(anchor);
  if (days.at(-1)! > through) return null;
  const answers = days.map(day => history[day]?.episode);
  if (answers.includes('yes')) return 1;
  return answers.every(answer => answer === 'no') ? 0 : null;
}

export function buildForecastFeatures(history: ForecastHistory, anchor: Date): ForecastFeatures {
  const days = recentDates(28, anchor).map(day => history[day]);
  const week = days.slice(-horizonDays);
  const answered = (day?: ForecastDay) => hasAnswered(day?.episode);
  const episodes = (day?: ForecastDay) => day?.episode === 'yes';
  const sleep = week.flatMap(day => {
    const hours = day?.sleepHours;
    return hours !== undefined && Number.isFinite(hours) && hours > 0 && hours <= 24 ? [hours] : [];
  });
  return {
    episodeDays7: week.filter(episodes).length,
    answeredDays7: week.filter(answered).length,
    episodeDays28: days.filter(episodes).length,
    answeredDays28: days.filter(answered).length,
    meanSleepHours7: sleep.length ? sleep.reduce((sum, hours) => sum + hours, 0) / sleep.length : null,
    sleepDays7: sleep.length,
  };
}

export function forecastWindow(anchor: Date) {
  return { asOf: dateKey(anchor), start: dateKey(offsetDate(anchor, 1)), end: dateKey(offsetDate(anchor, horizonDays)) };
}
