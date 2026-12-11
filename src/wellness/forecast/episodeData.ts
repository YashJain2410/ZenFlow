import { dateKey, updateDevice } from '../localData';

export type EpisodeAnswer = 'yes' | 'no' | 'skipped';
export interface EpisodeReport {
  answer: EpisodeAnswer;
  recordedAt: string;
}
export type EpisodeReports = Record<string, EpisodeReport>;

export const episodeArea = 'episode-check-ins';
export const emptyEpisodeReports: EpisodeReports = {};

export function saveEpisodeReport(accountId: string, answer: EpisodeAnswer, now = new Date()) {
  updateDevice(accountId, episodeArea, emptyEpisodeReports, current => ({
    ...current,
    [dateKey(now)]: { answer, recordedAt: now.toISOString() },
  }));
}
