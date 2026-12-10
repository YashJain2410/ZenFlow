import type { AmbientTrackId } from '../types/mantraSession';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

type Sound = Exclude<AmbientTrackId, 'silent'>;

interface AmbientSound {
  sources: AudioScheduledSourceNode[];
  nodes: AudioNode[];
  gain: GainNode;
}

let ambient: AmbientSound | undefined;

const textures = {
  rain: { tone: 1600, driftHz: 0.4 },
  river: { tone: 630, driftHz: 0.24 },
  forest: { tone: 350, driftHz: 0.13 },
};

function addDrone(ctx: AudioContext, filter: BiquadFilterNode, sound: AmbientSound) {
  filter.frequency.value = 450;
  for (const [index, volume] of [0.4, 0.35, 0.15, 0.08].entries()) {
    const tone = ctx.createOscillator();
    const level = ctx.createGain();
    tone.frequency.value = 216 * (index + 1);
    tone.detune.value = (index % 2 ? -1 : 1) * (index + 1) * 2;
    level.gain.value = volume;
    tone.connect(level).connect(filter);
    sound.sources.push(tone);
    sound.nodes.push(level);
  }
}

function addTexture(ctx: AudioContext, filter: BiquadFilterNode, sound: AmbientSound, track: keyof typeof textures) {
  const { tone, driftHz } = textures[track];
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i += 1) samples[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  noise.loop = true;
  noise.connect(filter);
  filter.frequency.value = tone;

  const drift = ctx.createOscillator();
  const depth = ctx.createGain();
  drift.frequency.value = driftHz;
  depth.gain.value = tone * 0.25;
  drift.connect(depth).connect(filter.frequency);
  sound.sources.push(noise, drift);
  sound.nodes.push(depth);
}

export function startAmbientSound(track: Sound, volume: number) {
  stopAmbientSound();
  const ctx = getAudioContext();
  if (!ctx) return;

  const gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  gain.gain.value = 0;
  filter.type = 'lowpass';
  filter.connect(gain).connect(ctx.destination);
  const sound: AmbientSound = { sources: [], nodes: [gain, filter], gain };

  if (track === 'synthetic_drone') addDrone(ctx, filter, sound);
  else addTexture(ctx, filter, sound, track);
  sound.sources.forEach(source => source.start());
  ambient = sound;
  setAmbientVolume(volume);
}

export function setAmbientVolume(volume: number) {
  if (!ambient || !audioCtx) return;
  ambient.gain.gain.setTargetAtTime(Math.max(0, Math.min(1, volume)) * 0.3, audioCtx.currentTime, 0.15);
}

export function stopAmbientSound() {
  const sound = ambient;
  ambient = undefined;
  if (!sound) return;
  sound.sources.forEach(source => {
    source.stop();
    source.disconnect();
  });
  sound.nodes.forEach(node => node.disconnect());
}

/**
 * Synthesizes a resonant Himalayan singing bowl strike at 432 Hz with warm overtones.
 */
export function playSingingBowlChime(fundamentalFreq = 432, duration = 4.5): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    
    // Primary fundamental tone
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(fundamentalFreq, now);

    // Subtle gentle vibrato
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.setValueAtTime(2.5, now); // 2.5Hz gentle pulse
    lfoGain.gain.setValueAtTime(1.2, now);
    lfo.connect(osc1.frequency);
    lfo.start(now);
    lfo.stop(now + duration);

    // Warm overtone 1 (octave + fifth harmonic ratio ~ 2.76)
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(fundamentalFreq * 2.756, now);

    // Warm overtone 2 (high harmonic shimmer ~ 5.4)
    const osc3 = ctx.createOscillator();
    const gain3 = ctx.createGain();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(fundamentalFreq * 5.404, now);

    // Gentle lowpass filter to emulate the bronze bowl acoustics
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1800, now);
    filter.Q.setValueAtTime(2, now);

    // Exponential decay envelopes
    gain1.gain.setValueAtTime(0.0001, now);
    gain1.gain.exponentialRampToValueAtTime(0.35, now + 0.08); // quick strike
    gain1.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    gain2.gain.setValueAtTime(0.0001, now);
    gain2.gain.exponentialRampToValueAtTime(0.12, now + 0.05);
    gain2.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.7);

    gain3.gain.setValueAtTime(0.0001, now);
    gain3.gain.exponentialRampToValueAtTime(0.04, now + 0.03);
    gain3.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.4);

    // Master session gain to prevent any clipping
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.6, now);

    // Connections
    osc1.connect(gain1);
    osc2.connect(gain2);
    osc3.connect(gain3);

    gain1.connect(filter);
    gain2.connect(filter);
    gain3.connect(filter);

    filter.connect(masterGain);
    masterGain.connect(ctx.destination);

    // Start & stop oscillators
    osc1.start(now);
    osc2.start(now);
    osc3.start(now);

    osc1.stop(now + duration);
    osc2.stop(now + duration);
    osc3.stop(now + duration);
  } catch (e) {
    console.warn('Singing bowl audio error:', e);
  }
}

/**
 * Gentle wooden bead tick sound for Japa repetition counters
 */
export function playBeadChime(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(580, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.07);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.15, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.09);
  } catch (e) {
    console.warn('Bead chime error:', e);
  }
}

/**
 * Subtle tactile haptic vibration (supported on mobile browsers & Android)
 */
export function triggerGentleHaptic(durationMs = 25): void {
  if (typeof window !== 'undefined' && 'navigator' in window && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(durationMs);
    } catch (e) {
      // ignore
    }
  }
}

/**
 * Optional voice pronunciation assistance
 */
export function speakMantraGuide(text: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.8;
    utterance.pitch = 0.95;
    window.speechSynthesis.speak(utterance);
  } catch (e) {
    console.warn('Speech error:', e);
  }
}

export function stopMantraSpeech(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch (e) {
    // ignore
  }
}

/**
 * Complete master stop for all mantra audio, drone, and speech
 */
export function stopAllMantraAudio(): void {
  stopAmbientSound();
  stopMantraSpeech();
}

