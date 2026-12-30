'use client';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export type ThemeMode = 'light' | 'dark' | 'system';

const ThemeCtx = createContext<{
  dark: boolean;
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  toggle: () => void;
}>({
  dark: false,
  mode: 'system',
  setMode: () => {},
  toggle: () => {},
});

function applyTheme(nextMode: ThemeMode): boolean {
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = nextMode === 'system' ? prefersDark : nextMode === 'dark';
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', isDark);
  }
  return isDark;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>('dark');
  const [dark, setDark] = useState(true);

  useEffect(() => {
    const saved = (localStorage.getItem('sf-theme') as ThemeMode | null) || 'dark';
    const valid: ThemeMode = saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'dark';
    setModeState(valid);
    setDark(applyTheme(valid));

    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
      const cur = (localStorage.getItem('sf-theme') as ThemeMode | null) || 'dark';
      if (cur === 'system') setDark(applyTheme('system'));
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const setMode = (nextMode: ThemeMode) => {
    setModeState(nextMode);
    localStorage.setItem('sf-theme', nextMode);
    setDark(applyTheme(nextMode));
  };

  const toggle = () => setMode(dark ? 'light' : 'dark');

  return <ThemeCtx.Provider value={{ dark, mode, setMode, toggle }}>{children}</ThemeCtx.Provider>;
}

export const useTheme = () => useContext(ThemeCtx);
