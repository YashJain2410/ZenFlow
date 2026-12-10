import { useEffect, useRef, useState } from 'react';
import { Phone, X } from 'lucide-react';
import { Button } from '../components/UI';
import { formatTime } from '../lib/formatTime';
import { dialablePhone, readContacts, readCrisisAudio } from '../services/crisisPreferences';
import { recordActivity } from '../wellness/activity';
import { readDevice, useDeviceData } from '../wellness/localData';
import { CameraPulse } from '../wellness/crisis/CameraPulse';
import { createCrisisSound } from '../wellness/crisis/crisisSound';
import { emptyRecoveries, recoveryArea, saveRecovery, typicalRecoveryMinutes } from '../wellness/crisis/recoveryHistory';
import { usePersonalVoice } from '../wellness/crisis/ShadowHero';

const steady = [
  { text: 'Breathe in gently', seconds: 4 },
  { text: 'Breathe out slowly', seconds: 6 },
];
const fourSevenEight = [
  { text: 'Breathe in gently', seconds: 4 },
  { text: 'Hold if comfortable', seconds: 7 },
  { text: 'Breathe out slowly', seconds: 8 },
];
const groundingSteps = [
  'Notice five things you can see.',
  'Notice four things you can feel.',
  'Notice three things you can hear.',
  'Notice two things you can smell.',
  'Notice one thing you can taste.',
];

export function CrisisScreen({ accountId, onExit, initialView = 'breathing' }: {
  accountId: string;
  onExit: () => void;
  initialView?: 'breathing' | 'grounding';
}) {
  const [view, setView] = useState<'breathing' | 'grounding' | 'recovery'>(initialView);
  const [audioOn, setAudioOn] = useState(() => readCrisisAudio(accountId));
  const [technique, setTechnique] = useState<'steady' | '478'>('steady');
  const [breath, setBreath] = useState(0);
  const [groundingStep, setGroundingStep] = useState(0);
  const [panel, setPanel] = useState<'support' | 'tools' | null>(null);
  const [showCamera, setShowCamera] = useState(false);
  const [pulse, setPulse] = useState<number | null>(null);
  const [sound, setSound] = useState<'rain' | 'pulse' | null>(null);
  const [audioError, setAudioError] = useState('');
  const [startedAt] = useState(() => Date.now());
  const [seconds, setSeconds] = useState(0);
  const [minutes, setMinutes] = useState('');
  const [saveError, setSaveError] = useState('');
  const [contacts] = useState(() => readContacts(accountId));
  const recordedVoice = usePersonalVoice(accountId);
  const [playingVoice, setPlayingVoice] = useState(false);
  const region = useRef<HTMLElement>(null);
  const voice = useRef<HTMLAudioElement>(null);
  const releaseSound = useRef<() => void>(undefined);
  const history = useDeviceData(accountId, recoveryArea, emptyRecoveries);
  const usualMinutes = typicalRecoveryMinutes(history);
  const phases = technique === 'steady' ? steady : fourSevenEight;
  const breathPhase = phases[breath % phases.length];
  const dismissedAudio = useRef(false);
  const supportText = 'I could use support right now. Are you available to call or text?';
  const cue = view === 'breathing' ? breathPhase.text
    : view === 'grounding' ? groundingSteps[groundingStep] : 'Take your time.';

  useEffect(() => { region.current?.focus({ preventScroll: true }); }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setSeconds(Math.floor((Date.now() - startedAt) / 1000)), 500);
    return () => window.clearInterval(timer);
  }, [startedAt]);

  useEffect(() => {
    if (view !== 'breathing') return;
    const timer = window.setTimeout(() => setBreath(value => (value + 1) % phases.length), breathPhase.seconds * 1000);
    return () => window.clearTimeout(timer);
  }, [view, breath, breathPhase.seconds, phases.length]);

  useEffect(() => {
    if (!audioOn || playingVoice || !window.speechSynthesis) return;
    const instruction = new SpeechSynthesisUtterance(cue);
    instruction.rate = 0.84;
    window.speechSynthesis.speak(instruction);
    return () => window.speechSynthesis.cancel();
  }, [audioOn, cue, playingVoice]);

  useEffect(() => {
    if (!recordedVoice.url || dismissedAudio.current || !readDevice(accountId, 'shadow-autoplay', false)) return;
    dismissedAudio.current = true;
    void voice.current?.play().catch(() => {});
  }, [accountId, recordedVoice.url]);

  useEffect(() => () => { releaseSound.current?.(); }, []);

  function playPersonalVoice() {
    if (playingVoice) voice.current?.pause();
    else void voice.current?.play().catch(() => setAudioError('Could not play your recording.'));
  }

  function chooseSound(kind: 'rain' | 'pulse') {
    releaseSound.current?.();
    releaseSound.current = undefined;
    setAudioError('');
    if (sound === kind) {
      setSound(null);
      return;
    }
    try {
      releaseSound.current = createCrisisSound(kind, pulse);
      setSound(kind);
    } catch {
      setSound(null);
      setAudioError('Sound is unavailable on this device.');
    }
  }

  function finish() {
    if (!minutes) {
      onExit();
      return;
    }
    try {
      const id = saveRecovery(accountId, startedAt, Number(minutes));
      recordActivity(accountId, 'recovery', id);
      onExit();
    } catch {
      setSaveError('Enter a whole number from 1 to 180 and check that device storage is available.');
    }
  }

  return (
    <section ref={region} tabIndex={-1} aria-label="Crisis Mode" className="fixed inset-0 z-[100] overflow-y-auto bg-surface-variant px-5 py-[max(1rem,env(safe-area-inset-top))] text-on-surface outline-none">
      <div className="mx-auto flex min-h-full max-w-md flex-col gap-5 pb-6">
        <header className="flex items-center justify-between gap-3">
          <h1 className="text-xl font-bold">Crisis Mode</h1>
          <button type="button" onClick={onExit} aria-label="Exit crisis mode" className="rounded-full bg-white p-3"><X /></button>
        </header>
        <div className="text-sm text-on-surface-variant">
          Guided time: {formatTime(seconds)}
          {usualMinutes !== null && <p>In your past logs, recovery took about {usualMinutes} minutes.</p>}
        </div>
        {view === 'breathing' && (
          <div className="grid min-h-48 place-items-center text-center">
            <div className={`grid h-40 w-40 place-items-center rounded-full bg-accent px-5 text-xl font-bold ring-4 ring-accent/30 motion-safe:transition-transform ${breathPhase === phases[0] ? 'motion-safe:scale-105' : ''}`}>
              <span>{cue}</span>
            </div>
          </div>
        )}
        {view === 'grounding' && (
          <div className="space-y-4 rounded-3xl bg-white p-6" aria-live="polite">
            <p className="text-sm text-on-surface-variant">Grounding · {groundingStep + 1} of 5</p>
            <p className="text-2xl font-bold">{cue}</p>
            <Button onClick={() => groundingStep < 4 ? setGroundingStep(groundingStep + 1) : setView('recovery')}>
              {groundingStep < 4 ? 'Next sense' : 'Finish grounding'}
            </Button>
          </div>
        )}
        {view === 'recovery' && (
          <form className="space-y-4 rounded-3xl bg-white p-6" onSubmit={event => { event.preventDefault(); finish(); }}>
            <h2 className="text-xl font-bold">How long until you began to feel steadier?</h2>
            <label className="block">Minutes (optional)
              <input className="mt-1 block w-full rounded-lg bg-white border border-border p-3" type="number" min="1" max="180"
                step="1" value={minutes} onChange={event => setMinutes(event.target.value)} />
            </label>
            {saveError && <p role="alert">{saveError}</p>}
            <Button type="submit">{minutes ? 'Save recovery and exit' : 'Finish without saving'}</Button>
          </form>
        )}
        {view !== 'recovery' && (
          <div className="grid grid-cols-2 gap-3">
            <Button className="bg-on-surface text-white" onClick={() => {
              if (view === 'breathing') { setGroundingStep(0); setView('grounding'); }
              else setView('breathing');
            }}>
              {view === 'breathing' ? 'Grounding' : 'Breathing'}
            </Button>
            <Button variant="secondary" onClick={() => setView('recovery')}>I feel steadier</Button>
          </div>
        )}
        <div className="flex flex-wrap gap-3">
          <Button variant="danger" aria-expanded={panel === 'support'} onClick={() => setPanel(panel === 'support' ? null : 'support')}>
            <Phone size={18} /> Call for support
          </Button>
          <Button variant="secondary" aria-pressed={audioOn} onClick={() => setAudioOn(!audioOn)}>
            {audioOn ? 'Mute instructions' : 'Speak instructions'}
          </Button>
          {recordedVoice.url && <Button variant="secondary" onClick={playPersonalVoice}>
            {playingVoice ? 'Pause my calm voice' : 'Play my calm voice'}
          </Button>}
          <Button variant="secondary" aria-expanded={panel === 'tools'} onClick={() => { setPanel(panel === 'tools' ? null : 'tools'); setShowCamera(false); }}>
            Audio and tools
          </Button>
        </div>
        {panel === 'support' && (
          <div aria-label="Support options" className="space-y-3 rounded-2xl bg-white p-4">
            <p>If you are in immediate danger or have severe or unusual symptoms, call your local emergency services.</p>
            {contacts.length === 0 && <p className="text-sm text-on-surface-variant">You can add trusted contacts in Settings.</p>}
            {contacts.map(contact => {
              const phone = dialablePhone(contact.phone);
              return (
                <div key={contact.phone + contact.name} className="flex flex-wrap gap-2">
                  <a className="rounded-lg bg-surface-variant p-3" href={`tel:${phone}`}>Call {contact.name}</a>
                  <a className="rounded-lg bg-surface-variant p-3" href={`sms:${phone}?body=${encodeURIComponent(supportText)}`}>Text {contact.name}</a>
                </div>
              );
            })}
            {contacts.length > 0 && <p className="text-sm text-on-surface-variant">Your phone opens the call or message. You choose whether to send it. Suggested message: “{supportText}”</p>}
          </div>
        )}
        {panel === 'tools' && (
          <div className="space-y-3 rounded-2xl bg-white p-4">
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" aria-pressed={sound === 'rain'} onClick={() => chooseSound('rain')}>Rain sound</Button>
              <Button variant="secondary" aria-pressed={sound === 'pulse'} onClick={() => chooseSound('pulse')}>
                {pulse ? 'Pulse-paced sound' : 'Soft rhythm'}
              </Button>
              <Button variant="secondary" onClick={() => { setTechnique(technique === 'steady' ? '478' : 'steady'); setBreath(0); }}>
                {technique === 'steady' ? 'Try 4-7-8' : 'Use gentle breathing'}
              </Button>
              <Button variant="secondary" onClick={() => { setPulse(null); setShowCamera(!showCamera); }}>
                {showCamera ? 'Hide camera pulse' : 'Camera pulse estimate'}
              </Button>
            </div>
            {showCamera && <CameraPulse onReading={setPulse} />}
          </div>
        )}
        {audioError && <p role="alert">{audioError}</p>}
        {recordedVoice.url && <audio ref={voice} src={recordedVoice.url}
          onPlay={() => setPlayingVoice(true)} onPause={() => setPlayingVoice(false)} onEnded={() => setPlayingVoice(false)} />}
      </div>
    </section>
  );
}
