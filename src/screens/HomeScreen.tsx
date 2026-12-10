import { ArrowUpRight, BookOpen, CalendarCheck, CircleHelp, Headphones, MessageCircle, PencilLine, Sparkles, Wind } from 'lucide-react';
import type { Tab } from '../components/Navigation';
import { Button } from '../components/UI';
import { useAppContext } from '../context/AppContext';
import { BreathArt } from '../wellness/breathe/BreathArt';

const tools = [
  { tab: 'insights', label: 'Daily check-in', description: 'Notice your patterns', icon: CalendarCheck },
  { tab: 'recovery', label: 'Recovery', description: 'Journal and exposure plans', icon: PencilLine },
  { tab: 'reset', label: 'Mental reset', description: 'Meditation and short games', icon: Sparkles },
  { tab: 'mantra', label: 'Mantra calm', description: 'Find a steady rhythm', icon: Wind },
  { tab: 'library', label: 'Sound library', description: 'Find something to listen to', icon: Headphones },
  { tab: 'chat', label: 'ZenBot', description: 'Talk through a moment', icon: MessageCircle },
  { tab: 'community', label: 'Safe Space', description: 'Hear from others', icon: BookOpen },
] as const;

export function HomeScreen({ onSOS, onNavigate }: { onSOS: () => void; onNavigate: (tab: Tab) => void }) {
  const { userName, setStressLevel } = useAppContext();
  return (
    <section className="zen-section">
      <header className="space-y-1">
        <h1 className="zen-title">Hello, {userName || 'Guest'}</h1>
        <p className="zen-label">What would help right now?</p>
      </header>
      <button className="zen-accent grid w-full grid-cols-[1fr_112px] items-center gap-2 rounded-[16px] px-4 py-2 text-left" onClick={() => onNavigate('relief')}>
        <span><span className="block text-lg font-semibold">Breathing techniques</span><span className="text-sm">Guided and custom practice</span></span>
        <BreathArt art="rings" accent />
      </button>
      <div className="flex flex-wrap gap-2">
        <Button variant="danger" onClick={onSOS}><CircleHelp size={17} /> Quick SOS Relief</Button>
        <Button variant="outline" onClick={() => setStressLevel('high')}>Simplify screen</Button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {tools.map(({ tab, label, description, icon: Icon }, index) => (
          <button key={tab} type="button" onClick={() => onNavigate(tab)}
            className={`grid min-w-0 content-start gap-2 rounded-[14px] border border-border p-3 text-left ${index % 2 ? 'bg-white' : 'zen-cream'}`}>
            <span className="flex items-center justify-between"><Icon size={21} /><ArrowUpRight size={15} /></span>
            <span className="text-sm font-semibold">{label}</span>
            <span className="text-xs text-on-surface-variant">{description}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
