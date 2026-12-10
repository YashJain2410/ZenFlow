import type { Mantra } from '../data/mantras';

export type MantraSessionStatus = 
  | 'idle' 
  | 'running' 
  | 'paused' 
  | 'completed' 
  | 'interrupted';

export type AmbientTrackId = 'silent' | 'synthetic_drone' | 'rain' | 'river' | 'forest';

export interface MantraSessionSettings {
  singingBowlChime: boolean;     // Opening and concluding 432 Hz bronze chime
  ambientTrack: AmbientTrackId;  // Unified ambient sound choice
  volume: number;                // Master volume 0.0 to 1.0
  repetitionCounter: boolean;    // Interactive Japa bead counter
  hapticFeedback: boolean;       // Gentle vibration on counting
}

export interface MantraSessionConfig {
  mantra: Mantra;
  targetDurationSeconds: number;
  settings: MantraSessionSettings;
}

export interface MantraSessionResult {
  sessionId: string;
  mantraId: string;
  mantraTitle: string;
  mantraText: string;
  plannedDurationSeconds: number;
  actualDurationSeconds: number;
  repetitionCount: number;
  completedAt: string;
  interrupted: boolean;
}

export const SESSION_STATUSES = ['completed', 'interrupted', 'abandoned'] as const;
export type SessionStatus = typeof SESSION_STATUSES[number];

export interface MantraSessionRecord {
  id: string;
  mantraId: string;
  mantraTitle: string;
  mantraText: string;
  durationSeconds: number;
  targetDurationSeconds?: number;
  status?: SessionStatus;
  repetitionCount: number;
  feelingAfter?: string;
  reflection?: string;
  audioMode?: AmbientTrackId;
  completedAt: string;
}
