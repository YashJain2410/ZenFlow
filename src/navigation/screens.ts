export const destinations = {
  home: 'home',
  relief: 'breathe',
  tools: 'tools',
  profile: 'profile',
  insights: 'check-in',
  recovery: 'recovery',
  reset: 'mental-reset',
  mantra: 'mantra',
  library: 'sounds',
  chat: 'zenbot',
  community: 'safe-space',
  settings: 'settings',
} as const;

export type Screen = keyof typeof destinations;

export function screenFromHash(hash: string): Screen {
  const entry = (Object.keys(destinations) as Screen[]).find(screen => hash === screenHash(screen));
  return entry ?? 'home';
}

export function screenHash(screen: Screen) {
  return `#/${destinations[screen]}`;
}

export function mainDestination(screen: Screen) {
  switch (screen) {
    case 'home': case 'relief': case 'profile': return screen;
    case 'settings': return 'profile';
    default: return 'tools';
  }
}
