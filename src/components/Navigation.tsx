import { Home, Wind, BarChart2, BookOpen, MessageCircle, Settings, CircleUserRound } from 'lucide-react';
import { cn } from '../lib/utils';
import { useAppContext } from '../context/AppContext';

export type Tab = 'home' | 'relief' | 'insights' | 'library' | 'chat' | 'mantra' | 'recovery' | 'reset' | 'community';

interface BottomNavProps {
  activeTab: Tab;
  setActiveTab: (tab: Tab) => void;
}

export const BottomNav = ({ activeTab, setActiveTab }: BottomNavProps) => {
  const tabs = [
    { id: 'home', icon: Home, label: 'Home' },
    { id: 'relief', icon: Wind, label: 'Relief' },
    { id: 'insights', icon: BarChart2, label: 'Insights' },
    { id: 'library', icon: BookOpen, label: 'Library' },
    { id: 'chat', icon: MessageCircle, label: 'Chat' },
  ] as const;

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-card/90 backdrop-blur-2xl border-t border-border/50 px-2 pt-3 pb-8 rounded-t-[30px] soft-shadow">
      <div className="flex justify-around items-center max-w-lg mx-auto">
        {tabs.map(({ id, icon: Icon, label }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex flex-col items-center justify-center py-2 rounded-2xl transition-all duration-300 min-w-[64px]",
                isActive ? "bg-primary text-white scale-105 shadow-md" : "text-on-surface-variant hover:bg-surface-variant"
              )}
            >
              <Icon size={18} strokeWidth={isActive ? 2.5 : 2} />
              <span className="text-[9px] font-bold mt-1 uppercase tracking-tight text-center">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export const TopBar = ({ onSettingsClick, onLogoClick }: { onSettingsClick: () => void, onLogoClick?: () => void }) => {
  const { photoURL } = useAppContext();
  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-xl px-6 py-4 flex justify-between items-center border-b border-border/10">
      <button type="button" className="flex items-center gap-3" onClick={onLogoClick}>
        <div className="w-10 h-10 rounded-full overflow-hidden bg-primary/20 ring-2 ring-primary/10 flex items-center justify-center">
          {photoURL ? <img src={photoURL} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
            : <CircleUserRound size={24} aria-hidden="true" />}
        </div>
        <span className="text-2xl font-bold text-primary font-headline tracking-tight">PanicAnchor</span>
      </button>
      <button 
        aria-label="Settings"
        onClick={onSettingsClick}
        className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-surface-variant transition-colors text-on-surface-variant"
      >
        <Settings size={24} />
      </button>
    </header>
  );
};
