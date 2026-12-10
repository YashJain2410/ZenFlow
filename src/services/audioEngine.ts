import type { AmbientTrackId } from '../types/mantraSession';
import {
  playBeadChime, playSingingBowlChime, setAmbientVolume,
  startAmbientSound, stopAmbientSound, triggerGentleHaptic,
} from '../utils/mantraAudio';

let volume = 0.5;
let paused = false;

export const audioEngine = {
  setVolume(next: number) {
    volume = next;
    if (!paused) setAmbientVolume(volume);
  },
  playAmbient(track: AmbientTrackId, initialVolume: number) {
    volume = initialVolume;
    paused = false;
    if (track === 'silent') stopAmbientSound();
    else startAmbientSound(track, volume);
  },
  pause() {
    paused = true;
    setAmbientVolume(0);
  },
  resume() {
    paused = false;
    setAmbientVolume(volume);
  },
  stopAmbient: stopAmbientSound,
  playSingingBowl: playSingingBowlChime,
  playBead: playBeadChime,
  playHaptic: triggerGentleHaptic,
};
