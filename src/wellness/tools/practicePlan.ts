import type { JournalEntry } from '../recovery/Journal';

export const scenarios = {
  waiting: { label: 'Waiting in a line', prompt: 'Picture standing near the end of a short line. Notice your feet on the floor.' },
  travel: { label: 'A familiar trip', prompt: 'Picture a familiar stop on a quiet day. Notice the shape of a nearby object.' },
  crowd: { label: 'A shared space', prompt: 'Picture sitting on the edge of a quiet room with other people. Choose somewhere you can leave easily.' },
};

type Scenario = keyof typeof scenarios;

export function suggestedScenario(entries: JournalEntry[]): Scenario {
  const totals: Record<Scenario, number> = { waiting: 0, travel: 0, crowd: 0 };
  for (const entry of entries.filter(entry => entry.kind === 'panic').slice(0, 15)) {
    if (/\b(queue|line|waiting)\b/i.test(entry.trigger)) totals.waiting += 1;
    if (/\b(travel|bus|flight|train|driv\w*)\b/i.test(entry.trigger)) totals.travel += 1;
    if (/\b(crowd\w*|room|social|mall)\b/i.test(entry.trigger)) totals.crowd += 1;
  }
  return (Object.keys(scenarios) as Scenario[]).reduce((best, name) => totals[name] > totals[best] ? name : best, 'waiting');
}
