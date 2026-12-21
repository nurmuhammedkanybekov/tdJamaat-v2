export type Theme = 'light' | 'dark';

const STORAGE_KEY = 'tdjamaat-theme';

export const getStoredTheme = (): Theme | null => {
    try {
        const value = localStorage.getItem(STORAGE_KEY);
        return value === 'light' || value === 'dark' ? value : null;
    } catch {
        return null;
    }
};

export const applyTheme = (theme: Theme) => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
};

export const initTheme = (): Theme => {
    const theme = getStoredTheme() ?? 'dark';
    applyTheme(theme);
    return theme;
};

export const setTheme = (theme: Theme) => {
    applyTheme(theme);
    try {
        localStorage.setItem(STORAGE_KEY, theme);
    } catch {
        // ignore
    }
};

const SCREEN_KEY = 'tdjamaat-screen';

export const applyScreen = (on: boolean) => {
    document.documentElement.classList.toggle('screen', on);
};

export const setScreen = (on: boolean) => {
    applyScreen(on);
    try { localStorage.setItem(SCREEN_KEY, on ? '1' : '0'); } catch { /* not critical */ }
};

export const initScreen = (): boolean => {
    let on = false;
    try { on = localStorage.getItem(SCREEN_KEY) === '1'; } catch { /* not critical */ }
    const param = new URLSearchParams(window.location.search).get('ekran');
    if (param !== null) {
        on = param !== '0';
        try { localStorage.setItem(SCREEN_KEY, on ? '1' : '0'); } catch { /* not critical */ }
    }
    applyScreen(on);
    return on;
};
