/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ThemeProvider } from './context/ThemeContext';
import { AccountProvider, AppProvider, useAppContext, useZenFlowAuth } from './context/AppContext';
import { TopBar, BottomNav, Tab } from './components/Navigation';
import { HomeScreen } from './screens/HomeScreen';
import { CrisisScreen } from './screens/CrisisScreen';
import { Wind } from 'lucide-react';
import { LegacySection } from './wellness/LegacySection';
import { Button } from './components/UI';
import { LoginScreen } from './screens/LoginScreen';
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
  const [activeTab, setActiveTab] = useState<Tab>('home');
  const [startTechnique, setStartTechnique] = useState<Technique>();
  const [breathingSession, setBreathingSession] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const { accountId, stressLevel, setStressLevel } = useAppContext();
  const openCrisis = () => setStressLevel('crisis');
  useEffect(() => { window.scrollTo({ top: 0 }); }, [activeTab, showSettings]);

  const navigate = (tab: Tab) => {
    setShowSettings(false);
    setStartTechnique(undefined);
    setActiveTab(tab);
  };

  const renderScreen = () => {
    if (showSettings) return <SettingsScreen onBack={() => setShowSettings(false)} />;
    
    switch (activeTab) {
      case 'home': return <HomeScreen onSOS={openCrisis} onNavigate={navigate} />;
      case 'relief': return <ReliefScreen startTechnique={startTechnique} onSessionChange={setBreathingSession} />;
      case 'profile': return <ProfileScreen onSettings={() => setShowSettings(true)} onBreathe={technique => {
        setStartTechnique(technique);
        setActiveTab('relief');
      }} />;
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
      case 'mantra': return <MantraScreen onExit={() => setActiveTab('home')} />;
      default: return <HomeScreen onSOS={openCrisis} onNavigate={navigate} />;
    }
  };

  const isFullScreen = stressLevel === 'crisis';
  const immersive = activeTab === 'relief' && breathingSession && !showSettings;
  const simplified = stressLevel === 'high';

  return (
    <div className="zen-shell flex flex-col text-on-surface selection:bg-accent/40">
      <AnimatePresence>
        {stressLevel === 'crisis' && (
          <CrisisScreen accountId={accountId} onExit={() => setStressLevel('normal')} />
        )}
      </AnimatePresence>

      {!isFullScreen && !simplified && !immersive && (
        <TopBar 
          onSettingsClick={() => setShowSettings(true)} 
          onLogoClick={() => {
            setActiveTab('home');
            setShowSettings(false);
          }}
        />
      )}

      {simplified && (
        <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 px-6 py-12">
          <h1 className="text-3xl font-bold">One moment at a time</h1>
          <p className="text-on-surface-variant">Choose what feels manageable right now.</p>
          <Button variant="danger" size="lg" onClick={openCrisis}>Open Crisis Mode</Button>
          <Button size="lg" onClick={() => { navigate('relief'); setStressLevel('normal'); }}>Guided breathing</Button>
          <Button variant="ghost" size="lg" onClick={() => setStressLevel('normal')}>Show all tools</Button>
        </main>
      )}
      <main hidden={isFullScreen || simplified} className={`w-full flex-1 ${immersive ? '' : 'px-5 py-6'}`}>
        <AnimatePresence mode="wait">
          <motion.div
            key={showSettings ? 'settings' : activeTab}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
          >
            <Suspense fallback={<LoadingScreen />}>{renderScreen()}</Suspense>
          </motion.div>
        </AnimatePresence>
      </main>

      {!isFullScreen && !simplified && !immersive && !showSettings && (
        <BottomNav activeTab={activeTab} setActiveTab={navigate} />
      )}
    </div>
  );
}

function LoadingScreen() {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
          className="text-primary"
        >
          <Wind size={48} />
        </motion.div>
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
