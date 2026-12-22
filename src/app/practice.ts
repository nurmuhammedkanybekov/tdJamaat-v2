import { dayKey, loadZikr } from '../utils/zikr';
import type { ZikrStore } from '../utils/zikr';
import { thursdayOf } from '../utils/weekDates';
import { localChanged } from '../utils/localEvent';
import { dayDeltas, didOf, tellDid } from '../utils/did';

const KEY = 'tdjamaat-practice-v1';
const KEEP_DAYS = 1100;

export interface PracticeStore {
    tasbihat: Record<string, string[]>;
    pages: Record<string, number[]>;
    off?: Record<string, number>;
    on?: Record<string, number>;
    again?: Record<string, Again>;
    tr?: Record<string, Again>;
}

export interface Again { at: number; l: number[] }

const cleanAgain = (v: unknown): Record<string, Again> => {
    const out: Record<string, Again> = {};
    if (!v || typeof v !== 'object') return out;
    for (const [k, a] of Object.entries(v as Record<string, unknown>)) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !a || typeof a !== 'object') continue;
        const { at, l } = a as { at?: unknown; l?: unknown };
        if (typeof at !== 'number' || !Array.isArray(l)) continue;
        out[k] = { at, l: l.filter((p): p is number => Number.isInteger(p) && p >= 1 && p <= 604).slice(0, 2000) };
    }
    return out;
};

export const againOf = (s: PracticeStore, k: string) => s.again?.[k]?.l ?? [];
export const pagesCount = (s: PracticeStore, k: string) => (s.pages[k] ?? []).length + againOf(s, k).length;
export const pageTimesOn = (s: PracticeStore, page: number, k: string) => ((s.pages[k] ?? []).includes(page) ? 1 : 0) + againOf(s, k).filter(p => p === page).length;
const countsOf = (s: PracticeStore) => {
    const out: Record<string, number> = {};
    for (const k of new Set([...Object.keys(s.pages), ...Object.keys(s.again ?? {})])) out[k] = pagesCount(s, k);
    return out;
};

const empty = (): PracticeStore => ({ tasbihat: {}, pages: {} });

export const loadPractice = (): PracticeStore => {
    try {
        const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<PracticeStore> | null;
        return { tasbihat: s?.tasbihat ?? {}, pages: s?.pages ?? {}, off: s?.off ?? {}, on: s?.on ?? {}, again: cleanAgain(s?.again), tr: cleanAgain(s?.tr) };
    } catch { return empty(); }
};

const trim = <T>(days: Record<string, T>): Record<string, T> => {
    const keys = Object.keys(days).sort();
    const out = { ...days };
    for (const k of keys.slice(0, Math.max(0, keys.length - KEEP_DAYS))) delete out[k];
    return out;
};

const trimMarks = (m: Record<string, number> | undefined, keep: Set<string>) =>
    Object.fromEntries(Object.entries(m ?? {}).filter(([k]) => keep.has(k.split('|')[1])));

export const savePractice = (s: PracticeStore) => {
    const before = loadPractice();
    const pages = trim(s.pages), tasbihat = trim(s.tasbihat);
    const keep = new Set([...Object.keys(pages), ...Object.keys(tasbihat)]);
    const again = trim(s.again ?? {}), tr = trim(s.tr ?? {});
    try { localStorage.setItem(KEY, JSON.stringify({ tasbihat, pages, off: trimMarks(s.off, keep), on: trimMarks(s.on, keep), ...(Object.keys(again).length ? { again } : {}), ...(Object.keys(tr).length ? { tr } : {}) })); } catch {}
    window.dispatchEvent(new Event('tdjamaat-practice'));
    localChanged();
    tellDid([
        didOf('quran', dayDeltas(countsOf(before), countsOf({ ...s, pages, again }), v => v ?? 0)),
        didOf('quran_ru', dayDeltas(before.tr, tr, v => v?.l.length ?? 0))
    ]);
};

const stamp = (s: PracticeStore, keys: string[], undo: boolean): Pick<PracticeStore, 'off' | 'on'> => {
    const off = { ...s.off }, on = { ...s.on }, at = Date.now();
    for (const k of keys) {
        if (undo) off[k] = at;
        else if (off[k]) on[k] = at;
    }
    return { off, on };
};

export const markTasbihat = (s: PracticeStore, prayer: string, done: boolean, now = new Date()): PracticeStore => {
    const key = dayKey(now);
    const have = new Set(s.tasbihat[key] ?? []);
    if (done) have.add(prayer); else have.delete(prayer);
    return { ...s, ...stamp(s, [`t|${key}|${prayer}`], !done), tasbihat: { ...s.tasbihat, [key]: [...have] } };
};

export const tasbihatDone = (s: PracticeStore, prayer: string, now = new Date()) => (s.tasbihat[dayKey(now)] ?? []).includes(prayer);

export const addPages = (s: PracticeStore, pages: number[], now = new Date()): PracticeStore => {
    const key = dayKey(now);
    const have = new Set(s.pages[key] ?? []);
    const before = have.size;
    pages.forEach(p => have.add(p));
    if (have.size === before) return s;
    return { ...s, ...stamp(s, pages.map(p => `p|${key}|${p}`), false), pages: { ...s.pages, [key]: [...have].sort((a, b) => a - b) } };
};

const withAgain = (s: PracticeStore, key: string, l: number[]): PracticeStore => {
    const again = { ...s.again };
    again[key] = { at: Date.now(), l: [...l].sort((a, b) => a - b) };
    return { ...s, again };
};

export const readPages = (s: PracticeStore, pages: number[], now = new Date()): PracticeStore => {
    const key = dayKey(now);
    const have = new Set(s.pages[key] ?? []);
    const fresh = [...new Set(pages)].filter(p => !have.has(p));
    const repeat = [...new Set(pages)].filter(p => have.has(p));
    const next = fresh.length ? addPages(s, fresh, now) : s;
    return repeat.length ? withAgain(next, key, [...againOf(next, key), ...repeat]) : next;
};

export const unreadPage = (s: PracticeStore, page: number, now = new Date()): PracticeStore => {
    const key = dayKey(now);
    const l = againOf(s, key);
    const at = l.lastIndexOf(page);
    if (at >= 0) return withAgain(s, key, [...l.slice(0, at), ...l.slice(at + 1)]);
    return removePage(s, page, now);
};

export const trOf = (s: PracticeStore, k: string) => s.tr?.[k]?.l ?? [];
export const trCount = (s: PracticeStore, k: string) => trOf(s, k).length;
export const trTimesOn = (s: PracticeStore, page: number, k: string) => trOf(s, k).filter(p => p === page).length;
const withTr = (s: PracticeStore, key: string, l: number[]): PracticeStore => ({ ...s, tr: { ...s.tr, [key]: { at: Date.now(), l: [...l].sort((a, b) => a - b) } } });
export const readTranslation = (s: PracticeStore, pages: number[], now = new Date()): PracticeStore => {
    const key = dayKey(now);
    return withTr(s, key, [...trOf(s, key), ...new Set(pages)]);
};
export const unreadTranslation = (s: PracticeStore, page: number, now = new Date()): PracticeStore => {
    const key = dayKey(now), l = trOf(s, key), at = l.lastIndexOf(page);
    return at < 0 ? s : withTr(s, key, [...l.slice(0, at), ...l.slice(at + 1)]);
};
export const removeTranslation = (s: PracticeStore, pages: number[], now = new Date()): PracticeStore => {
    const key = dayKey(now), drop = new Set(pages);
    return withTr(s, key, trOf(s, key).filter(p => !drop.has(p)));
};

export const removePage = (s: PracticeStore, page: number, now = new Date()): PracticeStore => removePages(s, [page], now);

export const removePages = (s: PracticeStore, pages: number[], now = new Date()): PracticeStore => {
    const key = dayKey(now), drop = new Set(pages);
    const base = { ...s, ...stamp(s, pages.map(p => `p|${key}|${p}`), true), pages: { ...s.pages, [key]: (s.pages[key] ?? []).filter(p => !drop.has(p)) } };
    const l = againOf(s, key);
    return l.some(p => drop.has(p)) ? withAgain(base, key, l.filter(p => !drop.has(p))) : base;
};

export const pagesOfDay = (s: PracticeStore, now = new Date()) => s.pages[dayKey(now)] ?? [];

export const pageReadToday = (s: PracticeStore, page: number, now = new Date()) => (s.pages[dayKey(now)] ?? []).includes(page);

export const pagesOn = (s: PracticeStore, now = new Date()) => pagesCount(s, dayKey(now));

export const SALAWAT_IDS = new Set(['salawat', 'salli_sallim']);

export interface WeekTotals {
    start: string;
    end: string;
    salawat: number;
    zikr: number;
    tasbihat: number;
    pages: number;
}

export const weekTotals = (zikr: ZikrStore, practice: PracticeStore, now = new Date()): WeekTotals => {
    const start = thursdayOf(now);
    const [y, m, d] = start.split('-').map(Number);
    const end = dayKey(new Date(y, m - 1, d + 6));
    let salawat = 0, other = 0, tasbihat = 0, pages = 0;
    for (let i = 0; i < 7; i++) {
        const key = dayKey(new Date(y, m - 1, d + i));
        for (const [id, n] of Object.entries(zikr.days[key] ?? {})) {
            if (SALAWAT_IDS.has(id)) salawat += n; else other += n;
        }
        tasbihat += (practice.tasbihat[key] ?? []).length;
        pages += pagesCount(practice, key);
    }
    return { start, end, salawat, zikr: other, tasbihat, pages };
};

export const currentWeekTotals = (now = new Date()) => weekTotals(loadZikr(), loadPractice(), now);
