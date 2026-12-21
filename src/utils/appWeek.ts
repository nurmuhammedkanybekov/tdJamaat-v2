import type { MetricValues } from '../types';

export type Metric = keyof MetricValues;
export type AppWeek = Partial<Record<Metric, number>>;

export interface PracticeRow { day: string; salawat: number; zikr: number; tasbihat: number; pages: number }
export interface Round { start: string; nights: string[] }

export const APP_METRICS: Metric[] = ['К-К', 'СВТ', 'ТХЖ', 'ИСТГ', 'ТСП'];

const addDays = (k: string, n: number) => { const [y, m, d] = k.split('-').map(Number); const x = new Date(y, m - 1, d + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };

export const appWeekOf = (rows: PracticeRow[], rounds: Round[], start: string, end: string, usesApp: boolean): AppWeek => {
    const out: AppWeek = {};
    if (usesApp) {
        let pages = 0, salawat = 0, zikr = 0, tasbihat = 0;
        for (const r of rows) {
            if (r.day < start || r.day > end) continue;
            pages += r.pages; salawat += r.salawat; zikr += r.zikr; tasbihat += r.tasbihat;
        }
        Object.assign(out, { 'К-К': pages, 'СВТ': salawat, 'ИСТГ': zikr, 'ТСП': tasbihat });
    }
    const covering = rounds.filter(r => r.start <= end && addDays(r.start, 60) > start);
    if (covering.length) {
        const nights = new Set(covering.flatMap(r => r.nights).filter(n => n >= start && n <= end));
        out['ТХЖ'] = nights.size;
    }
    return out;
};

export type Mark = 'same' | 'app-more' | 'paper-more' | null;
export const markOf = (typed: number | undefined, app: number | undefined): Mark => {
    if (app === undefined) return null;
    const v = typed ?? 0;
    if (v === 0 && app === 0) return null;
    if (v === app) return 'same';
    return app > v ? 'app-more' : 'paper-more';
};

export const takeApp = (actual: MetricValues, app: AppWeek): { actual: MetricValues; changed: number } => {
    const next = { ...actual };
    let changed = 0;
    for (const k of APP_METRICS) {
        const a = app[k];
        if (a !== undefined && a > (next[k] ?? 0)) { next[k] = a; changed++; }
    }
    return { actual: next, changed };
};

export const appMore = (actual: MetricValues, app: AppWeek) => APP_METRICS.filter(k => markOf(actual[k], app[k]) === 'app-more').length;
