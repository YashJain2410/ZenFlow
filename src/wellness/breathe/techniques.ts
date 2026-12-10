export type Phase = { label: string; seconds: number };
export type Art = 'rings' | 'wave' | 'sun' | 'valley';

export interface Technique {
  title: string;
  subtitle: string;
  art: Art;
  accent: boolean;
  phases: Phase[];
}

export function phases(inhale: number, hold: number, exhale: number, rest = 0): Phase[] {
  return [
    { label: 'Inhale', seconds: inhale },
    { label: 'Hold gently', seconds: hold },
    { label: 'Exhale', seconds: exhale },
    { label: 'Rest', seconds: rest },
  ].filter(phase => phase.seconds > 0);
}

export const relaxTechnique: Technique = {
  title: 'Relax', subtitle: '4-7-8 breathing', art: 'rings', accent: true, phases: phases(4, 7, 8),
};
export const calmTechnique: Technique = {
  title: 'Calm', subtitle: 'Long exhale', art: 'wave', accent: false, phases: phases(4, 0, 6),
};

export const techniques: Technique[] = [
  relaxTechnique,
  calmTechnique,
  { title: 'Energize', subtitle: 'Even breathing', art: 'sun', accent: false, phases: phases(4, 0, 4) },
  { title: 'Strengthen', subtitle: 'Belly breathing', art: 'valley', accent: true, phases: phases(5, 0, 5) },
  { title: 'Focus', subtitle: 'Box breathing', art: 'rings', accent: true, phases: phases(4, 4, 4, 4) },
];

export function breathAt(cycle: Phase[], elapsed: number) {
  const length = cycle.reduce((total, phase) => total + phase.seconds, 0);
  let remaining = Math.max(0, elapsed) % length;
  for (const phase of cycle) {
    if (remaining < phase.seconds) return { phase, remaining: Math.ceil(phase.seconds - remaining) };
    remaining -= phase.seconds;
  }
  return { phase: cycle[0], remaining: cycle[0].seconds };
}
