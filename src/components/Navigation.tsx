import { CircleUserRound, HeartHandshake, House, LayoutGrid, Settings, Wind } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cn } from '../lib/utils';
import { mainDestination, screenHash, type Screen } from '../navigation/screens';

const tabs = [
  { id: 'home', icon: House, label: 'Home' },
  { id: 'relief', icon: Wind, label: 'Breathe' },
  { id: 'tools', icon: LayoutGrid, label: 'Tools' },
  { id: 'profile', icon: CircleUserRound, label: 'Profile' },
] as const;

type ScreenLinkProps = Omit<ComponentProps<'a'>, 'href' | 'onClick'> & {
  to: Screen;
  onNavigate: (screen: Screen) => void;
};

export function ScreenLink({ to, onNavigate, ...props }: ScreenLinkProps) {
  return (
    <a {...props} href={screenHash(to)} onClick={event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      onNavigate(to);
    }} />
  );
}

export function BottomNav({ screen, onNavigate }: { screen: Screen; onNavigate: (screen: Screen) => void }) {
  const destination = mainDestination(screen);
  return (
    <nav className="zen-nav" aria-label="Main navigation">
      <div className="grid grid-cols-4 gap-1 px-2 py-1">
        {tabs.map(({ id, icon: Icon, label }) => {
          const active = destination === id;
          return (
            <ScreenLink key={id} to={id} onNavigate={onNavigate} aria-current={active ? (screen === id ? 'page' : 'location') : undefined}
              className={cn('grid min-h-15 place-content-center justify-items-center gap-1 rounded-xl text-xs font-medium hover:bg-surface-variant', active ? 'font-semibold text-on-surface' : 'text-on-surface-variant')}>
              <span className={cn('grid h-8 w-12 place-items-center rounded-full', active && 'zen-accent-tint')}>
                <Icon size={21} strokeWidth={active ? 2.4 : 1.8} aria-hidden="true" />
              </span>
              {label}
            </ScreenLink>
          );
        })}
      </div>
    </nav>
  );
}

export function TopBar({ onNavigate, onHelp }: { onNavigate: (screen: Screen) => void; onHelp: () => void }) {
  return (
    <header className="zen-appbar flex items-center justify-between gap-2 px-4 py-2 sm:px-5">
      <ScreenLink to="home" onNavigate={onNavigate} aria-label="ZenFlow home" className="flex min-h-11 items-center gap-2 text-lg font-semibold">
        <span className="zen-accent grid size-7 place-items-center rounded-full" aria-hidden="true"><span className="size-2.5 rounded-full bg-white" /></span>
        ZenFlow
      </ScreenLink>
      <div className="flex items-center gap-2">
        <button type="button" onClick={onHelp} aria-label="Help now: open Crisis Mode"
          className="flex min-h-11 items-center gap-1.5 rounded-[10px] bg-error/8 px-3 text-sm font-semibold text-error hover:bg-error/15">
          <HeartHandshake size={18} aria-hidden="true" /> Help now
        </button>
        <ScreenLink to="settings" onNavigate={onNavigate} className="zen-icon-button" aria-label="Settings"><Settings size={19} aria-hidden="true" /></ScreenLink>
      </div>
    </header>
  );
}
