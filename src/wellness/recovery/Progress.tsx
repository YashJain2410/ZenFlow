import { Card } from '../../components/UI';
import { activityArea, activityStreak, emptyActivity } from '../activity';
import { recentDates, useDeviceData } from '../localData';
import { emptyRecoveries, recoveryArea, typicalRecoveryMinutes } from '../crisis/recoveryHistory';
import { emptyJournal, journalArea } from './Journal';

function chartTitle(date: string) {
  return new Date(date + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short' });
}

export function Progress({ accountId }: { accountId: string }) {
  const activity = useDeviceData(accountId, activityArea, emptyActivity);
  const recoveries = useDeviceData(accountId, recoveryArea, emptyRecoveries);
  const journal = useDeviceData(accountId, journalArea, emptyJournal);
  const streak = activityStreak(activity);
  const days = recentDates(7);
  const bars = days.map(day => ({ day, count: activity.filter(entry => entry.day === day).length }));
  const scale = Math.max(1, ...bars.map(bar => bar.count));
  const feelings = new Map<string, number>();
  journal.filter(entry => days.includes(entry.date) && entry.feelings).forEach(entry => {
    feelings.set(entry.feelings, (feelings.get(entry.feelings) ?? 0) + 1);
  });
  const typical = typicalRecoveryMinutes(recoveries);
  const milestones = [
    { text: 'First step', reached: activity.length >= 1 },
    { text: 'Five moments of care', reached: activity.length >= 5 },
    { text: 'Seven-day streak', reached: streak >= 7 },
  ];

  return (
    <Card className="space-y-4">
      <h2 className="text-xl font-bold">Your progress</h2>
      <p><strong>{streak}</strong> day streak · <strong>{activity.length}</strong> activities logged</p>
      <ul aria-label="Activities logged over the last seven days" className="grid grid-cols-7 gap-1">
        {bars.map(({ day, count }) => (
          <li key={day} className="grid justify-items-center gap-1 text-xs" aria-label={`${day}: ${count} activities`}>
            <span className="font-bold">{count}</span>
            <span className="flex h-16 w-4 items-end rounded bg-surface-variant/50" aria-hidden="true">
              <span className="block w-full rounded bg-primary" style={{ height: `${100 * count / scale}%` }} />
            </span>
            {chartTitle(day)}
          </li>
        ))}
      </ul>
      <section className="space-y-2">
        <h3 className="font-bold">Feelings logged this week</h3>
        {feelings.size === 0 ? <p className="text-sm text-on-surface-variant">Journal reflections will appear here.</p>
          : <ul className="flex flex-wrap gap-2">{[...feelings].map(([feeling, count]) => <li key={feeling} className="rounded bg-surface-variant/50 px-2 py-1 text-sm">{feeling} · {count}</li>)}</ul>}
      </section>
      <p className="text-sm">{typical === null ? 'Log three recoveries to see your typical reported time.' : `Typical reported recovery time: about ${typical} minutes.`}</p>
      <h3 className="font-bold">Practice milestones</h3>
      <ul className="flex flex-wrap gap-2 text-sm">
        {milestones.map(entry => <li key={entry.text} className="rounded-lg bg-surface-variant/50 px-2 py-1">{entry.text} · {entry.reached ? 'Earned' : 'In progress'}</li>)}
      </ul>
    </Card>
  );
}
