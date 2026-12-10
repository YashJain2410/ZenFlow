/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { ThemeProvider } from './context/ThemeContext';
import { AccountProvider, AppProvider, useAppContext, useZenFlowAuth } from './context/AppContext';
import { TopBar, BottomNav, ScreenLink } from './components/Navigation';
import { HomeScreen } from './screens/HomeScreen';
import { ToolsScreen } from './screens/ToolsScreen';
import { CrisisScreen } from './screens/CrisisScreen';
import { ChevronLeft, Wind } from 'lucide-react';
import { LegacySection } from './wellness/LegacySection';
import { Button } from './components/UI';
import { LoginScreen } from './screens/LoginScreen';
import { mainDestination, type Screen } from './navigation/screens';
import { useScreenNavigation } from './navigation/useScreenNavigation';
import type { Technique } from './wellness/breathe/techniques';

const ProfileScreen = lazy(() => import('./screens/ProfileScreen').then(module => ({ default: module.ProfileScreen })));
const ReliefScreen = lazy(() => import('./screens/ReliefScreen').then(module => ({ default: module.ReliefScreen })));
const InsightsScreen = lazy(() => import('./screens/InsightsScreen').then(module => ({ default: module.InsightsScreen })));
const LibraryScreen = lazy(() => import('./screens/LibraryScreen').then(module => ({ default: module.LibraryScreen })));
const ChatScreen = lazy(() => import('./screens/ChatScreen').then(module => ({ default: module.ChatScreen })));
const SettingsScreen = lazy(() => import('./screens/SettingsScreen').then(module => ({ default: module.SettingsScreen })));
const CheckInScreen = lazy(() => import('./wellness/checkins/CheckInScreen').then(module => ({ default: module.CheckInScreen })));
const RecoveryScreen = lazy(() => import('./wellness/recovery/RecoveryScreen').then(module => ({ default: module.RecoveryScreen })));
const ResetScreen = lazy(() => import('./wellness/tools/ResetScreen').then(module => ({ default: module.ResetScreen })));
const CommunityScreen = lazy(() => import('./wellness/community/CommunityScreen').then(module => ({ default: module.CommunityScreen })));
const MantraScreen = lazy(() => import('./screens/MantraScreen').then(module => ({ default: module.MantraScreen })));

function SignedInApp() {
  const { screen, navigate: openScreen, closeSettings } = useScreenNavigation();
  const [startTechnique, setStartTechnique] = useState<Technique>();
  const [breathingSession, setBreathingSession] = useState(false);
  const [crisisStart, setCrisisStart] = useState<'breathing' | 'grounding'>('breathing');
  const main = useRef<HTMLElement>(null);
  const simpleMain = useRef<HTMLElement>(null);
  const { accountId, stressLevel, setStressLevel } = useAppContext();
  const startCrisis = (view: typeof crisisStart) => {
    setCrisisStart(view);
    setStressLevel('crisis');
  };
  const openCrisis = () => startCrisis('breathing');
  const crisis = stressLevel === 'crisis';
  const immersive = screen === 'relief' && breathingSession;
  const simplified = stressLevel === 'high';
  const showNavigation = !crisis && !simplified && !immersive;
  const toolDetail = screen !== 'tools' && mainDestination(screen) === 'tools';

  useEffect(() => {
    if (screen !== 'relief') setStartTechnique(undefined);
  }, [screen]);

  useEffect(() => {
    if (crisis) return;
    window.scrollTo({ top: 0 });
    (simplified ? simpleMain : main).current?.focus({ preventScroll: true });
  }, [screen, crisis, simplified, immersive]);

  const navigate = (screen: Screen) => {
    setStartTechnique(undefined);
    openScreen(screen);
  };

  function openTechnique(technique: Technique) {
    setStartTechnique(technique);
    openScreen('relief');
  }

  const renderScreen = () => {
    switch (screen) {
      case 'home': return <HomeScreen onNavigate={navigate} onBreathe={openTechnique} onGrounding={() => startCrisis('grounding')} />;
      case 'tools': return <ToolsScreen onNavigate={navigate} />;
      case 'settings': return <SettingsScreen onBack={closeSettings} />;
      case 'relief': return <ReliefScreen startTechnique={startTechnique} onSessionChange={setBreathingSession} />;
      case 'profile': return <ProfileScreen onSettings={() => navigate('settings')} onBreathe={openTechnique} />;
      case 'insights': return (
        <div className="space-y-6">
          <CheckInScreen onRelief={() => navigate('relief')} />
          <LegacySection title="Earlier ZenFlow vital logs">
            <InsightsScreen onBeginRelief={() => navigate('relief')} />
          </LegacySection>
        </div>
      );
      case 'recovery': return <RecoveryScreen />;
      case 'reset': return <ResetScreen onRelief={() => navigate('relief')} />;
      case 'community': return <CommunityScreen onSOS={openCrisis} />;
      case 'library': return <LibraryScreen />;
      case 'chat': return <ChatScreen onNavigate={navigate} onSOS={openCrisis} />;
      case 'mantra': return <MantraScreen onExit={() => navigate('tools')} />;
    }
  };

  return (
    <div className="zen-shell flex flex-col text-on-surface selection:bg-accent/40">
      <AnimatePresence>
        {crisis && (
          <CrisisScreen accountId={accountId} initialView={crisisStart} onExit={() => setStressLevel('normal')} />
        )}
      </AnimatePresence>

      {showNavigation && <TopBar onHelp={openCrisis} onNavigate={navigate} />}

      {simplified && (
        <main ref={simpleMain} tabIndex={-1} className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-6 py-12 outline-none">
          <h1 className="text-3xl font-bold">One moment at a time</h1>
          <p className="text-on-surface-variant">Choose what feels manageable right now.</p>
          <Button variant="danger" size="lg" onClick={openCrisis}>Open Crisis Mode</Button>
          <Button size="lg" onClick={() => { navigate('relief'); setStressLevel('normal'); }}>Guided breathing</Button>
          <Button variant="ghost" size="lg" onClick={() => { navigate('tools'); setStressLevel('normal'); }}>Show all tools</Button>
        </main>
      )}
      <main ref={main} tabIndex={-1} hidden={crisis || simplified} className={`w-full flex-1 outline-none ${immersive ? '' : 'px-4 py-5 sm:px-5'}`}>
        {toolDetail && (
          <ScreenLink to="tools" onNavigate={navigate} className="mb-3 inline-flex min-h-11 items-center gap-1 pr-3 text-sm font-medium text-on-surface-variant hover:text-on-surface">
            <ChevronLeft size={18} aria-hidden="true" /> All tools
          </ScreenLink>
        )}
        <Suspense key={screen} fallback={<LoadingScreen />}>{renderScreen()}</Suspense>
      </main>

      {showNavigation && <BottomNav screen={screen} onNavigate={navigate} />}
    </div>
  );
}

function LoadingScreen() {
    return (
      <div role="status" className="flex min-h-36 items-center justify-center gap-2 text-on-surface-variant">
        <Wind size={22} aria-hidden="true" /> Loading…
      </div>
    );
}

function AppContent() {
  const { accountId, loading } = useZenFlowAuth();
  const [guestCrisis, setGuestCrisis] = useState(() => new URLSearchParams(window.location.search).get('crisis') === '1');
  const closeGuestCrisis = () => {
    const url = new URL(window.location.href);
    if (url.searchParams.has('crisis')) {
      url.searchParams.delete('crisis');
      window.history.replaceState(window.history.state, '', url);
    }
    setGuestCrisis(false);
  };
  if (guestCrisis) return <CrisisScreen accountId={accountId ?? 'guest-crisis'} onExit={closeGuestCrisis} />;
  if (loading || !accountId) return <LoginScreen onSOS={() => setGuestCrisis(true)} loadingAccount={loading} />;
  return (
    <AccountProvider key={accountId} accountId={accountId}>
      <SignedInApp />
    </AccountProvider>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AppProvider>
        <AppContent />
      </AppProvider>
    </ThemeProvider>
  );
}
