import { css, hourOf, lookAt, mix, type Look, type Mode, type Rgb } from './utils/hour';
import { loadCity } from './utils/city';
import { prayerTimes } from './utils/prayer';

export type Theme = 'light' | 'dark';
export type { Mode };

const STORAGE_KEY = 'tdjamaat-theme', NOW_KEY = 'tdjamaat-theme-now', WALL_KEY = 'tdjamaat-wall';
/** Told when the wall goes from light to dark or back. */
export const LIGHT_EVENT = 'tdjamaat-light';

/** By the hour, or always light, or always dark. Nothing chosen means by the hour. */
export const getMode = (): Mode => {
    try {
        const v = localStorage.getItem(STORAGE_KEY);
        return v === 'light' || v === 'dark' ? v : 'hour';
    } catch { return 'hour'; }
};
export const themeNow = (): Theme => document.documentElement.classList.contains('dark') ? 'dark' : 'light';

const WHITE: Rgb = [255, 255, 255];
/** The colours every page is written in, taken from the wall. */
const tokens = (c: Look): Record<string, string> => {
    const d = c.dark, ink = (a: number) => css(c.ink, a), gold2 = mix(c.accent, d ? WHITE : c.ink, 0.25);
    return {
        '--wall-w': css(c.w), '--wall-m': css(c.mid), '--wall-s': css(c.s), '--wall-x': `${(50 + c.sx * 42).toFixed(1)}%`,
        '--light': css(c.l), '--light-2': css(c.gl), '--hi': css(c.hi), '--deep': css(c.deep), '--sh': c.sh.join(','), '--dx': (-c.sx).toFixed(2), '--dy': c.dy.toFixed(2),
        '--page-plane': css(c.mid), '--surface': css(mix(c.mid, d ? WHITE : [255, 253, 248], d ? 0.07 : 0.5)), '--surface-2': css(mix(c.mid, d ? WHITE : c.ink, d ? 0.11 : 0.06)),
        '--text-primary': css(c.ink), '--text-secondary': css(c.soft), '--text-muted': css(c.muted), '--hero-ink': css(c.ink), '--hero-muted': css(c.muted),
        '--border': ink(d ? 0.13 : 0.15), '--border-strong': ink(0.28), '--gridline': ink(0.1),
        '--gold': css(c.accent), '--gold-bright': css(gold2), '--gold-dim': css(mix(c.accent, c.mid, 0.12)), '--danger': d ? '#f0a596' : '#96301f', '--gold-soft': css(c.accent, 0.13), '--gold-ink': d ? css(mix(c.s, [10, 12, 34], 0.5)) : '#fffaf2',
        '--accent-strong': css(gold2), '--accent-soft': css(c.accent, 0.1),
    };
};

/** The paper a reader has chosen for a long text: the wall in the light of one fixed hour. */
export type Paper = 'sepia' | 'dusk';
let paper: Paper | null = null;
export const setPaper = (p: Paper | null) => { if (p !== paper) { paper = p; paint(); } };

/** Paints the wall in the light of this minute. */
export const paint = (at = Date.now()) => {
    const root = document.documentElement, was = themeNow(), mode = getMode();
    const city = loadCity(), look = paper === 'sepia' ? lookAt(850, 'light') : paper === 'dusk' ? lookAt(960, 'dark') : lookAt(hourOf(at, prayerTimes(city, new Date(at))), mode);
    root.classList.toggle('dark', look.dark);
    for (const [k, v] of Object.entries(tokens(look))) root.style.setProperty(k, v);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', css(look.w));
    if (!paper) try { localStorage.setItem(NOW_KEY, look.dark ? 'dark' : 'light'); localStorage.setItem(WALL_KEY, [css(look.w), css(look.mid), css(look.s), css(look.ink)].join('|')); } catch {}
    if (was !== themeNow()) window.dispatchEvent(new Event(LIGHT_EVENT));
};

export const setMode = (mode: Mode) => {
    try { if (mode === 'hour') localStorage.removeItem(STORAGE_KEY); else localStorage.setItem(STORAGE_KEY, mode); } catch {}
    paint(); window.dispatchEvent(new Event(LIGHT_EVENT));
};

export const initTheme = (): Theme => {
    paint();
    window.setInterval(() => { if (!document.hidden) paint(); }, 60000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) paint(); });
    return themeNow();
};

const SCREEN_KEY = 'tdjamaat-screen';
export const applyScreen = (on: boolean) => {
    document.documentElement.classList.toggle('screen', on);
};

export const setScreen = (on: boolean) => {
    applyScreen(on);
    try { localStorage.setItem(SCREEN_KEY, on ? '1' : '0'); } catch {}
};

export const initScreen = (): boolean => {
    let on = false;
    try { on = localStorage.getItem(SCREEN_KEY) === '1'; } catch {}
    const param = new URLSearchParams(window.location.search).get('ekran');
    if (param !== null) {
        on = param !== '0';
        try { localStorage.setItem(SCREEN_KEY, on ? '1' : '0'); } catch {}
    }
    applyScreen(on);
    return on;
};
