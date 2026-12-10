import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Button } from '../components/UI';
import { X, Phone, Volume2, VolumeX, Hand, Eye, Ear, Leaf, ZapOff, ShieldCheck } from 'lucide-react';
import { cn } from '../lib/utils';
import { useAppContext } from '../context/AppContext';
import { dialablePhone, readContacts, readCrisisAudio } from '../services/crisisPreferences';

type PanicPhase = 'distress' | 'breathing' | 'grounding' | 'recovery';
const timings = { In: 4000, Hold: 7000, Out: 8000 };

export const CrisisScreen = ({ onExit }: { onExit: () => void }) => {
  const { accountId } = useAppContext();
  const [phase, setPhase] = useState<PanicPhase>('distress');
  const [isAudioOn, setIsAudioOn] = useState(() => readCrisisAudio(accountId));
  const [breathingPhase, setBreathingPhase] = useState<'In' | 'Hold' | 'Out'>('In');
  const [timerSeconds, setTimerSeconds] = useState(300);
  const [groundingStep, setGroundingStep] = useState(0);
  const [showContacts, setShowContacts] = useState(false);
  const [contacts] = useState(() => readContacts(accountId));
  const ttsTimeoutRef = useRef<number>(undefined);

  const speak = useCallback((text: string) => {
    if (!isAudioOn || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.8;
    utterance.pitch = 1.1;
    window.speechSynthesis.speak(utterance);
  }, [isAudioOn]);

  // Breathing Loop
  useEffect(() => {
    if (phase === 'breathing' || phase === 'distress') {
      const loop = () => {
        setBreathingPhase('In');
        speak('Breathe in');
        
        ttsTimeoutRef.current = window.setTimeout(() => {
          setBreathingPhase('Hold');
          speak('Hold it');
          
          ttsTimeoutRef.current = window.setTimeout(() => {
            setBreathingPhase('Out');
            speak('Breathe out slowly');
            
            ttsTimeoutRef.current = window.setTimeout(loop, timings['Out']);
          }, timings['Hold']);
        }, timings['In']);
      };
      
      loop();
      return () => {
        clearTimeout(ttsTimeoutRef.current);
        window.speechSynthesis?.cancel();
      };
    }
  }, [phase, speak]);

  useEffect(() => {
    const end = Date.now() + 300_000;
    const interval = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setTimerSeconds(remaining);
      if (remaining === 0) window.clearInterval(interval);
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${sec < 10 ? '0' : ''}${sec}`;
  };

  const getPhaseMessage = () => {
    switch(phase) {
      case 'distress': return "Focus only on the circle.";
      case 'breathing': return "You are doing great. Keep breathing.";
      case 'grounding': return "Let's find 5 things you can see.";
      case 'recovery': return "Take your time and notice how you feel.";
      default: return "";
    }
  };

  const groundingSteps = [
    { title: "5 things you SEE", icon: Eye, color: "text-blue-400" },
    { title: "4 things you TOUCH", icon: Hand, color: "text-purple-400" },
    { title: "3 things you HEAR", icon: Ear, color: "text-green-400" },
    { title: "2 things you SMELL", icon: ZapOff, color: "text-yellow-400" },
    { title: "1 thing you TASTE", icon: Leaf, color: "text-red-400" },
  ];

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] bg-slate-950 flex flex-col items-center justify-between p-6 overflow-y-auto safe-area-inset"
    >
      {/* Background Calm Patterns */}
      <div className="absolute inset-0 z-0 opacity-20 pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/20 rounded-full blur-[100px] animate-pulse"></div>
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-accent/20 rounded-full blur-[100px] animate-pulse" style={{ animationDelay: '2s' }}></div>
      </div>

      <header className="w-full relative z-10 flex justify-between items-center pt-8">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-error animate-pulse"></div>
          <span className="text-[10px] font-bold text-white/40 uppercase tracking-[0.3em]">Crisis Mode Active</span>
        </div>
        <div className="flex gap-2">
          <button 
            aria-label={isAudioOn ? "Mute voice guidance" : "Enable voice guidance"}
            onClick={() => setIsAudioOn(!isAudioOn)}
            className="w-12 h-12 flex items-center justify-center rounded-full bg-white/5 border border-white/10 text-white/60"
          >
            {isAudioOn ? <Volume2 size={20} /> : <VolumeX size={20} />}
          </button>
          <button 
            aria-label="Exit crisis mode"
            onClick={onExit}
            className="w-12 h-12 flex items-center justify-center rounded-full bg-white/5 border border-white/10 text-white/60"
          >
            <X size={20} />
          </button>
        </div>
      </header>

      <main className="flex-1 w-full flex flex-col items-center justify-center relative z-10 py-8 space-y-6">
        
        {/* Progress Timeline (Hope Engine) */}
        <div className="w-full max-w-xs space-y-4">
          <div className="flex justify-between items-end">
            <div className="text-left">
              <h2 className="text-lg font-bold text-white leading-tight">Guided calming session</h2>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-bold text-white/30 uppercase tracking-widest mb-1">Time Left</p>
              <p className="text-xl font-mono text-primary font-bold">{formatTime(timerSeconds)}</p>
            </div>
          </div>
          <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden">
            <motion.div 
              initial={{ width: '100%' }}
              animate={{ width: `${(timerSeconds / 300) * 100}%` }}
              className="h-full bg-gradient-to-r from-primary to-accent"
            />
          </div>
        </div>

        {/* Adaptive Content Area */}
        <div className="relative flex flex-col items-center justify-center w-full min-h-[260px]">
          
          <AnimatePresence mode="wait">
            {phase === 'distress' || phase === 'breathing' ? (
              <motion.div 
                key="breathing"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.2 }}
                className="relative flex items-center justify-center"
              >
                {/* 4-7-8 Breathing Circle */}
                <motion.div
                  animate={{
                    scale: breathingPhase === 'In' ? 1.6 : breathingPhase === 'Hold' ? 1.6 : 1,
                  }}
                  transition={{
                    duration: timings[breathingPhase] / 1000,
                    ease: "easeInOut"
                  }}
                  className="w-48 h-48 md:w-56 md:h-56 rounded-full bg-gradient-to-br from-primary via-primary/80 to-accent flex items-center justify-center relative shadow-[0_0_80px_rgba(141,168,145,0.3)]"
                >
                  <div className="absolute inset-0 rounded-full border-4 border-white/20"></div>
                  <div className="text-center z-10">
                    <span className="text-2xl font-black text-white uppercase tracking-tighter drop-shadow-md">
                      {breathingPhase === 'In' ? 'Inhale' : breathingPhase === 'Hold' ? 'Hold' : 'Exhale'}
                    </span>
                  </div>
                </motion.div>

                {/* Pulse Rings */}
                {[1, 2].map((i) => (
                  <motion.div
                    key={i}
                    animate={{
                      scale: breathingPhase === 'In' ? [1, 2.5] : [1, 1],
                      opacity: breathingPhase === 'In' ? [0.4, 0] : 0
                    }}
                    transition={{
                      duration: timings['In'] / 1000,
                      repeat: Infinity,
                      delay: i * 0.5
                    }}
                    className="absolute w-48 h-48 rounded-full border-2 border-primary/30 pointer-events-none"
                  />
                ))}
              </motion.div>
            ) : phase === 'grounding' ? (
              <motion.div 
                key="grounding"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="w-full max-w-sm"
              >
                <div className="text-center mb-8">
                  <h3 className="text-4xl font-black text-white mb-2">Focus on Reality</h3>
                  <p className="text-white/40 text-sm">Ground yourself in the present moment.</p>
                </div>

                <div className="space-y-4">
                  {groundingSteps.map((step, idx) => (
                    <motion.div
                      key={idx}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ 
                        opacity: idx <= groundingStep ? 1 : 0.2, 
                        x: 0,
                        scale: idx === groundingStep ? 1.05 : 1
                      }}
                      className={cn(
                        "p-5 rounded-3xl flex items-center gap-4 transition-all border",
                        idx === groundingStep ? "bg-white/10 border-white/20 shadow-xl" : "bg-white/5 border-transparent"
                      )}
                      onClick={() => idx === groundingStep && setGroundingStep(prev => prev < 4 ? prev + 1 : prev)}
                    >
                      <div className={cn("w-12 h-12 rounded-full flex items-center justify-center bg-white/5", step.color)}>
                        <step.icon size={24} />
                      </div>
                      <span className="flex-1 font-bold text-white text-lg">{step.title}</span>
                      {idx < groundingStep && <ShieldCheck className="text-primary" />}
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            ) : (
              <motion.div 
                key="recovery"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="text-center space-y-8"
              >
                <div className="w-32 h-32 rounded-full bg-primary/20 flex items-center justify-center mx-auto mb-6">
                  <ShieldCheck size={64} className="text-primary" />
                </div>
                <div className="space-y-2">
                  <h2 className="text-5xl font-black text-white">You Made It.</h2>
                  <p className="text-white/60 text-lg">Take your time. You can continue grounding if that helps.</p>
                </div>
                <Button size="lg" className="px-12 py-6 text-xl rounded-full" onClick={onExit}>
                  Complete Session
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

      </main>

      <footer className="w-full max-w-md relative z-10 pb-12 flex flex-col gap-6">
        
        {/* Affirmation Text */}
        <div className="text-center h-8 flex items-center justify-center">
          <AnimatePresence mode="wait">
            <motion.p 
              key={getPhaseMessage()}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="text-sm font-medium text-white/60 italic px-6 text-center"
            >
              {getPhaseMessage()}
            </motion.p>
          </AnimatePresence>
        </div>

        {/* Adaptive Controls */}
        <div className="grid grid-cols-2 gap-4">
          {phase === 'distress' || phase === 'breathing' ? (
            <>
              <Button
                variant="danger"
                className="py-6 rounded-3xl flex flex-col items-center gap-1"
                aria-expanded={showContacts}
                onClick={() => setShowContacts(!showContacts)}
              >
                <Phone size={24} />
                <span className="text-[10px] font-black uppercase tracking-tight">Call for support</span>
              </Button>
              <Button 
                variant="secondary" 
                className="py-6 rounded-3xl flex flex-col items-center gap-1 bg-white/10 hover:bg-white/20 border-white/5 text-white"
                onClick={() => { setGroundingStep(0); setPhase('grounding'); }}
              >
                <Hand size={24} />
                <span className="text-[10px] font-black uppercase tracking-tight">Grounding</span>
              </Button>
            </>
          ) : phase === 'grounding' ? (
            <>
              <Button 
                variant="ghost"
                className="py-6 rounded-3xl text-white/40"
                onClick={() => setPhase('breathing')}
              >
                Back to Breathing
              </Button>
              <Button 
                variant="primary" 
                className="py-6 rounded-3xl bg-primary text-white"
                onClick={() => groundingStep === 4 ? setPhase('recovery') : setGroundingStep(s => s + 1)}
              >
                {groundingStep === 4 ? "Done" : "Next (Tap to progress)"}
              </Button>
            </>
          ) : null}
        </div>
        {showContacts && (
          <section aria-label="Support options" className="space-y-3 rounded-2xl border border-white/20 p-4 text-white">
            <p className="text-sm">If you are in immediate danger, call your local emergency services.</p>
            {contacts.length === 0 && (
              <p className="text-sm text-white/75">You can add trusted contacts in Settings.</p>
            )}
            {contacts.map(contact => (
              <a key={contact.phone + contact.name} href={`tel:${dialablePhone(contact.phone)}`} className="flex items-center gap-2 rounded-lg bg-white/10 px-4 py-3">
                <Phone size={16} /> Call {contact.name}
              </a>
            ))}
          </section>
        )}
      </footer>
    </motion.div>
  );
};
