import { recentDates } from '../localData';
import type { CheckIn } from './checkinData';

interface Example { features: number[]; outcome: number }

function features(day?: CheckIn) {
  if (day?.sleepHours === undefined || day.caffeine === undefined || day.stress === undefined) return null;
  return [1, Math.min(day.sleepHours, 12) / 12, Math.min(day.caffeine, 6) / 6, day.stress / 4];
}

const sigmoid = (value: number) => 1 / (1 + Math.exp(-value));
function prediction(weights: number[], values: number[]) {
  return sigmoid(values.reduce((sum, value, index) => sum + value * weights[index], 0));
}

function averageLoss(examples: Example[], predict: (example: Example) => number) {
  return examples.reduce((sum, example) => sum + (predict(example) - example.outcome) ** 2, 0) / examples.length;
}

/**
 * Small on-device model of the user's next logged stress rating. Holdout
 * examples must beat a constant baseline before the model can add a nudge.
 */
export function nextDayStressNudge(records: Record<string, CheckIn>, today = new Date()) {
  const days = recentDates(60, today);
  const next = features(records[days.at(-1)!]);
  if (!next) return false;

  const examples = days.slice(0, -1).flatMap((day, index): Example[] => {
    const previous = features(records[day]);
    const observed = records[days[index + 1]]?.stress;
    return previous && observed !== undefined ? [{ features: previous, outcome: Number(observed >= 3) }] : [];
  });
  if (examples.length < 20) return false;
  const split = Math.floor(examples.length * 0.75);
  const training = examples.slice(0, split);
  const validation = examples.slice(split);
  const positives = training.reduce((sum, example) => sum + example.outcome, 0);
  if (positives < 4 || training.length - positives < 4 || new Set(validation.map(item => item.outcome)).size < 2) return false;

  const weights = [0, 0, 0, 0];
  for (let iteration = 0; iteration < 180; iteration += 1) {
    const gradient = [0, 0, 0, 0];
    for (const example of training) {
      const error = prediction(weights, example.features) - example.outcome;
      example.features.forEach((value, index) => { gradient[index] += error * value; });
    }
    weights.forEach((weight, index) => { weights[index] -= 0.6 * (gradient[index] / training.length + weight * 0.012); });
  }

  const baseline = positives / training.length;
  const modelLoss = averageLoss(validation, example => prediction(weights, example.features));
  const baselineLoss = averageLoss(validation, () => baseline);
  return modelLoss + 0.03 < baselineLoss && prediction(weights, next) >= 0.7;
}
