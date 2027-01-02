import { useEffect, useState } from 'react';
import type { Theme } from '../theme';
import { LIGHT_EVENT, setMode, setScreen, themeNow } from '../theme';

/** The light on the wall right now. A tap on the sun or the moon keeps it light or dark; the menu brings back the light of the hour. */
export const useThemeState = () => {
    const [theme, setTheme] = useState<Theme>(themeNow);
    const [screen, setScreenState] = useState(() => document.documentElement.classList.contains('screen'));
    useEffect(() => { const on = () => setTheme(themeNow()); window.addEventListener(LIGHT_EVENT, on); return () => window.removeEventListener(LIGHT_EVENT, on); }, []);
    const toggleTheme = () => setMode(themeNow() === 'dark' ? 'light' : 'dark');
    const toggleScreen = () => setScreenState(v => { setScreen(!v); return !v; });
    return { theme, toggleTheme, screen, toggleScreen };
};
