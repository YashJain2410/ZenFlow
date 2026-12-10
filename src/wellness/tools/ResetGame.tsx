import { useState } from 'react';
import { Button, Card } from '../../components/UI';
import { recordActivity } from '../activity';
import { markHelpful } from './practicePreferences';

const rounds = [
  { values: ['●', '●', '◆', '●', '●', '●'], odd: 2, regular: 'Circle', different: 'Diamond' },
  { values: ['▲', '■', '▲', '▲', '▲', '▲'], odd: 1, regular: 'Triangle', different: 'Square' },
  { values: ['■', '■', '■', '■', '■', '●'], odd: 5, regular: 'Square', different: 'Circle' },
];

export function ResetGame({ accountId }: { accountId: string }) {
  const [step, setStep] = useState(-1);
  const [feedback, setFeedback] = useState('');
  const [helpful, setHelpful] = useState(false);
  const round = rounds[step];

  return (
    <Card className="space-y-3">
      <h2 className="text-xl font-bold">Shape search</h2>
      {step < 0 && <><p className="text-sm">Find one different shape in each set. Play at your own pace.</p>
        <Button onClick={() => { setStep(0); setHelpful(false); }}>Play Shape Search</Button></>}
      {round && (
        <>
          <p>Find the different shape · {step + 1} of {rounds.length}</p>
          <div className="grid grid-cols-3 gap-2">
            {round.values.map((shape, index) => <button key={index} type="button"
              aria-label={`${index === round.odd ? round.different : round.regular}, tile ${index + 1}`}
              className="rounded-xl bg-surface-variant/50 p-4 text-2xl text-primary focus:ring-2 focus:ring-primary"
              onClick={() => {
                if (index !== round.odd) { setFeedback('Take your time and try another tile.'); return; }
                setStep(step + 1);
                setFeedback(step + 1 === rounds.length ? 'All three sets complete.' : 'Found it.');
                if (step + 1 === rounds.length) recordActivity(accountId, 'game');
              }}>{shape}</button>)}
          </div>
          <Button variant="ghost" onClick={() => { setStep(-1); setFeedback(''); }}>Stop game</Button>
        </>
      )}
      {feedback && <p role="status">{feedback}</p>}
      {step === rounds.length && <div className="flex gap-2">
        <Button variant="outline" disabled={helpful} onClick={() => setHelpful(markHelpful(accountId, 'game'))}>{helpful ? 'Marked helpful' : 'This helped'}</Button>
        <Button variant="ghost" onClick={() => { setStep(-1); setFeedback(''); }}>Play again</Button>
      </div>}
    </Card>
  );
}
