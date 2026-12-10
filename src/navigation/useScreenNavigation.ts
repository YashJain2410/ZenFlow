import { useEffect, useState } from 'react';
import { screenFromHash, screenHash, type Screen } from './screens';

export function useScreenNavigation() {
  const [screen, setScreen] = useState(() => screenFromHash(window.location.hash));

  useEffect(() => {
    const sync = () => setScreen(screenFromHash(window.location.hash));
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', sync);
    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('popstate', sync);
    };
  }, []);

  function navigate(next: Screen) {
    if (next === screenFromHash(window.location.hash)) return;
    window.history.pushState({ zenFlowPrevious: screenFromHash(window.location.hash) }, '', screenHash(next));
    setScreen(next);
  }

  function closeSettings() {
    if (window.history.state?.zenFlowPrevious) window.history.back();
    else navigate('profile');
  }

  return { screen, navigate, closeSettings };
}
