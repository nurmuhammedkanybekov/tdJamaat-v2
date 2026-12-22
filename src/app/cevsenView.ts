import { useState } from 'react';
import { PACES } from '../utils/cevsen';
import { getLang } from '../i18n';

export type CevsenMode = 'lines' | 'flow';
export type CevsenScript = 'cyr' | 'lat';
export interface CevsenView { mode: CevsenMode; size: number; tr: boolean; meal: boolean; days: number; script?: CevsenScript }
export const scriptOf = (v: CevsenView): CevsenScript => v.script ?? (getLang() === 'en' ? 'lat' : 'cyr');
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
        try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
        return next;
    });
    return [v, set];
};
