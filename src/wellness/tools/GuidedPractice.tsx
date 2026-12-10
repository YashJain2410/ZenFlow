import { useEffect, useState } from 'react';
import { Button, Card } from '../../components/UI';
import { recordActivity } from '../activity';
import { useDeviceData } from '../localData';
import { emptyJournal, journalArea } from '../recovery/Journal';
import { scenarios, suggestedScenario } from './practicePlan';
import { markHelpful, type PracticeKind } from './practicePreferences';

const meditation = [
  'Put both feet on the floor or find a steady seat.',
  'Let your breath move at its usual pace.',
  'Notice any sound and gently return attention to your seat.',
];
const wave = [
  'Look around and name one ordinary object you can see.',
  'Let your breathing move naturally. You can look away or stop at any time.',
  'Return your attention to the room you are in. Take as long as you need.',
];

export function GuidedPractice({ accountId, kind }: { accountId: string; kind: Extract<PracticeKind, 'meditation' | 'practice'> }) {
  const entries = useDeviceData(accountId, journalArea, emptyJournal);
  const [scenario, setScenario] = useState(() => suggestedScenario(entries));
  const [step, setStep] = useState(-1);
  const [finished, setFinished] = useState(false);
  const [feedbackSaved, setFeedbackSaved] = useState(false);
  const [speech, setSpeech] = useState(false);
  const isWave = kind === 'practice';
  const instructions = isWave ? [scenarios[scenario].prompt, ...wave] : meditation;
  const cue = instructions[step];

  useEffect(() => {
    if (!speech || !cue || !window.speechSynthesis) return;
    const utterance = new SpeechSynthesisUtterance(cue);
    utterance.rate = 0.86;
    window.speechSynthesis.speak(utterance);
    return () => window.speechSynthesis.cancel();
  }, [speech, cue]);

  function next() {
    if (step < instructions.length - 1) setStep(step + 1);
    else {
      recordActivity(accountId, kind);
      setStep(-1);
      setFinished(true);
    }
  }

  return (
    <Card className="space-y-3">
      <h2 className="text-xl font-bold">{isWave ? 'Calm Twin · Practice Wave' : 'Guided meditation'}</h2>
      {step < 0 && !finished && (
        <>
          <p className="text-sm">
            {isWave ? 'Rehearse a coping skill with a mild imagined situation. The suggestion uses triggers recorded in your local panic diary.'
              : 'Take a quiet moment with a beginner-friendly practice.'}
          </p>
          {isWave && (
            <label className="block text-sm">Choose a situation
              <select className="ml-2 rounded-lg border border-border bg-background p-2" value={scenario}
                onChange={event => setScenario(event.target.value as keyof typeof scenarios)}>
                {Object.entries(scenarios).map(([key, option]) => <option key={key} value={key}>{option.label}</option>)}
              </select>
            </label>
          )}
          <Button onClick={next}>{isWave ? 'Start Practice Wave' : 'Start meditation'}</Button>
        </>
      )}
      {cue && (
        <div aria-live="polite" className="space-y-3">
          <p className="text-xl font-bold">{cue}</p>
          <p className="text-sm">Step {step + 1} of {instructions.length}</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={next}>{step === instructions.length - 1 ? 'Finish practice' : 'Continue'}</Button>
            <Button variant="outline" onClick={() => setStep(-1)}>Stop now</Button>
            <Button variant="ghost" aria-pressed={speech} onClick={() => setSpeech(!speech)}>Voice cues</Button>
          </div>
        </div>
      )}
      {finished && (
        <div className="space-y-2">
          <p role="status">Practice saved.</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" disabled={feedbackSaved} onClick={() => setFeedbackSaved(markHelpful(accountId, kind))}>
              {feedbackSaved ? 'Marked helpful' : 'This helped'}
            </Button>
            <Button variant="ghost" onClick={() => { setFinished(false); setFeedbackSaved(false); }}>Practice again</Button>
          </div>
        </div>
      )}
    </Card>
  );
}
