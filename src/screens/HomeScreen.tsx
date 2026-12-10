import { ArrowRight, LayoutGrid, Minimize2 } from 'lucide-react';
import { ScreenLink } from '../components/Navigation';
import { useAppContext } from '../context/AppContext';
import type { Screen } from '../navigation/screens';
import { calmTechnique, type Technique } from '../wellness/breathe/techniques';
import { dateKey } from '../wellness/localData';
import { AnchorArtwork } from './home/AnchorArtwork';
import { BreathingWeek } from './home/BreathingWeek';
import { QuickCheckIn } from './home/QuickCheckIn';

export function HomeScreen({ onNavigate, onBreathe, onGrounding }: {
  onNavigate: (screen: Screen) => void;
  onBreathe: (technique: Technique) => void;
  onGrounding: () => void;
}) {
  const { accountId, userName, setStressLevel } = useAppContext();
  const now = new Date();
  const dateLabel = now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  const greeting = userName && userName !== 'Guest' ? `Hello, ${userName}` : 'Welcome to your space';

  return (
    <section className="space-y-6">
      <header className="anchor-hero relative isolate overflow-hidden rounded-[26px] border border-border/70 px-5 py-6 sm:px-7 sm:py-8">
        <AnchorArtwork className="pointer-events-none absolute -right-14 bottom-7 -z-10 w-[min(65%,294px)] opacity-85 sm:-right-4 sm:bottom-1 sm:opacity-100" />
        <div className="space-y-6">
          <div>
            <time dateTime={dateKey(now)} className="text-xs font-medium text-on-surface-variant">{dateLabel}</time>
            <p className="mt-1 max-w-full wrap-break-word text-sm font-medium">{greeting}</p>
          </div>
          <div className="max-w-[65%] space-y-2">
            <h1 className="text-[clamp(2rem,9vw,3.7rem)] leading-[1.02] font-semibold tracking-[-0.055em]">Find your<br />steady.</h1>
            <p className="max-w-[17rem] text-sm leading-relaxed text-on-surface-variant">A moment to slow down and come back to your breath.</p>
          </div>
          <button type="button" onClick={() => onBreathe(calmTechnique)}
            className="inline-flex min-h-12 items-center gap-3 rounded-full bg-on-surface px-4 text-sm font-semibold text-white hover:bg-on-surface/85">
            Try a calm breath <ArrowRight size={18} aria-hidden="true" />
          </button>
        </div>
      </header>

      <QuickCheckIn accountId={accountId} onNavigate={onNavigate} onGrounding={onGrounding} />
      <BreathingWeek accountId={accountId} onNavigate={onNavigate} now={now} />

      <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-border pt-2 text-sm font-medium">
        <ScreenLink to="tools" onNavigate={onNavigate} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg pr-2 hover:underline">
          <LayoutGrid size={16} aria-hidden="true" /> All tools
        </ScreenLink>
        <button type="button" onClick={() => setStressLevel('high')}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg pr-2 text-on-surface-variant hover:text-on-surface hover:underline">
          <Minimize2 size={16} aria-hidden="true" /> Simplify screen
        </button>
      </div>
    </section>
  );
}
