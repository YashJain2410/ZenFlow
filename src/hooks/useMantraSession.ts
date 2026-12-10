import { useCallback, useEffect, useRef, useState } from 'react';
import type { MantraSessionConfig, MantraSessionResult, MantraSessionStatus } from '../types/mantraSession';
import { audioEngine } from '../services/audioEngine';

interface ActiveSession {
  id: string;
  config: MantraSessionConfig;
  startedAt: number;
  elapsedMs: number;
  status: 'running' | 'paused';
  repetitionCount: number;
}

function elapsedTime(session: ActiveSession) {
  const currentRun = session.status === 'running' ? Math.max(0, Date.now() - session.startedAt) : 0;
  return Math.min(session.config.targetDurationSeconds * 1000, session.elapsedMs + currentRun);
}

export function useMantraSession({ onEnd }: { onEnd: (result: MantraSessionResult) => void }) {
  const active = useRef<ActiveSession | null>(null);
  const onEndRef = useRef(onEnd);
  onEndRef.current = onEnd;

  const [sessionId, setSessionId] = useState('');
  const [status, setStatus] = useState<MantraSessionStatus>('idle');
  const [targetSeconds, setTargetSeconds] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [cadenceMs, setCadenceMs] = useState(6000);
  const [repetitionCount, setRepetitionCount] = useState(0);
  const [isConfirmingEnd, setIsConfirmingEnd] = useState(false);
  const resumeAfterConfirm = useRef(false);
  const restoreBackEntry = useRef(false);

  const finish = useCallback((interrupted: boolean) => {
    const session = active.current;
    if (!session) return;
    const elapsed = elapsedTime(session);
    active.current = null;
    setStatus(interrupted ? 'interrupted' : 'completed');
    setElapsedMs(elapsed);
    setIsConfirmingEnd(false);
    audioEngine.stopAmbient();
    if (!interrupted && session.config.settings.singingBowlChime) audioEngine.playSingingBowl();
    if (window.history.state?.zenflowMantraSession === session.id) window.history.back();

    const { mantra, targetDurationSeconds } = session.config;
    onEndRef.current({
      sessionId: session.id,
      mantraId: mantra.id,
      mantraTitle: mantra.title,
      mantraText: mantra.transliteration,
      plannedDurationSeconds: targetDurationSeconds,
      actualDurationSeconds: Math.floor(elapsed / 1000),
      repetitionCount: session.repetitionCount,
      completedAt: new Date().toISOString(),
      interrupted,
    });
  }, []);

  const startSession = (config: MantraSessionConfig) => {
    if (active.current || !Number.isFinite(config.targetDurationSeconds) || config.targetDurationSeconds <= 0) return false;

    const id = crypto.randomUUID();
    active.current = { id, config, startedAt: Date.now(), elapsedMs: 0, status: 'running', repetitionCount: 0 };
    setSessionId(id);
    setStatus('running');
    setTargetSeconds(config.targetDurationSeconds);
    setCadenceMs((config.mantra.cadenceSeconds || 6) * 1000);
    setElapsedMs(0);
    setRepetitionCount(0);
    setIsConfirmingEnd(false);
    restoreBackEntry.current = false;
    window.history.pushState({ zenflowMantraSession: id }, '');

    if (config.settings.singingBowlChime) audioEngine.playSingingBowl();
    audioEngine.playAmbient(config.settings.ambientTrack, config.settings.volume);
    return true;
  };

  const pauseSession = useCallback(() => {
    const session = active.current;
    if (session?.status !== 'running') return;
    session.elapsedMs = elapsedTime(session);
    session.status = 'paused';
    setElapsedMs(session.elapsedMs);
    setStatus('paused');
    audioEngine.pause();
  }, []);

  const resumeSession = () => {
    const session = active.current;
    if (session?.status !== 'paused') return;
    session.startedAt = Date.now();
    session.status = 'running';
    setStatus('running');
    audioEngine.resume();
  };

  const requestEndEarly = useCallback(() => {
    const session = active.current;
    if (!session) return;
    resumeAfterConfirm.current = session.status === 'running';
    pauseSession();
    setIsConfirmingEnd(true);
  }, [pauseSession]);

  const cancelEndEarly = () => {
    setIsConfirmingEnd(false);
    if (restoreBackEntry.current && active.current) {
      window.history.pushState({ zenflowMantraSession: active.current.id }, '');
      restoreBackEntry.current = false;
    }
    if (resumeAfterConfirm.current) resumeSession();
  };

  useEffect(() => {
    if (status !== 'running') return;
    const tick = () => {
      const session = active.current;
      if (!session) return;
      const elapsed = elapsedTime(session);
      setElapsedMs(elapsed);
      if (elapsed >= session.config.targetDurationSeconds * 1000) finish(false);
    };
    const interval = window.setInterval(tick, 200);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('focus', tick);
    window.addEventListener('pageshow', tick);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('focus', tick);
      window.removeEventListener('pageshow', tick);
    };
  }, [status, finish]);

  useEffect(() => {
    const onBack = () => {
      if (!active.current) return;
      restoreBackEntry.current = true;
      requestEndEarly();
    };
    window.addEventListener('popstate', onBack);
    return () => {
      window.removeEventListener('popstate', onBack);
      audioEngine.stopAmbient();
    };
  }, [requestEndEarly]);

  return {
    sessionId,
    status,
    remainingSeconds: Math.max(0, targetSeconds - Math.floor(elapsedMs / 1000)),
    elapsedSeconds: Math.floor(elapsedMs / 1000),
    progress: targetSeconds ? elapsedMs / (targetSeconds * 1000) : 0,
    repetitionCount,
    breathPhase: elapsedMs % cadenceMs < cadenceMs / 2 ? 'inhale' : 'exhale',
    isConfirmingEnd,
    startSession,
    pauseSession,
    togglePauseResume: status === 'paused' ? resumeSession : pauseSession,
    requestEndEarly,
    cancelEndEarly,
    confirmEndEarly: () => finish(true),
    incrementRepetition: () => {
      const session = active.current;
      if (!session || !session.config.settings.repetitionCounter) return;
      session.repetitionCount += 1;
      setRepetitionCount(session.repetitionCount);
      audioEngine.playBead();
      if (session.config.settings.hapticFeedback) audioEngine.playHaptic();
    },
    resetSession: () => {
      active.current = null;
      audioEngine.stopAmbient();
      setStatus('idle');
      setSessionId('');
      setTargetSeconds(0);
      setElapsedMs(0);
      setRepetitionCount(0);
      setIsConfirmingEnd(false);
    },
  } as const;
}
