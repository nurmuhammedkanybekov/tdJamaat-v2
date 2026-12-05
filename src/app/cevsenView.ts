// How the Jawshan is read, kept on this device: the view, the Arabic's size,
// what is shown under it, and the pace (a round in how many days).
import { useState } from 'react';
import { PACES } from '../utils/cevsen';

export type CevsenMode = 'lines' | 'flow';
export interface CevsenView { mode: CevsenMode; size: number; tr: boolean; meal: boolean; days: number }
const KEY = 'tdjamaat-cevsen-view';
const DEFAULT: CevsenView = { mode: 'lines', size: 2.1, tr: true, meal: false, days: 10 };
export const CEVSEN_SIZES = { min: 1.5, max: 3.6, step: 0.25 };

export const loadCevsenView = (): CevsenView => {
    try {
        const v = { ...DEFAULT, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<CevsenView> };
        return {
            ...v,
            size: Math.min(CEVSEN_SIZES.max, Math.max(CEVSEN_SIZES.min, Number(v.size) || DEFAULT.size)),
            days: (PACES as readonly number[]).includes(v.days) ? v.days : DEFAULT.days
        };
    } catch { return DEFAULT; }
};

export const useCevsenView = (): [CevsenView, (f: (v: CevsenView) => CevsenView) => void] => {
    const [v, setV] = useState<CevsenView>(loadCevsenView);
    const set = (f: (v: CevsenView) => CevsenView) => setV(old => {
        const next = f(old);
        try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* not critical */ }
        return next;
    });
    return [v, set];
};
