import { useState } from 'react';
import { Button, Card } from '../../components/UI';
import { anchorRequest, deviceToken } from '../community/anchorApi';
import { useDeviceData } from '../localData';
import { choosePractice, feedbackArea, noFeedback, randomizePractice, type PracticeKind } from './practicePreferences';

type Prior = Partial<Record<PracticeKind, number>>;
const practiceLabels = { meditation: 'Guided meditation', practice: 'Practice Wave', game: 'Shape search' };

export function LearningPanel({ accountId }: { accountId: string }) {
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [prior, setPrior] = useState<Prior>();
  const votes = useDeviceData(accountId, feedbackArea, noFeedback);
  const local = choosePractice(votes);
  const preference = choosePractice(votes, prior);

  async function contribute() {
    if (!consent || !local) return;
    setBusy(true);
    setMessage('');
    try {
      const seed = crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
      const response = await anchorRequest<{ accepted: boolean }>('/learning', {
        token: deviceToken(accountId, 'learning'), method: 'POST',
        body: { choice: randomizePractice(local, seed) },
      });
      const global = await anchorRequest<{ ready: boolean; prior: Prior }>('/learning');
      if (global.ready) setPrior(global.prior);
      setMessage(response.accepted ? 'One randomized vote was shared.' : 'This browser has already contributed a vote.');
    } catch {
      setMessage('Could not share feedback. Your practice history is still on this device.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="space-y-3">
      <h2 className="text-xl font-bold">Practice recommendations</h2>
      {preference && <p>Suggested reset: <strong>{practiceLabels[preference]}</strong></p>}
      <p className="text-sm">Mark exercises as helpful to personalize suggestions on this device.</p>
      <details>
        <summary className="cursor-pointer font-semibold">Optional shared learning</summary>
        <div className="mt-2 space-y-3 text-sm">
          <p>If you opt in and submit, your browser shares one randomized exercise preference with a separate device token. Group recommendations are released after at least 20 contributions. Journal entries and health readings stay on your device.</p>
          <label className="flex items-start gap-2"><input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} /> I agree to share this one randomized preference.</label>
          <Button variant="outline" disabled={!consent || !local || busy} onClick={() => void contribute()}>Share preference</Button>
          {consent && <Button variant="ghost" onClick={async () => {
            try {
              const global = await anchorRequest<{ ready: boolean; prior: Prior }>('/learning');
              if (global.ready) setPrior(global.prior);
              setMessage(global.ready ? 'Group recommendations loaded.' : 'Shared recommendations need more contributions.');
            } catch {
              setMessage('Group recommendations are unavailable.');
            }
          }}>Load group suggestions</Button>}
          {message && <p role="status">{message}</p>}
        </div>
      </details>
    </Card>
  );
}
