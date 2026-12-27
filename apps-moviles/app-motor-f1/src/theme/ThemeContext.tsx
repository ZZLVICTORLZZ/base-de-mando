import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type F1ThemeMode = 'light' | 'dark';

export interface F1Theme {
  mode: F1ThemeMode;
  isDark: boolean;
  background: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textMuted: string;
  textSubtle: string;
  primary: string;
  primaryText: string;
  inputBg: string;
  inputBorder: string;
  placeholder: string;
  tabBg: string;
  tabBorder: string;
  tabActive: string;
  tabInactive: string;
  // Tonos sobrios (sin colores fosfo)
  okBg: string;
  okBorder: string;
  okText: string;
  dangerBg: string;
  dangerBorder: string;
  dangerText: string;
  mexBg: string;
  mexBorder: string;
  mexText: string;
  reyBg: string;
  reyBorder: string;
  reyText: string;
  mineRowBg: string;
  mineBorder: string;
}

const LIGHT_THEME: F1Theme = {
  mode: 'light',
  isDark: false,
  background: '#FFFFFF',
  surface: '#F8FAFC',
  surfaceAlt: '#F1F5F9',
  border: '#E2E8F0',
  text: '#0F172A',
  textMuted: '#475569',
  textSubtle: '#64748B',
  primary: '#1E293B',
  primaryText: '#FFFFFF',
  inputBg: '#FFFFFF',
  inputBorder: '#CBD5E1',
  placeholder: '#94A3B8',
  tabBg: '#FFFFFF',
  tabBorder: '#E2E8F0',
  tabActive: '#0F172A',
  tabInactive: '#94A3B8',
  okBg: '#F0F5F2',
  okBorder: '#9BB8A6',
  okText: '#1F5135',
  dangerBg: '#FBF2F2',
  dangerBorder: '#D4A5A5',
  dangerText: '#8C2D2D',
  mexBg: '#F1F5F3',
  mexBorder: '#B7CCBF',
  mexText: '#234F36',
  reyBg: '#FBF2F2',
  reyBorder: '#DBB4B4',
  reyText: '#8C2D2D',
  mineRowBg: '#EEF2F6',
  mineBorder: '#334155',
};

const DARK_THEME: F1Theme = {
  mode: 'dark',
  isDark: true,
  background: '#0D1117',
  surface: '#161B22',
  surfaceAlt: '#1C222B',
  border: '#2B323D',
  text: '#F1F5F9',
  textMuted: '#9BA4B2',
  textSubtle: '#76808F',
  primary: '#E2E8F0',
  primaryText: '#0D1117',
  inputBg: '#0D1117',
  inputBorder: '#30363D',
  placeholder: '#6E7681',
  tabBg: '#0D1117',
  tabBorder: '#21262D',
  tabActive: '#F1F5F9',
  tabInactive: '#6E7681',
  okBg: '#16241C',
  okBorder: '#2E4E3B',
  okText: '#8BBF9F',
  dangerBg: '#271719',
  dangerBorder: '#572C31',
  dangerText: '#D68C90',
  mexBg: '#16241C',
  mexBorder: '#2E4E3B',
  mexText: '#8BBF9F',
  reyBg: '#271719',
  reyBorder: '#572C31',
  reyText: '#D68C90',
  mineRowBg: '#1E2633',
  mineBorder: '#94A3B8',
};

const STORAGE_KEY = 'f1_theme_mode';

interface ThemeContextValue {
  theme: F1Theme;
  mode: F1ThemeMode;
  setMode: (next: F1ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: LIGHT_THEME,
  mode: 'light',
  setMode: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<F1ThemeMode>('light');

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        if (saved === 'dark' || saved === 'light') {
          setModeState(saved);
        }
      })
      .catch(() => {});
  }, []);

  const setMode = (next: F1ThemeMode) => {
    setModeState(next);
    AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {});
  };

  const theme = mode === 'dark' ? DARK_THEME : LIGHT_THEME;

  return (
    <ThemeContext.Provider value={{ theme, mode, setMode }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
