import { readDevice, updateDevice } from '../localData';

export const practiceKinds = ['meditation', 'practice', 'game'] as const;
export type PracticeKind = typeof practiceKinds[number];
export const feedbackArea = 'anchor-practice-feedback';
export const noFeedback = { meditation: 0, practice: 0, game: 0 };

export function markHelpful(accountId: string, kind: PracticeKind) {
  try {
    updateDevice(accountId, feedbackArea, noFeedback, current => ({ ...current, [kind]: current[kind] + 1 }));
    return true;
  } catch {
    return false;
  }
}

export function preferredPractice(accountId: string) {
  return choosePractice(readDevice(accountId, feedbackArea, noFeedback));
}

export function choosePractice(votes: Record<PracticeKind, number>, prior?: Partial<Record<PracticeKind, number>>) {
  if (practiceKinds.every(kind => votes[kind] === 0) && !prior) return null;
  return practiceKinds.reduce((best, kind) => {
    const score = (candidate: PracticeKind) => votes[candidate] + (prior?.[candidate] ?? 0);
    return score(kind) > score(best) ? kind : best;
  });
}

export function randomizePractice(kind: PracticeKind, random: number) {
  if (random < 0.6) return kind;
  return practiceKinds.filter(candidate => candidate !== kind)[random < 0.8 ? 0 : 1];
}
