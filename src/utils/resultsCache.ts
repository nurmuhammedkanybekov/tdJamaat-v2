import type { DataFile, House } from '../types';
import { getLang } from '../i18n';

const KEY = 'tdjamaat-results-v1';
export const CACHE_MAX_AGE = 14 * 24 * 3600_000;

export interface CachedResults { who: string; at: number; data: DataFile; houses: House[]; lang?: string; version?: string | null }

export const readResults = (who: string, now = Date.now()): CachedResults | null => {
    try {
        const raw = localStorage.getItem(KEY);
        if (!raw) return null;
        const c = JSON.parse(raw) as CachedResults;
        if (!c || c.who !== who || (c.lang ?? 'ky') !== getLang() ||
             !c.data?.weeks || now - c.at > CACHE_MAX_AGE) return null;
        return c;
    } catch { return null; }
};

export const writeResults = (who: string, data: DataFile, houses: House[], now = Date.now(), version: string | null = null) => {
    try { localStorage.setItem(KEY, JSON.stringify({ who, at: now, data, houses, lang: getLang(), version })); } catch { /* storage full or blocked: not critical */ }
};

export const clearResults = () => {
    try { localStorage.removeItem(KEY); } catch { /* not critical */ }
};
