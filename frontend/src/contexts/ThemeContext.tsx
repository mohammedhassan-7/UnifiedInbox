import { createContext, useContext, useState, useEffect, ReactNode } from 'react';

export type Theme = 'light' | 'dark' | 'system';

interface ThemeContextType {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  isDark: boolean;
  compactMode: boolean;
  setCompactMode: (compact: boolean) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}

interface ThemeProviderProps {
  children: ReactNode;
}

export function ThemeProvider({ children }: ThemeProviderProps) {
  const [theme, setThemeState] = useState<Theme>('light');
  const [compactMode, setCompactModeState] = useState(false);
  const [isDark, setIsDark] = useState(false);

  // Load settings from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem('unifiedInboxSettings');
    if (saved) {
      try {
        const settings = JSON.parse(saved);
        if (settings.appearance?.theme) {
          setThemeState(settings.appearance.theme);
        }
        if (settings.appearance?.compactMode !== undefined) {
          setCompactModeState(settings.appearance.compactMode);
        }
      } catch (e) {
        console.error('Failed to parse settings:', e);
      }
    }
  }, []);

  // Apply theme changes
  useEffect(() => {
    const applyTheme = (dark: boolean) => {
      setIsDark(dark);
      if (dark) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    };

    if (theme === 'system') {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      applyTheme(mediaQuery.matches);

      const handler = (e: MediaQueryListEvent) => applyTheme(e.matches);
      mediaQuery.addEventListener('change', handler);
      return () => mediaQuery.removeEventListener('change', handler);
    } else {
      applyTheme(theme === 'dark');
    }
  }, [theme]);

  // Apply compact mode
  useEffect(() => {
    if (compactMode) {
      document.documentElement.classList.add('compact');
    } else {
      document.documentElement.classList.remove('compact');
    }
  }, [compactMode]);

  const setTheme = (newTheme: Theme) => {
    setThemeState(newTheme);
    // Also save to localStorage
    const saved = localStorage.getItem('unifiedInboxSettings');
    const settings = saved ? JSON.parse(saved) : { appearance: {} };
    settings.appearance = { ...settings.appearance, theme: newTheme };
    localStorage.setItem('unifiedInboxSettings', JSON.stringify(settings));
  };

  const setCompactMode = (compact: boolean) => {
    setCompactModeState(compact);
    // Also save to localStorage
    const saved = localStorage.getItem('unifiedInboxSettings');
    const settings = saved ? JSON.parse(saved) : { appearance: {} };
    settings.appearance = { ...settings.appearance, compactMode: compact };
    localStorage.setItem('unifiedInboxSettings', JSON.stringify(settings));
  };

  return (
    <ThemeContext.Provider value={{ theme, setTheme, isDark, compactMode, setCompactMode }}>
      {children}
    </ThemeContext.Provider>
  );
}

export default ThemeProvider;
