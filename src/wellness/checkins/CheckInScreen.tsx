import { useState, type FormEvent } from 'react';
import { Button, Card } from '../../components/UI';
import { useAppContext } from '../../context/AppContext';
import { recordActivity } from '../activity';
import { dateKey, updateDevice, useDeviceData } from '../localData';
import { buildWellnessOutlook, checkInArea, emptyCheckIns, type CheckIn } from './checkinData';
import { emptyJournal, journalArea } from '../recovery/Journal';
import { EnvironmentalPanel } from './EnvironmentalPanel';
import { mergeWearables, parseWearables } from './wearableImport';

const fields = [
  { key: 'sleepHours', name: 'Sleep hours', min: 0, max: 24, step: 0.1 },
  { key: 'restingBpm', name: 'Resting heart rate (BPM)', min: 30, max: 230, step: 1 },
  { key: 'hrvMs', name: 'HRV (ms)', min: 1, max: 500, step: 0.1 },
  { key: 'caffeine', name: 'Caffeinated drinks', min: 0, max: 20, step: 1 },
  { key: 'alcohol', name: 'Alcoholic drinks', min: 0, max: 20, step: 1 },
  { key: 'stress', name: 'Perceived stress (0 to 4)', min: 0, max: 4, step: 1 },
  { key: 'noise', name: 'Perceived noise (0 to 4)', min: 0, max: 4, step: 1 },
  { key: 'aqi', name: 'US air-quality index', min: 0, max: 500, step: 1 },
  { key: 'temperature', name: 'Temperature (°C)', min: -70, max: 65, step: 0.1 },
] as const;

export function CheckInScreen({ onRelief }: { onRelief: () => void }) {
  const { accountId, setStressLevel } = useAppContext();
  const logs = useDeviceData(accountId, checkInArea, emptyCheckIns);
  const journal = useDeviceData(accountId, journalArea, emptyJournal);
  const inputs = { ...logs };
  for (const entry of journal) {
    if (!entry.feelings || inputs[entry.date]?.mood || !/^\d{4}-\d{2}-\d{2}$/.test(entry.date)) continue;
    const mood = entry.feelings === 'Overwhelmed' ? 'Tense' : entry.feelings;
    inputs[entry.date] = { ...inputs[entry.date], mood };
  }
  const day = dateKey();
  const saved = logs[day] ?? {};
  const outlook = buildWellnessOutlook(inputs);
  const [touched, setTouched] = useState<Partial<Record<keyof CheckIn, string>>>({});
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  function save(data: CheckIn, form = false) {
    setError('');
    try {
      updateDevice(accountId, checkInArea, emptyCheckIns, current => ({
        ...current,
        [day]: { ...(form ? { weather: current[day]?.weather } : current[day]), ...data },
      }));
      recordActivity(accountId, 'check-in', day);
      setMessage(form ? 'Check-in saved on this device.' : 'Local conditions saved.');
      if (form) setTouched({});
      if (form && data.stress !== undefined && data.stress >= 3) setStressLevel('high');
    } catch {
      setError('Device storage is unavailable.');
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const checkIn: CheckIn = {};
    for (const field of fields) {
      const value = values.get(field.key);
      if (value) checkIn[field.key] = Number(value);
    }
    const mood = values.get('mood');
    if (typeof mood === 'string' && mood) checkIn.mood = mood;
    if (!Object.keys(checkIn).length) {
      setError('Add at least one observation to save a check-in.');
      return;
    }
    save(checkIn, true);
  }

  async function importData(file: File) {
    setError('');
    setMessage('');
    try {
      if (file.size > 50_000_000) throw new Error('Choose an export smaller than 50 MB.');
      const days = parseWearables(await file.text());
      updateDevice(accountId, checkInArea, emptyCheckIns, current => mergeWearables(current, days));
      setMessage(`Processed ${days.length} days of wearable data on this device. Existing values were kept.`);
    } catch (cause) {
      setError(cause instanceof SyntaxError ? 'This JSON file could not be read.'
        : cause instanceof Error ? cause.message : 'Unable to import this file.');
    }
  }

  return (
    <section className="space-y-5">
      <header>
        <h1 className="text-3xl font-bold">Daily check-in</h1>
        <p className="mt-2 text-on-surface-variant">Notice patterns in the things you record.</p>
      </header>
      <Card className="space-y-3">
        <h2 className="text-lg font-bold">7-day wellness outlook</h2>
        <p className="text-sm text-on-surface-variant">This reflection score summarizes logged factors on a 0–100 scale. Higher values indicate more logged strain. It estimates neither attack probability nor timing.</p>
        <p className="font-bold">{outlook.week === null ? `Log at least 3 days to see a score (${outlook.daysLogged}/3).` : `${outlook.week} / 100 · ${outlook.daysLogged} days logged`}</p>
        <ul aria-label="Daily strain scores" className="grid grid-cols-7 gap-1 text-center text-xs">
          {outlook.timeline.map(({ day, score }) => (
            <li key={day} className="rounded-lg bg-surface-variant/50 p-2" title={day}>
              <span className="block">{Number(day.slice(-2))}</span><strong>{score ?? '—'}</strong>
            </li>
          ))}
        </ul>
        {outlook.suggestions.length > 0 && (
          <ul className="list-disc space-y-2 pl-5 text-sm">
            {outlook.suggestions.map(suggestion => <li key={suggestion}>{suggestion}</li>)}
          </ul>
        )}
        <Button onClick={onRelief}>Take a short break</Button>
      </Card>
      <Card className="space-y-4">
        <h2 className="text-lg font-bold">Today’s observations</h2>
        <form className="space-y-4" onSubmit={handleSubmit}>
          <div className="grid grid-cols-2 gap-3">
            {fields.map(field => (
              <label key={field.key} className="text-sm">
                {field.name}
                <input className="mt-1 block w-full rounded-lg border border-border bg-background p-2" name={field.key}
                  type="number" min={field.min} max={field.max} step={field.step} value={touched[field.key] ?? saved[field.key] ?? ''}
                  onChange={event => setTouched(draft => ({ ...draft, [field.key]: event.target.value }))} />
              </label>
            ))}
            <label className="text-sm">Mood
              <select className="mt-1 block w-full rounded-lg border border-border bg-background p-2" name="mood" value={touched.mood ?? saved.mood ?? ''}
                onChange={event => setTouched(draft => ({ ...draft, mood: event.target.value }))}>
                <option value="">Choose mood</option>
                {['Steady', 'Neutral', 'Tense', 'Low'].map(mood => <option key={mood}>{mood}</option>)}
              </select>
            </label>
          </div>
          <Button type="submit">Save check-in</Button>
        </form>
        {saved.weather && <p className="text-sm">Local weather: {saved.weather}</p>}
        <EnvironmentalPanel onSave={save} />
      </Card>
      <Card className="space-y-3">
        <h2 className="text-lg font-bold">Import wearable data</h2>
        <p className="text-sm text-on-surface-variant">Choose an unzipped Apple Health XML export, PanicAnchor wearable JSON, or CSV with date, sleepHours, restingBpm, and hrvMs. Files are read on this device.</p>
        <label className="block text-sm">Health export file
          <input className="mt-2 block w-full text-sm" type="file" accept=".xml,.json,.csv,text/csv,application/json"
            onChange={event => {
              const file = event.currentTarget.files?.[0];
              if (file) void importData(file);
              event.currentTarget.value = '';
            }} />
        </label>
      </Card>
      {message && <p role="status" className="text-sm text-primary">{message}</p>}
      {error && <p role="alert" className="text-sm text-error">{error}</p>}
    </section>
  );
}
