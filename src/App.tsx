/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ThemeProvider } from './context/ThemeContext';
import { AccountProvider, AppProvider, useAppContext, useZenFlowAuth } from './context/AppContext';
import { TopBar, BottomNav, Tab } from './components/Navigation';
import { HomeScreen } from './screens/HomeScreen';
import { CrisisScreen } from './screens/CrisisScreen';
import { Wind } from 'lucide-react';
import { LoginScreen } from './screens/LoginScreen';

const ReliefScreen = lazy(() => import('./screens/ReliefScreen').then(module => ({ default: module.ReliefScreen })));
const InsightsScreen = lazy(() => import('./screens/InsightsScreen').then(module => ({ default: module.InsightsScreen })));
const LibraryScreen = lazy(() => import('./screens/LibraryScreen').then(module => ({ default: module.LibraryScreen })));
const ChatScreen = lazy(() => import('./screens/ChatScreen').then(module => ({ default: module.ChatScreen })));
const SettingsScreen = lazy(() => import('./screens/SettingsScreen').then(module => ({ default: module.SettingsScreen })));
const TherapyScreen = lazy(() => import('./screens/TherapyScreen').then(module => ({ default: module.TherapyScreen })));
const MantraScreen = lazy(() => import('./screens/MantraScreen').then(module => ({ default: module.MantraScreen })));

function SignedInApp() {
  const [activeTab, setActiveTab] = useState<Tab>('home');
  const [showSettings, setShowSettings] = useState(false);
  const { stressLevel, setStressLevel } = useAppContext();

  const renderScreen = () => {
    if (showSettings) return <SettingsScreen onBack={() => setShowSettings(false)} />;
    
    switch (activeTab) {
      case 'home': return <HomeScreen onSOS={() => setStressLevel('crisis')} onNavigate={(tab) => setActiveTab(tab)} />;
      case 'relief': return <ReliefScreen />;
      case 'insights': return (
        <div className="space-y-12">
          <InsightsScreen onBeginRelief={() => setActiveTab('relief')} />
          <div className="h-px bg-border/50" />
          <TherapyScreen />
        </div>
      );
      case 'library': return <LibraryScreen />;
      case 'chat': return <ChatScreen onNavigate={setActiveTab} onSOS={() => setStressLevel('crisis')} />;
      case 'mantra': return <MantraScreen onExit={() => setActiveTab('home')} />;
      default: return <HomeScreen onSOS={() => setStressLevel('crisis')} onNavigate={(tab) => setActiveTab(tab)} />;
    }
  };

  const isFullScreen = stressLevel === 'crisis';

  return (
    <div className="min-h-screen bg-background text-on-surface font-sans selection:bg-primary/20">
      <AnimatePresence>
        {stressLevel === 'crisis' && (
          <CrisisScreen onExit={() => setStressLevel('normal')} />
        )}
      </AnimatePresence>

      {!isFullScreen && (
        <TopBar 
          onSettingsClick={() => setShowSettings(true)} 
          onLogoClick={() => {
            setActiveTab('home');
            setShowSettings(false);
          }}
        />
      )}

      <main hidden={isFullScreen} className="max-w-2xl mx-auto px-6 pt-24 pb-32">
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

      {!isFullScreen && !showSettings && (
        <BottomNav activeTab={activeTab} setActiveTab={setActiveTab} />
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
  if (loading) return <LoadingScreen />;
  if (!accountId) return <LoginScreen />;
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
