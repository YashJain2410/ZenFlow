import { readFileSync } from 'node:fs';
import { buildForecastFeatures, forecastDates, hasAnswered, labelNextWeek, minimumHistoryDays, type ForecastHistory } from '../../src/wellness/forecast/features';

interface StudyParticipant {
  participant: string;
  history: ForecastHistory;
}

const participants = JSON.parse(readFileSync(process.argv[2], 'utf8')) as StudyParticipant[];
const rows = participants.flatMap(({ participant, history }) => {
  const days = Object.keys(history).sort();
  const through = days.at(-1);
  return days.flatMap(day => {
    if (!hasAnswered(history[day]?.episode) || !through) return [];
    const anchor = new Date(`${day}T12:00:00`);
    // Require the same documented follow-up for both classes.
    if (forecastDates(anchor).some(date => !hasAnswered(history[date]?.episode))) return [];
    const features = buildForecastFeatures(history, anchor);
    const outcome = labelNextWeek(history, anchor, through);
    if (outcome === null || features.answeredDays28 < minimumHistoryDays) return [];
    return [{ participant, day, ...features, outcome }];
  });
});

process.stdout.write(JSON.stringify(rows));
