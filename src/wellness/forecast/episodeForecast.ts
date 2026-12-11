import type { CheckIn } from '../checkins/checkinData';
import { dateKey, recentDates } from '../localData';
import type { EpisodeReports } from './episodeData';
import { buildForecastFeatures, featureNames, forecastWindow, hasAnswered, horizonDays, minimumHistoryDays, type FeatureName, type ForecastFeatures, type ForecastHistory } from './features';
import model from './model.json';

const modelFeatures = model.features as FeatureName[];

export function scoreResearchModel(features: ForecastFeatures) {
  if (model.status !== 'research-only' || model.horizonDays !== horizonDays
    || modelFeatures.length === 0 || new Set(modelFeatures).size !== modelFeatures.length
    || modelFeatures.some(feature => !featureNames.includes(feature))
    || [model.impute, model.center, model.scale, model.weights].some(values =>
      values.length !== modelFeatures.length || values.some(value => !Number.isFinite(value)))
    || model.scale.some(value => value <= 0) || !Number.isFinite(model.intercept)) return null;

  const value = modelFeatures.reduce((sum, feature, index) => {
    const entry = features[feature];
    const input = entry !== null && Number.isFinite(entry) ? entry : model.impute[index];
    return sum + model.weights[index] * (input - model.center[index]) / model.scale[index];
  }, model.intercept);

  return Number.isFinite(value) ? 1 / (1 + Math.exp(-value)) : null;
}

export function estimateEpisodeOutlook(
  logs: Record<string, CheckIn>,
  reports: EpisodeReports,
  now: Date,
  allowResearch = false,
) {
  if (!allowResearch) return { status: 'research-only' } as const;

  const anchor = new Date(now);
  anchor.setHours(12, 0, 0, 0);
  anchor.setDate(anchor.getDate() - 1);
  const dates = recentDates(28, anchor);
  const history: ForecastHistory = {};
  for (const date of dates) {
    const report = reports[date];
    const recorded = report && Date.parse(report.recordedAt);
    history[date] = {
      episode: recorded !== undefined && recorded <= now.getTime() ? report.answer : undefined,
      sleepHours: logs[date]?.sleepHours,
    };
  }
  const features = buildForecastFeatures(history, anchor);
  const anchorAnswer = history[dateKey(anchor)]?.episode;
  if (features.answeredDays28 < minimumHistoryDays || !hasAnswered(anchorAnswer)) {
    return { status: 'insufficient-data' } as const;
  }

  const probability = scoreResearchModel(features);
  if (probability === null) return { status: 'research-only' } as const;
  return { status: 'estimate', probability, ...forecastWindow(anchor), modelVersion: model.version } as const;
}
