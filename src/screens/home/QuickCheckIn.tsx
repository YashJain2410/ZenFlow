import { useState } from 'react';
import { ArrowUpRight, Cloud, CloudLightning, Moon, Sun } from 'lucide-react';
import { ScreenLink } from '../../components/Navigation';
import type { Screen } from '../../navigation/screens';
import { checkInArea, checkInMoods, emptyCheckIns, saveCheckIn, type CheckInMood } from '../../wellness/checkins/checkinData';
import { dateKey, useDeviceData } from '../../wellness/localData';

const options = {
  Steady: { label: 'Steady', Icon: Sun, title: 'Keep what helped', detail: 'Make a short note about what felt good today.', screen: 'recovery' },
  Neutral: { label: 'Okay', Icon: Cloud, title: 'Take a small reset', detail: 'Try a short meditation or game.', screen: 'reset' },
  Tense: { label: 'Tense', Icon: CloudLightning, title: 'Try a grounding exercise', detail: 'Use your senses to focus on the present.', screen: 'grounding' },
  Low: { label: 'Low', Icon: Moon, title: 'Put on a calming sound', detail: 'Give yourself a quiet moment.', screen: 'library' },
} as const;

export function QuickCheckIn({ accountId, onNavigate, onGrounding }: {
  accountId: string;
  onNavigate: (screen: Screen) => void;
  onGrounding: () => void;
}) {
  const logs = useDeviceData(accountId, checkInArea, emptyCheckIns);
  const mood = checkInMoods.find(value => value === logs[dateKey()]?.mood);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const suggestion = mood ? options[mood] : undefined;
  const suggestionContent = suggestion && (
    <>
      <span className="min-w-0 flex-1">
        <strong className="block text-sm font-semibold">{suggestion.title}</strong>
        <span className="zen-label">{suggestion.detail}</span>
      </span>
      <ArrowUpRight size={16} className="shrink-0 text-primary" aria-hidden="true" />
    </>
  );
  const suggestionClass = 'flex min-h-15 w-full items-center gap-2 rounded-[14px] border border-border px-3 py-2 text-left hover:bg-surface-variant';

  function selectMood(next: CheckInMood) {
    setError('');
    setFeedback('');
    try {
      saveCheckIn(accountId, dateKey(), { mood: next });
      setFeedback(`Saved today's mood as ${options[next].label.toLowerCase()}.`);
    } catch {
      setError('Could not save your mood on this device.');
    }
  }

  return (
    <section className="space-y-3" aria-labelledby="home-check-in">
      <div className="flex flex-wrap items-center justify-between gap-x-2">
        <h2 id="home-check-in" className="text-lg font-semibold tracking-tight">How are you feeling?</h2>
        <ScreenLink to="insights" onNavigate={onNavigate}
          className="flex min-h-11 items-center gap-1 text-xs font-semibold text-primary hover:underline">
          Full check-in <ArrowUpRight size={14} aria-hidden="true" />
        </ScreenLink>
      </div>
      <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5" role="group" aria-label="Today’s mood">
        {checkInMoods.map(value => {
          const { label, Icon } = options[value];
          return (
            <button key={value} type="button" aria-pressed={mood === value} onClick={() => selectMood(value)}
              className="grid min-h-17 place-content-center justify-items-center gap-1.5 rounded-[14px] border border-border bg-surface-variant/60 px-1 py-2 text-center text-xs font-medium hover:border-primary aria-pressed:border-primary aria-pressed:bg-accent/35 aria-pressed:font-semibold">
              <Icon size={20} aria-hidden="true" />
              {label}
            </button>
          );
        })}
      </div>
      <p role="status" className="sr-only">{feedback}</p>
      {error && <p role="alert" className="text-sm text-error">{error}</p>}
      {suggestion && (suggestion.screen === 'grounding'
        ? <button type="button" className={suggestionClass} onClick={onGrounding}>{suggestionContent}</button>
        : <ScreenLink to={suggestion.screen} onNavigate={onNavigate} className={suggestionClass}>{suggestionContent}</ScreenLink>)}
    </section>
  );
}
