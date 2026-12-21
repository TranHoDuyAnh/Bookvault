'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore } from 'react';
import { applyAppearance, COLORS_STORAGE_KEY, resolveAppearance, THEME_PRESETS, THEME_STORAGE_KEY, type AppearanceSettings, type Theme } from '@/lib/appearance';

interface ThemeContextType {
  theme: Theme;
  resolvedTheme: 'light' | 'dark';
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  appearance: ReturnType<typeof resolveAppearance>;
  setAppearance: (settings: AppearanceSettings) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const THEME_EVENT = 'homebase-theme-change';
let temporaryColors: string | undefined;

function subscribeTheme(callback: () => void) {
  window.addEventListener('storage', callback);
  window.addEventListener(THEME_EVENT, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(THEME_EVENT, callback);
  };
}

function getThemeSnapshot(): Theme {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') {
      return saved;
    }
  } catch {
    // localStorage may be disabled
  }
  return 'system';
}

function getColorsSnapshot() {
  if (temporaryColors !== undefined) return temporaryColors;
  try { return localStorage.getItem(COLORS_STORAGE_KEY) ?? ''; } catch { return ''; }
}

function getColorsServerSnapshot() {
  return '';
}

function getThemeServerSnapshot(): Theme {
  return 'system';
}

function subscribeSystemDark(callback: () => void) {
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  mq.addEventListener('change', callback);
  return () => mq.removeEventListener('change', callback);
}

function getSystemDarkSnapshot(): boolean {
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function getSystemDarkServerSnapshot(): boolean {
  return false;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const theme = useSyncExternalStore(subscribeTheme, getThemeSnapshot, getThemeServerSnapshot);
  const colors = useSyncExternalStore(subscribeTheme, getColorsSnapshot, getColorsServerSnapshot);
  const systemIsDark = useSyncExternalStore(
    subscribeSystemDark,
    getSystemDarkSnapshot,
    getSystemDarkServerSnapshot
  );

  const resolvedTheme: 'light' | 'dark' =
    theme === 'system' ? (systemIsDark ? 'dark' : 'light') : theme;
  const appearance = useMemo(() => resolveAppearance(colors, resolvedTheme, THEME_PRESETS), [colors, resolvedTheme]);

  useEffect(() => {
    applyAppearance(document.documentElement, resolvedTheme, appearance);
  }, [resolvedTheme, appearance]);

  const setTheme = useCallback((newTheme: Theme) => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, newTheme);
    } catch {
      // Ignore storage errors
    }
    window.dispatchEvent(new Event(THEME_EVENT));
  }, []);

  const setAppearance = useCallback((settings: AppearanceSettings) => {
    const saved = JSON.stringify(settings);
    try {
      localStorage.setItem(COLORS_STORAGE_KEY, saved);
      temporaryColors = undefined;
    } catch {
      temporaryColors = saved;
    }
    window.dispatchEvent(new Event(THEME_EVENT));
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
  }, [resolvedTheme, setTheme]);

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme, toggleTheme, appearance, setAppearance }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
