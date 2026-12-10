import { ArrowRight, CalendarCheck, ChevronRight, LayoutGrid, PencilLine } from 'lucide-react';
import { ScreenLink } from '../components/Navigation';
import { useAppContext } from '../context/AppContext';
import type { Screen } from '../navigation/screens';
import { BreathArt } from '../wellness/breathe/BreathArt';

const shortcuts = [
  { screen: 'insights', label: 'Daily check-in', detail: 'Log how you feel', Icon: CalendarCheck },
  { screen: 'recovery', label: 'Recovery', detail: 'Journal and practice', Icon: PencilLine },
] as const;

export function HomeScreen({ onNavigate }: { onNavigate: (screen: Screen) => void }) {
  const { userName, setStressLevel } = useAppContext();
  return (
    <section className="zen-section">
      <header className="space-y-1">
        <h1 className="zen-title wrap-break-word">Hello, {userName || 'Guest'}</h1>
        <p className="zen-label">What would help right now?</p>
      </header>
      <ScreenLink to="relief" onNavigate={onNavigate}
        className="zen-accent grid w-full grid-cols-[minmax(0,1fr)_min(30%,112px)] items-center gap-2 rounded-[16px] px-4 py-3 text-left hover:brightness-[0.98]">
        <span>
          <span className="block text-lg font-semibold">Start breathing</span>
          <span className="text-sm">Guided or at your own pace</span>
          <ArrowRight size={20} className="mt-2" aria-hidden="true" />
        </span>
        <BreathArt art="rings" accent />
      </ScreenLink>
      <section className="space-y-2" aria-labelledby="everyday-shortcuts">
        <h2 id="everyday-shortcuts" className="text-sm font-semibold">Your next step</h2>
        <div className="grid grid-cols-2 gap-2.5">
          {shortcuts.map(({ screen, label, detail, Icon }) => (
            <ScreenLink key={screen} to={screen} onNavigate={onNavigate}
              className="zen-cream grid min-w-0 gap-1.5 rounded-[14px] border border-border p-3 hover:bg-border">
              <Icon size={21} aria-hidden="true" />
              <span className="text-sm font-semibold">{label}</span>
              <span className="text-xs text-on-surface-variant">{detail}</span>
            </ScreenLink>
          ))}
        </div>
        <ScreenLink to="tools" onNavigate={onNavigate}
          className="flex min-h-12 items-center gap-3 rounded-[10px] px-3 text-sm font-medium hover:bg-surface-variant">
          <LayoutGrid size={18} aria-hidden="true" /> Browse all tools <ChevronRight className="ml-auto" size={16} aria-hidden="true" />
        </ScreenLink>
      </section>
      <button type="button" onClick={() => setStressLevel('high')}
        className="flex min-h-11 items-center text-sm font-medium text-on-surface-variant underline underline-offset-4 hover:text-on-surface">
        Use a simpler screen
      </button>
    </section>
  );
}
