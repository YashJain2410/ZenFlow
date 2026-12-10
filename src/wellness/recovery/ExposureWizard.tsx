import { useState, type FormEvent } from 'react';
import { Button, Card } from '../../components/UI';
import { recordActivity } from '../activity';
import { updateDevice, useDeviceData } from '../localData';

interface Step { id: string; title: string; difficulty: number; completed: boolean }
interface Plan { title: string; steps: Step[]; archive?: Array<{ title: string; steps: Step[] }> }
const planArea = 'anchor-exposure';
const emptyPlan: Plan = { title: '', steps: [] };

const ideas: Record<string, string[]> = {
  Crowds: ['Look at a picture of a quiet café', 'Walk past a quiet café with support', 'Spend a few minutes in a café you choose'],
  Travel: ['Look at a map of a familiar route', 'Visit a nearby stop with support', 'Plan one familiar stop at a quiet time'],
  Custom: [],
};

export function ExposureWizard({ accountId }: { accountId: string }) {
  const plan = useDeviceData(accountId, planArea, emptyPlan);
  const [view, setView] = useState<'choose' | 'plan' | 'practice'>('choose');
  const [title, setTitle] = useState('');
  const [step, setStep] = useState('');
  const [difficulty, setDifficulty] = useState('1');
  const [error, setError] = useState('');

  function change(update: (previous: Plan) => Plan) {
    setError('');
    try {
      return updateDevice(accountId, planArea, emptyPlan, update);
    } catch {
      setError('Could not save your plan to this device.');
    }
  }

  function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = title.trim();
    if (!name) return;
    if (change(previous => ({
      ...previous, title: name, steps: (ideas[name] ?? []).map((text, index) => ({
        id: crypto.randomUUID(), title: text, difficulty: index + 1, completed: false,
      })),
    }))) setView('plan');
  }

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = step.trim();
    if (!name || plan.steps.length >= 20) return;
    if (change(current => ({ ...current, steps: [...current.steps, {
      id: crypto.randomUUID(), title: name, difficulty: Number(difficulty), completed: false,
    }].sort((a, b) => a.difficulty - b.difficulty) }))) setStep('');
  }

  function archivePlan() {
    const archived = change(current => ({
      title: '', steps: [],
      archive: [...(current.archive ?? []), { title: current.title, steps: current.steps }],
    }));
    if (archived) {
      setTitle('');
      setStep('');
      setView('choose');
    }
  }

  const upcoming = plan.steps.find(item => !item.completed);

  return (
    <Card className="space-y-4">
      <h2 className="text-xl font-bold">Exposure wizard</h2>
      <p className="text-sm text-on-surface-variant">Make a gradual plan for a safe everyday situation. Use a pace you choose and bring this plan to a clinician if you would like guidance.</p>
      {!plan.title && view === 'choose' && (
        <form className="space-y-3" onSubmit={start}>
          <div className="flex flex-wrap gap-2">
            {['Crowds', 'Travel'].map(option => <Button key={option} variant="outline" onClick={() => setTitle(option)}>{option}</Button>)}
          </div>
          <label className="block text-sm">1. Choose a situation
            <input className="mt-1 block w-full rounded-lg border border-border bg-background p-2"
              value={title} onChange={event => setTitle(event.target.value)} maxLength={80} />
          </label>
          <Button type="submit" disabled={!title.trim()}>Build my plan</Button>
        </form>
      )}
      {plan.title && view !== 'practice' && (
        <div className="space-y-3">
          <h3 className="font-bold">2. Plan small steps for {plan.title}</h3>
          <ol className="list-decimal space-y-2 pl-6">
            {plan.steps.map(item => (
              <li key={item.id}>
                <span>{item.title} · {item.completed ? 'Complete' : `Difficulty ${item.difficulty}/5`}</span>
                {!item.completed && <button type="button" aria-label={`Remove ${item.title}`} className="ml-2 text-sm underline"
                  onClick={() => change(current => ({ ...current, steps: current.steps.filter(candidate => candidate.id !== item.id) }))}>Remove</button>}
              </li>
            ))}
          </ol>
          <form className="space-y-2" onSubmit={add}>
            <label className="block text-sm">Your next small step
              <input value={step} onChange={event => setStep(event.target.value)} maxLength={140}
                className="mt-1 block w-full rounded-lg border border-border bg-background p-2" />
            </label>
            <label className="block text-sm">Difficulty
              <select className="ml-2 rounded-lg border border-border bg-background p-2" value={difficulty} onChange={event => setDifficulty(event.target.value)}>
                {[1, 2, 3, 4, 5].map(value => <option key={value}>{value}</option>)}
              </select>
            </label>
            <Button variant="outline" type="submit" disabled={!step.trim() || plan.steps.length >= 20}>Add step</Button>
          </form>
          {upcoming && <Button onClick={() => setView('practice')}>Go to the next step</Button>}
          <Button variant="ghost" onClick={archivePlan}>Save and start another plan</Button>
          {!upcoming && plan.steps.length > 0 && <p role="status">You completed this plan. You can add another step when ready.</p>}
        </div>
      )}
      {plan.title && view === 'practice' && upcoming && (
        <div className="space-y-3">
          <h3 className="font-bold">3. Practice when you feel ready</h3>
          <p>{upcoming.title}</p>
          <p className="text-sm">Choose a safe time and place. Pause or stop at any point.</p>
          <div className="flex gap-2">
            <Button onClick={() => {
              const saved = change(current => ({
                ...current, steps: current.steps.map(item => item.id === upcoming.id ? { ...item, completed: true } : item),
              }));
              if (saved) {
                recordActivity(accountId, 'exposure', upcoming.id);
                setView('plan');
              }
            }}>Mark step complete</Button>
            <Button variant="outline" onClick={() => setView('plan')}>Pause plan</Button>
          </div>
        </div>
      )}
      {!!plan.archive?.length && (
        <details className="text-sm">
          <summary className="cursor-pointer font-semibold">Earlier exposure plans</summary>
          <ul>{plan.archive.map((previous, index) => <li key={`${index}:${previous.title}`}>
            {previous.title} · {previous.steps.filter(step => step.completed).length} of {previous.steps.length} completed
          </li>)}</ul>
        </details>
      )}
      {error && <p role="alert" className="text-sm text-error">{error}</p>}
    </Card>
  );
}
