// Small choices that follow the person to every device (with an account,
// through user_store 'prefs'): for now the first steps on My Day — closed,
// folded, which steps were done or put off. Kept on this device too, so it
// works without an account.
import { localChanged } from './localEvent';

const KEY = 'tdjamaat-prefs-v1';
export interface Steps { hidden: boolean; small: boolean; done: string[]; later: string[] }
interface Prefs { steps?: Partial<Steps> }

const read = (): Prefs => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Prefs; } catch { return {}; } };
const old = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const oldSet = (k: string): string[] => { try { return JSON.parse(old(k) ?? '[]') as string[]; } catch { return []; } };

/** The first steps' state (taking over what the older keys on this device said). */
export const loadSteps = (): Steps => {
    const s = read().steps ?? {};
    return {
        hidden: !!s.hidden || old('tdjamaat-first-steps-hidden') !== null,
        small: s.small ?? old('tdjamaat-first-steps-small') !== null,
        done: [...new Set([...(s.done ?? []), ...oldSet('tdjamaat-first-steps-done')])],
        later: [...new Set([...(s.later ?? []), ...oldSet('tdjamaat-first-steps-later')])]
    };
};
export const saveSteps = (patch: Partial<Steps>) => {
    const p = read();
    const next = { ...p, steps: { ...loadSteps(), ...patch } };
    if (JSON.stringify(next) === JSON.stringify(p)) return;
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* not critical */ }
    localChanged();
};

/** Any other small choice kept with the prefs (the khatm plan, …): by name. */
export const loadPref = <T,>(name: string): T | null => { const v = (read() as Record<string, unknown>)[name]; return v === undefined || v === null ? null : v as T; };
export const savePref = (name: string, value: unknown) => {
    const p = read() as Record<string, unknown>;
    const next = { ...p, [name]: value };
    if (JSON.stringify(next) === JSON.stringify(p)) return;
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* not critical */ }
    localChanged();
};
