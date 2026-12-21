import { dayKey } from '../utils/zikr';
import type { ZikrStore } from '../utils/zikr';
import type { PracticeStore } from './practice';
import { pagesCount } from './practice';

export interface DayMark {
    key: string;
    date: Date;
    zikr: number;
    tasbihat: number;
    pages: number;
    level: number;
}

const markOf = (zikr: ZikrStore, practice: PracticeStore, date: Date): DayMark => {
    const key = dayKey(date);
    const z = Object.values(zikr.days[key] ?? {}).reduce((a, b) => a + b, 0);
    const tb = (practice.tasbihat[key] ?? []).length;
    const pg = pagesCount(practice, key);
    return { key, date, zikr: z, tasbihat: tb, pages: pg, level: (z > 0 ? 1 : 0) + (tb > 0 ? 1 : 0) + (pg > 0 ? 1 : 0) };
};

export const lastMarks = (zikr: ZikrStore, practice: PracticeStore, n: number, now = new Date()): DayMark[] =>
    Array.from({ length: n }, (_, i) => markOf(zikr, practice, new Date(now.getFullYear(), now.getMonth(), now.getDate() - (n - 1 - i))));

export const currentRun = (zikr: ZikrStore, practice: PracticeStore, now = new Date()): number => {
    let d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (markOf(zikr, practice, d).level === 0) d = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1);
    let n = 0;
    while (n < 400 && markOf(zikr, practice, d).level > 0) { n++; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1); }
    return n;
};

export const bestRun = (zikr: ZikrStore, practice: PracticeStore): number => {
    const keys = new Set([...Object.keys(zikr.days), ...Object.keys(practice.tasbihat), ...Object.keys(practice.pages), ...Object.keys(practice.again ?? {})]);
    const kept = [...keys].filter(k => {
        const [y, m, d] = k.split('-').map(Number);
        return markOf(zikr, practice, new Date(y, m - 1, d)).level > 0;
    }).sort();
    let best = 0, run = 0, prev: Date | null = null;
    for (const k of kept) {
        const [y, m, d] = k.split('-').map(Number);
        const date = new Date(y, m - 1, d);
        run = prev && Math.round((date.getTime() - prev.getTime()) / 864e5) === 1 ? run + 1 : 1;
        best = Math.max(best, run);
        prev = date;
    }
    return best;
};
