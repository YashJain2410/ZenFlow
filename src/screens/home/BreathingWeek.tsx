import { Check, ChevronRight } from 'lucide-react';
import { ScreenLink } from '../../components/Navigation';
import { cn } from '../../lib/utils';
import type { Screen } from '../../navigation/screens';
import { breathLogArea, breathingWeek, emptyBreathLog } from '../../wellness/breathe/breathLog';
import { useDeviceData } from '../../wellness/localData';

export function BreathingWeek({ accountId, onNavigate, now }: {
  accountId: string;
  onNavigate: (screen: Screen) => void;
  now: Date;
}) {
  const practices = useDeviceData(accountId, breathLogArea, emptyBreathLog);
  const week = breathingWeek(practices, now);
  const daysPracticed = week.filter(day => day.seconds > 0).length;

  return (
    <section className="space-y-3 rounded-[20px] border border-border bg-surface-variant/65 p-4 sm:p-5" aria-labelledby="home-breathing-week">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3">
        <div>
          <h2 id="home-breathing-week" className="font-semibold">Your breathing week</h2>
          <p className="zen-label">
            {daysPracticed ? `${daysPracticed} ${daysPracticed === 1 ? 'day' : 'days'} practiced in the last 7 days` : 'Your breathing sessions will appear here.'}
          </p>
        </div>
        <ScreenLink to="profile" onNavigate={onNavigate} className="flex min-h-11 items-center gap-0.5 text-xs font-semibold text-primary hover:underline">
          Profile <ChevronRight size={15} aria-hidden="true" />
        </ScreenLink>
      </div>
      <ul className="grid grid-cols-7 gap-1 text-center text-xs">
        {week.map(({ date, seconds }, index) => {
          const day = new Date(date + 'T12:00:00');
          const label = day.toLocaleDateString(undefined, { weekday: 'short' });
          return (
            <li key={date} className="grid justify-items-center gap-1.5"
              aria-label={`${day.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}: ${seconds ? 'practiced' : 'no practice logged'}`}
              aria-current={index === week.length - 1 ? 'date' : undefined}>
              <span className={cn('grid size-7 place-items-center rounded-full border sm:size-9',
                seconds ? 'border-transparent bg-accent' : 'border-border bg-white',
                index === week.length - 1 && 'outline outline-offset-2 outline-primary')} aria-hidden="true">
                {seconds > 0 && <Check size={15} />}
              </span>
              <span aria-hidden="true">{label}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
