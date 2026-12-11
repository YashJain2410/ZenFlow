import { useState } from 'react';
import { Card, Button } from '../../components/UI';
import type { CheckIn } from '../checkins/checkinData';
import { dateKey, useDeviceData } from '../localData';
import { episodeArea, emptyEpisodeReports, saveEpisodeReport, type EpisodeAnswer } from './episodeData';
import { estimateEpisodeOutlook } from './episodeForecast';

const choices = [
  { answer: 'yes', label: 'Yes' },
  { answer: 'no', label: 'No' },
  { answer: 'skipped', label: 'Skip' },
] as const;

const researchEnabled = import.meta.env.DEV && import.meta.env.VITE_ZENFLOW_RESEARCH_FORECAST === 'true';

export function EpisodeCheckIn({ accountId, logs }: { accountId: string; logs: Record<string, CheckIn> }) {
  const reports = useDeviceData(accountId, episodeArea, emptyEpisodeReports);
  const now = new Date();
  const saved = reports[dateKey(now)]?.answer;
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState(false);
  const outlook = estimateEpisodeOutlook(logs, reports, now, researchEnabled);

  function save(answer: EpisodeAnswer) {
    try {
      saveEpisodeReport(accountId, answer);
      setError(false);
      setFeedback(answer === 'skipped' ? 'Skipped for today.' : 'Answer saved on this device.');
    } catch {
      setFeedback('');
      setError(true);
    }
  }

  return (
    <Card className="space-y-3">
      <h2 className="text-lg font-semibold">Panic episode check-in</h2>
      <p id="episode-question" className="text-sm">Did you experience a panic episode today?</p>
      <div className="flex flex-wrap gap-2" role="group" aria-labelledby="episode-question">
        {choices.map(({ answer, label }) => (
          <Button key={answer} variant={saved === answer ? 'primary' : 'outline'} className="min-h-11"
            aria-pressed={saved === answer} onClick={() => save(answer)}>{label}</Button>
        ))}
      </div>
      <p className="zen-label">Optional. Your answer stays on this device.</p>
      {feedback && <p role="status" className="zen-label">{feedback}</p>}
      {error && <p role="alert" className="text-sm text-error">Could not save your answer.</p>}
      {outlook.status !== 'research-only' && (
        <section className="space-y-2 border-t border-border pt-3" aria-label="Research forecast">
          <h3 className="font-semibold">7-day forecast · Research preview</h3>
          <p className="zen-label">Experimental estimate of a reported episode. Clinical validation is pending.</p>
          {outlook.status === 'estimate'
            ? <p>{Math.round(outlook.probability * 100)}% · {outlook.start} to {outlook.end}</p>
            : <p className="zen-label">A preview needs yesterday’s answer and at least seven answered days in the past 28 days.</p>}
        </section>
      )}
    </Card>
  );
}
