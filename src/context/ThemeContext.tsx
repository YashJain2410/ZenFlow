import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { accents, knownAccent } from '../theme/accents';

const ThemeContext = createContext<{ primaryColor: string; setPrimaryColor: (color: string) => void } | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [primaryColor, setColor] = useState<string>(() => {
    try { return knownAccent(localStorage.getItem('zenflow-primary-color')); }
    catch { return accents[0].value; }
  });

  useEffect(() => {
    document.documentElement.style.setProperty('--zen-accent', primaryColor);
    try { localStorage.setItem('zenflow-primary-color', primaryColor); }
    catch { /* The theme still applies in this tab. */ }
  }, [primaryColor]);

  return (
    <ThemeContext.Provider value={{ primaryColor, setPrimaryColor: color => setColor(knownAccent(color)) }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme requires ThemeProvider');
  return context;
}
