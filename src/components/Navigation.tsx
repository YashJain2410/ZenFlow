import { CircleUserRound, House, Settings, Wind } from 'lucide-react';
import { cn } from '../lib/utils';

export type Tab = 'home' | 'relief' | 'profile' | 'insights' | 'library' | 'chat' | 'mantra' | 'recovery' | 'reset' | 'community';

const tabs = [
  { id: 'home', icon: House, label: 'Home' },
  { id: 'relief', icon: Wind, label: 'Breathe' },
  { id: 'profile', icon: CircleUserRound, label: 'Profile' },
] as const;

export function BottomNav({ activeTab, setActiveTab }: { activeTab: Tab; setActiveTab: (tab: Tab) => void }) {
  return (
    <nav className="zen-nav" aria-label="Main navigation">
      <div className="grid grid-cols-3">
        {tabs.map(({ id, icon: Icon, label }) => {
          const active = activeTab === id || (id === 'home' && activeTab !== 'profile' && activeTab !== 'relief');
          return <button key={id} type="button" aria-current={active ? 'page' : undefined} onClick={() => setActiveTab(id)}
            className={cn('grid min-h-16 place-content-center justify-items-center gap-1 text-xs', active ? 'font-semibold text-on-surface' : 'text-on-surface-variant')}>
            <Icon size={22} strokeWidth={active ? 2.7 : 1.7} />
            {label}
          </button>;
        })}
      </div>
    </nav>
  );
}

export function TopBar({ onSettingsClick, onLogoClick }: { onSettingsClick: () => void; onLogoClick: () => void }) {
  return (
    <header className="zen-appbar flex items-center justify-between gap-3 px-5 py-3">
      <button type="button" className="flex items-center gap-2 text-lg font-semibold" onClick={onLogoClick}>
        <span className="zen-accent grid size-7 place-items-center rounded-full"><span className="size-2.5 rounded-full bg-white" /></span>
        ZenFlow
      </button>
      <button type="button" className="zen-icon-button" aria-label="Settings" onClick={onSettingsClick}><Settings size={19} /></button>
    </header>
  );
}
