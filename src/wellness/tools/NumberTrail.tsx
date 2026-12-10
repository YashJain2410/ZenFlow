import { useState } from 'react';
import { Button, Card } from '../../components/UI';
import { recordActivity } from '../activity';
import { markHelpful } from './practicePreferences';

const tiles = [4, 1, 6, 3, 5, 2];

export function NumberTrail({ accountId }: { accountId: string }) {
  const [next, setNext] = useState(0);
  const [hint, setHint] = useState('');
  const [helpful, setHelpful] = useState(false);
  const completed = next > tiles.length;

  return (
    <Card className="space-y-3">
      <h2 className="text-xl font-bold">Number trail</h2>
      {next === 0 && <>
        <p className="text-sm">Tap the numbers from 1 to 6. Take as much time as you need.</p>
        <Button onClick={() => { setNext(1); setHelpful(false); }}>Play Number Trail</Button>
      </>}
      {next > 0 && !completed && (
        <div className="space-y-3">
          <p aria-live="polite">Find number {next}</p>
          <div className="grid grid-cols-3 gap-2">
            {tiles.map(number => (
              <button key={number} type="button" disabled={number < next} aria-label={`Number ${number}`}
                className="rounded-xl bg-surface-variant/50 p-4 text-xl text-on-surface disabled:opacity-40"
                onClick={() => {
                  if (number === next) {
                    setNext(next + 1);
                    setHint('');
                    if (number === tiles.length) recordActivity(accountId, 'game');
                  } else setHint(`Look for ${next} next.`);
                }}>{number}</button>
            ))}
          </div>
          {hint && <p role="status">{hint}</p>}
          <Button variant="ghost" onClick={() => { setNext(0); setHint(''); }}>Stop Number Trail</Button>
        </div>
      )}
      {completed && (
        <div className="space-y-2">
          <p role="status">Number trail complete.</p>
          <Button variant="outline" disabled={helpful} onClick={() => setHelpful(markHelpful(accountId, 'game'))}>{helpful ? 'Marked helpful' : 'This helped'}</Button>
          <Button variant="ghost" onClick={() => setNext(0)}>Play again</Button>
        </div>
      )}
    </Card>
  );
}
