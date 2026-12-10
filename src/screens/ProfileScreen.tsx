import { useState } from 'react';
import { CalendarDays, Check, Circle, Flame, Settings, Timer } from 'lucide-react';
import { useAppContext, useZenFlowAuth } from '../context/AppContext';
import { activityArea, activityStreak, emptyActivity } from '../wellness/activity';
import { breathLogArea, emptyBreathLog } from '../wellness/breathe/breathLog';
import { calmTechnique, relaxTechnique, type Technique } from '../wellness/breathe/techniques';
import { recentDates, useDeviceData } from '../wellness/localData';

const featuredPractices = [
  { label: 'Gentle breath hold', technique: relaxTechnique, Icon: Timer, background: 'zen-accent' },
  { label: 'Long exhale', technique: calmTechnique, Icon: Circle, background: 'bg-success' },
];

export function ProfileScreen({ onSettings, onBreathe }: { onSettings: () => void; onBreathe: (technique: Technique) => void }) {
  const { accountId, userName, photoURL } = useAppContext();
  const { firebaseUser } = useZenFlowAuth();
  const activity = useDeviceData(accountId, activityArea, emptyActivity);
  const practices = useDeviceData(accountId, breathLogArea, emptyBreathLog);
  const [view, setView] = useState<'stats' | 'progress'>('stats');
  const dates = recentDates(7);
  const calendarDays = dates.map(date => ({
    date, label: new Date(date + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'narrow' }),
    seconds: practices.filter(practice => practice.date === date).reduce((sum, p) => sum + p.seconds, 0),
  }));
  const markStep = Math.max(1, Math.ceil(Math.max(...calendarDays.map(day => day.seconds)) / 300));
  const chartMax = markStep * 300;
  const made = firebaseUser?.metadata.creationTime;
  const stats = [
    { label: 'Streak', value: activityStreak(activity), Icon: Flame },
    { label: 'Sessions', value: practices.length, Icon: CalendarDays },
    { label: 'Minutes', value: Math.floor(practices.reduce((sum, p) => sum + p.seconds, 0) / 60), Icon: Timer },
  ];

  return (
    <section className="zen-section">
      <header className="flex items-center gap-3">
        {photoURL ? <img className="size-16 rounded-full object-cover" src={photoURL} alt="" referrerPolicy="no-referrer" />
          : <span className="zen-accent-tint grid size-16 shrink-0 place-items-center rounded-full text-xl font-semibold">{(userName || 'G').slice(0, 1)}</span>}
        <div className="min-w-0 flex-1">
          <h1 className="zen-title break-words">{userName || 'Guest'}</h1>
          <p className="zen-label">{made ? `Member since ${new Date(made).getFullYear()}` : 'Your practice profile'}</p>
        </div>
        <button className="zen-icon-button" type="button" aria-label="Profile settings" onClick={onSettings}><Settings size={19} /></button>
      </header>
      <div className="zen-segments" aria-label="Profile view">
        <button aria-pressed={view === 'stats'} onClick={() => setView('stats')}>Stats</button>
        <button aria-pressed={view === 'progress'} onClick={() => setView('progress')}>Progress</button>
      </div>
      {view === 'stats' ? (
        <>
          <div className="space-y-3">
            <h2 className="font-semibold">Overview</h2>
            <dl className="zen-accent-tint grid grid-cols-3 divide-x divide-primary/30 rounded-[14px] py-5 text-center">
              {stats.map(({ label, value, Icon }) => <div key={label} className="grid justify-items-center gap-1">
                <Icon size={20} className="text-primary" />
                <dd className="text-[1.4rem] font-bold tabular-nums">{value}</dd><dt className="zen-label">{label}</dt>
              </div>)}
            </dl>
          </div>
          <div className="space-y-3">
            <h2 className="font-semibold">Breathing practice</h2>
            {featuredPractices.map(({ label, technique, Icon, background }) => (
              <button key={label} className="flex w-full items-center gap-3 rounded-[14px] border border-border p-3 text-left" onClick={() => onBreathe(technique)}>
                <span className={`${background} grid size-12 shrink-0 place-items-center rounded-[10px]`}><Icon size={20} /></span>
                <span><strong className="block text-sm">{label}</strong><span className="zen-label">{technique.title} guided practice</span></span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="space-y-3">
            <h2 className="font-semibold">Your daily goals</h2>
            <p className="zen-label">2 minutes each day · last 7 days</p>
            <ul className="grid grid-cols-7 gap-1 text-center">
              {calendarDays.map(day => <li key={day.date} title={day.date} className="grid justify-items-center gap-2 text-xs"
                aria-label={`${day.date}: ${day.seconds} seconds of 120`}>
                <span className="grid size-9 place-items-center rounded-full p-[3px]" style={{
                  background: `conic-gradient(var(--success) ${Math.min(100, day.seconds / 1.2)}%, var(--border) 0)`,
                }}><span className="grid size-full place-items-center rounded-full bg-white">{day.seconds >= 120 && <Check size={15} />}</span></span>
                {day.label}
              </li>)}
            </ul>
          </div>
          <div className="space-y-3">
            <h2 className="font-semibold">Your breathing</h2>
            <p className="zen-label">Minutes · last 7 days</p>
            <div className="relative pr-10">
              <div className="pointer-events-none absolute inset-0 bottom-6 flex flex-col justify-between" aria-hidden="true">
                {Array.from({ length: 6 }, (_, index) => (
                  <div key={index} className="flex items-center gap-2 text-xs leading-none text-on-surface-variant">
                    <span className="flex-1 border-t border-dashed border-border" />
                    <span className="w-8 text-right">{(5 - index) * markStep}m</span>
                  </div>
                ))}
              </div>
              <ul className="relative grid grid-cols-7 gap-1 pt-1.5 text-center">
                {calendarDays.map(day => <li key={day.date} className="grid justify-items-center gap-2 text-xs"
                  title={`${day.seconds}s`} aria-label={`${day.date}: ${day.seconds} seconds`}>
                  <span className="flex h-36 w-3/5 max-w-7 items-end">
                    <span className="zen-accent w-full rounded-t" style={{ height: `${day.seconds / chartMax * 100}%` }} />
                  </span>
                  {day.label}
                </li>)}
              </ul>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
