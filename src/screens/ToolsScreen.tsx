import { BookOpen, CalendarCheck, ChevronRight, Headphones, MessageCircle, PencilLine, Sparkles, Wind } from 'lucide-react';
import { ScreenLink } from '../components/Navigation';
import type { Screen } from '../navigation/screens';

const toolGroups = [
  {
    label: 'Practice and unwind',
    tools: [
      { screen: 'reset', label: 'Mental reset', detail: 'Meditation and short games', Icon: Sparkles },
      { screen: 'library', label: 'Calming sounds', detail: 'Find a sound to listen to', Icon: Headphones },
      { screen: 'mantra', label: 'Mantra practice', detail: 'Chanting and singing bowls', Icon: Wind },
    ],
  },
  {
    label: 'Reflect and get support',
    tools: [
      { screen: 'insights', label: 'Daily check-in', detail: 'Log mood and see patterns', Icon: CalendarCheck },
      { screen: 'recovery', label: 'Recovery', detail: 'Journal and exposure plans', Icon: PencilLine },
      { screen: 'chat', label: 'ZenBot', detail: 'Chat through a moment', Icon: MessageCircle },
      { screen: 'community', label: 'Safe Space', detail: 'Read and share with the community', Icon: BookOpen },
    ],
  },
] as const;

export function ToolsScreen({ onNavigate }: { onNavigate: (screen: Screen) => void }) {
  return (
    <section className="zen-section">
      <h1 className="zen-title">Tools</h1>
      {toolGroups.map(({ label, tools }) => (
        <section key={label} className="space-y-2" aria-label={label}>
          <h2 className="text-sm font-semibold">{label}</h2>
          <ul className="divide-y divide-border rounded-[14px] border border-border">
            {tools.map(({ screen, label, detail, Icon }) => (
              <li key={screen}>
                <ScreenLink to={screen} onNavigate={onNavigate}
                  className="group flex min-h-18 items-center gap-3 rounded-[14px] px-3 py-2 hover:bg-surface-variant">
                  <span className="zen-accent-tint grid size-10 shrink-0 place-items-center rounded-[10px]"><Icon size={19} aria-hidden="true" /></span>
                  <span className="min-w-0 flex-1">
                    <strong className="block text-sm font-semibold">{label}</strong><span className="zen-label">{detail}</span>
                  </span>
                  <ChevronRight size={18} className="shrink-0 text-on-surface-variant" aria-hidden="true" />
                </ScreenLink>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </section>
  );
}
