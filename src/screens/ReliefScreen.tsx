import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, Infinity as RepeatIcon, Info, SlidersHorizontal } from 'lucide-react';
import { Button } from '../components/UI';
import { useAppContext } from '../context/AppContext';
import { createCrisisSound } from '../wellness/crisis/crisisSound';
import { readDevice, updateDevice } from '../wellness/localData';
import { BreathArt } from '../wellness/breathe/BreathArt';
import { BreathSchedule } from '../wellness/breathe/BreathSchedule';
import { saveBreathing } from '../wellness/breathe/breathLog';
import { breathAt, phases, techniques, type Technique } from '../wellness/breathe/techniques';

const initialSettings = { voice: false, sound: false, vibration: false, minutes: 2 };
const initialCustom = { inhale: 4, hold: 0, exhale: 6 };

export function ReliefScreen({ startTechnique, onSessionChange }: { startTechnique?: Technique; onSessionChange: (open: boolean) => void }) {
  const { accountId } = useAppContext();
  const [custom, setCustom] = useState(false);
  const [timing, setTiming] = useState(() => readDevice(accountId, 'breathing-custom', initialCustom));
  const [technique, setTechnique] = useState(startTechnique);
  const [panel, setPanel] = useState<'session' | 'about' | 'options' | 'habit'>('session');
  const [settings, setSettings] = useState(() => readDevice(accountId, 'breathing-options', initialSettings));
  const [draftSettings, setDraftSettings] = useState(settings);
  const [running, setRunning] = useState(false);
  const [complete, setComplete] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [notice, setNotice] = useState('');
  const offset = useRef(0);
  const started = useRef<number | null>(null);
  const currentTime = () => offset.current + (started.current === null ? 0 : (performance.now() - started.current) / 1000);
  const duration = settings.minutes * 60;
  const isSession = Boolean(technique);
  useEffect(() => {
    onSessionChange(isSession);
    return () => { if (isSession) onSessionChange(false); };
  }, [isSession, onSessionChange]);
  const cue = technique ? breathAt(technique.phases, elapsed) : null;

  function pause() {
    offset.current = currentTime();
    started.current = null;
    setElapsed(offset.current);
    setRunning(false);
  }

  function finish(seconds: number) {
    offset.current = seconds;
    started.current = null;
    setElapsed(seconds);
    setRunning(false);
    setComplete(true);
    if (seconds >= 1) {
      try { saveBreathing(accountId, seconds); }
      catch { setNotice('This session could not be saved on this device.'); }
    }
  }

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      const seconds = currentTime();
      if (seconds >= duration) {
        window.clearInterval(timer);
        finish(duration);
      } else setElapsed(seconds);
    }, 100);
    return () => window.clearInterval(timer);
  }, [running, duration, accountId]);

  useEffect(() => {
    if (!running || !settings.sound) return;
    try { return createCrisisSound('rain', null); } catch { return; }
  }, [settings.sound, running]);

  const phaseLabel = cue?.phase.label;
  useEffect(() => {
    if (!running || !phaseLabel) return;
    if (settings.vibration) navigator.vibrate?.(70);
    if (settings.voice && window.speechSynthesis) {
      window.speechSynthesis.speak(new SpeechSynthesisUtterance(phaseLabel));
      return () => window.speechSynthesis.cancel();
    }
  }, [phaseLabel, running, settings.voice, settings.vibration]);

  function open(selection: Technique) {
    offset.current = 0;
    started.current = null;
    setElapsed(0);
    setComplete(false);
    setNotice('');
    setTechnique(selection);
    setPanel('session');
  }

  if (!technique) return (
    <section className="zen-section">
      <h1 className="zen-title">Breathing techniques</h1>
      <div className="zen-segments" aria-label="Breathing techniques">
        <button aria-pressed={!custom} onClick={() => setCustom(false)}>Guided</button>
        <button aria-pressed={custom} onClick={() => setCustom(true)}>Custom</button>
      </div>
      {custom ? (
        <form className="space-y-4" onSubmit={event => {
          event.preventDefault();
          try { updateDevice(accountId, 'breathing-custom', initialCustom, () => timing); } catch { /* This practice can still run. */ }
          open({ title: 'Custom breathing', subtitle: 'Your breathing rhythm', accent: false, art: 'wave',
            phases: phases(timing.inhale, timing.hold, timing.exhale) });
        }}>
          {(['inhale', 'hold', 'exhale'] as const).map(name => (
            <label key={name} className="flex items-center justify-between capitalize">{name} (seconds)
              <input type="number" className="zen-field w-24" min={name === 'hold' ? 0 : 1} max={12}
                required value={timing[name]} onChange={event => setTiming({ ...timing, [name]: Number(event.target.value) })} />
            </label>
          ))}
          <Button type="submit">Open custom practice</Button>
        </form>
      ) : (
        <div className="grid grid-cols-2 gap-x-4 gap-y-6">
          {techniques.map(item => (
            <button key={item.title} type="button" className="grid min-w-0 gap-1 text-left" onClick={() => open(item)}>
              <span className={`mb-2 block overflow-hidden rounded-[14px] ${item.accent ? 'zen-accent' : 'zen-cream'}`}>
                <BreathArt art={item.art} accent={item.accent} />
              </span>
              <span className="text-lg font-semibold">{item.title}</span>
              <span className="zen-label">{item.subtitle}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );

  const emphasized = technique.accent && panel === 'session';
  const heading = panel === 'habit' ? 'Make this a habit' : panel === 'options' ? 'Settings' : technique.title;
  function show(next: typeof panel) {
    if (running) pause();
    if (next === 'options') setDraftSettings(settings);
    setPanel(next);
    setNotice('');
  }

  return (
    <section className={`zen-session gap-5 p-5 ${emphasized ? 'zen-accent' : 'zen-cream'}`}>
      <header className="relative px-8 text-center">
        <button type="button" className="absolute left-0 top-0 grid size-11 place-items-center rounded-full hover:bg-black/5" aria-label="Back" onClick={() => {
          if (panel !== 'session') show('session');
          else { pause(); setTechnique(undefined); }
        }}><ChevronLeft /></button>
        <h1 className="zen-title">{heading}</h1>
        {panel !== 'options' && <p className="zen-label">{panel === 'habit' ? 'Add it to your schedule' : technique.subtitle}</p>}
      </header>
      {panel === 'habit' ? <BreathSchedule accountId={accountId} /> : (
        <>
          <div className="grid content-center justify-items-center text-center">
            <div className={`w-full max-w-[360px] motion-safe:transition-transform motion-safe:duration-1000 ${running && phaseLabel === 'Inhale' ? 'motion-safe:scale-105' : ''}`}><BreathArt art={technique.art} accent={emphasized} /></div>
            {panel === 'session' && (running || elapsed > 0 || complete) && (
              <p role="status" className="text-sm font-medium">{complete ? 'Practice complete' : `${cue?.phase.label} · ${cue?.remaining}s`}</p>
            )}
            {panel === 'about' && (
              <>
                <div className="flex flex-wrap justify-center gap-5">
                  {technique.phases.map(phase => <div key={phase.label}><strong>{phase.seconds}s</strong><p className="zen-label">{phase.label}</p></div>)}
                </div>
                <p className="zen-label mt-5">Sit comfortably and follow the cues at a pace that feels easy. Stop or return to your natural breathing whenever you need.</p>
              </>
            )}
          </div>
          {panel === 'options' ? (
            <form className="space-y-4" onSubmit={event => {
              event.preventDefault();
              try { updateDevice(accountId, 'breathing-options', initialSettings, () => draftSettings); setSettings(draftSettings); show('session'); }
              catch { setNotice('Could not save your breathing settings.'); }
            }}>
              {([['voice', 'Breathing audio'], ['sound', 'Background sound'], ['vibration', 'Vibration']] as const).map(([key, label]) => (
                <label key={key} className="flex cursor-pointer items-center justify-between border-b border-border pb-3 text-sm">
                  {label}
                  <span className="relative inline-flex items-center">
                    <input type="checkbox" role="switch" className="peer sr-only" checked={draftSettings[key]}
                      onChange={event => setDraftSettings({ ...draftSettings, [key]: event.target.checked })} />
                    <span className="zen-switch" aria-hidden="true" />
                  </span>
                </label>
              ))}
              <label className="flex items-center justify-between text-sm">Duration (minutes)
                <input type="number" className="zen-field w-20" min="1" max="20" required value={draftSettings.minutes}
                  onChange={event => setDraftSettings({ ...draftSettings, minutes: Number(event.target.value) })} />
              </label>
              <Button type="submit" className="mx-auto">Save settings</Button>
            </form>
          ) : panel === 'session' && (
            <div className="grid justify-items-center gap-5 pb-4">
              <div className="grid w-full max-w-xs grid-cols-3 gap-2">
                {([
                  { panel: 'habit', label: 'Schedule', Icon: RepeatIcon },
                  { panel: 'about', label: 'Instructions', Icon: Info },
                  { panel: 'options', label: 'Settings', Icon: SlidersHorizontal },
                ] as const).map(({ panel, label, Icon }) => (
                  <button key={panel} type="button" className="grid justify-items-center gap-1 rounded-lg py-1 text-xs font-medium" onClick={() => show(panel)}>
                    <span className="zen-icon-button"><Icon size={20} aria-hidden="true" /></span>
                    {label}
                  </button>
                ))}
              </div>
              <Button className={`min-w-36 ${emphasized ? 'bg-white text-primary hover:bg-white/90' : ''}`} onClick={() => {
                if (running) { pause(); return; }
                if (complete) { offset.current = 0; setElapsed(0); setComplete(false); }
                started.current = performance.now();
                setRunning(true);
              }}>{running ? 'Pause' : complete ? 'Practice again' : elapsed > 0 ? 'Resume' : 'Start'}</Button>
              {!complete && elapsed >= 1 && <Button variant="ghost" onClick={() => finish(currentTime())}>Finish practice</Button>}
            </div>
          )}
        </>
      )}
      {notice && <p role="status" className="zen-label text-center">{notice}</p>}
    </section>
  );
}
