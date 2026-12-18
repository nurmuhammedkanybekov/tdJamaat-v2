// What a person does in the app, kept on this phone: zikr counts (utils/zikr),
// tasbihat read, Quran pages read — and the jamaat week (Thursday → Wednesday)
// added up the way the captain's form asks for it.
//
// Nothing here is sent anywhere unless the person is signed in and chooses to
// (src/app/sync.ts); the counts work offline and without an account.
import { dayKey, loadZikr } from '../utils/zikr';
import type { ZikrStore } from '../utils/zikr';
import { thursdayOf } from '../utils/weekDates';
import { localChanged } from '../utils/localEvent';
import { dayDelta, tellDid } from '../utils/did';

const KEY = 'tdjamaat-practice-v1';
// Three years: a khatm read slowly keeps its first pages (src/utils/quranKhatm).
const KEEP_DAYS = 1100;

export interface PracticeStore {
    /** day → prayers whose tasbihat was read that day */
    tasbihat: Record<string, string[]>;
    /** day → mushaf pages read that day */
    pages: Record<string, number[]>;
    /** When a mark was taken back ("p|day|page", "t|day|prayer" → time), so
     *  another device's older copy does not bring it back (utils/cloudMerge). */
    off?: Record<string, number>;
    /** When a taken-back mark was made again (same keys); the later one wins. */
    on?: Record<string, number>;
}

const empty = (): PracticeStore => ({ tasbihat: {}, pages: {} });

export const loadPractice = (): PracticeStore => {
    try {
        const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<PracticeStore> | null;
        return { tasbihat: s?.tasbihat ?? {}, pages: s?.pages ?? {}, off: s?.off ?? {}, on: s?.on ?? {} };
    } catch { return empty(); }
};

const trim = <T>(days: Record<string, T>): Record<string, T> => {
    const keys = Object.keys(days).sort();
    const out = { ...days };
    for (const k of keys.slice(0, Math.max(0, keys.length - KEEP_DAYS))) delete out[k];
    return out;
};

/** Marks of days that are no longer kept are forgotten too. */
const trimMarks = (m: Record<string, number> | undefined, keep: Set<string>) =>
    Object.fromEntries(Object.entries(m ?? {}).filter(([k]) => keep.has(k.split('|')[1])));

export const savePractice = (s: PracticeStore) => {
    const before = loadPractice();
    const pages = trim(s.pages), tasbihat = trim(s.tasbihat);
    const keep = new Set([...Object.keys(pages), ...Object.keys(tasbihat)]);
    try { localStorage.setItem(KEY, JSON.stringify({ tasbihat, pages, off: trimMarks(s.off, keep), on: trimMarks(s.on, keep) })); } catch { /* storage blocked */ }
    window.dispatchEvent(new Event('tdjamaat-practice'));
    localChanged();
    tellDid([{ kind: 'quran', amount: dayDelta(before.pages, pages, v => v?.length ?? 0) }]);
};

// A mark taken back, or made again after that: remembered with its time.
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

/** Takes a page back (marked by mistake). */
export const removePage = (s: PracticeStore, page: number, now = new Date()): PracticeStore => {
    const key = dayKey(now);
    const have = (s.pages[key] ?? []).filter(p => p !== page);
    return { ...s, ...stamp(s, [`p|${key}|${page}`], true), pages: { ...s.pages, [key]: have } };
};

/** Takes pages back from a day. */
export const removePages = (s: PracticeStore, pages: number[], now = new Date()): PracticeStore => {
    const key = dayKey(now), drop = new Set(pages);
    return { ...s, ...stamp(s, pages.map(p => `p|${key}|${p}`), true), pages: { ...s.pages, [key]: (s.pages[key] ?? []).filter(p => !drop.has(p)) } };
};

/** The pages marked on a day. */
export const pagesOfDay = (s: PracticeStore, now = new Date()) => s.pages[dayKey(now)] ?? [];

export const pageReadToday = (s: PracticeStore, page: number, now = new Date()) => (s.pages[dayKey(now)] ?? []).includes(page);

export const pagesOn = (s: PracticeStore, now = new Date()) => (s.pages[dayKey(now)] ?? []).length;

/** The zikr ids counted as salawat (СВТ); every other zikr is ИСТГ. */
export const SALAWAT_IDS = new Set(['salawat', 'salli_sallim']);

export interface WeekTotals {
    /** Thursday the week began */
    start: string;
    /** Wednesday it ends */
    end: string;
    salawat: number;
    zikr: number;
    tasbihat: number;
    pages: number;
}

/** Totals of the jamaat week that contains `now` (Thursday → Wednesday). */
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
        pages += (practice.pages[key] ?? []).length;
    }
    return { start, end, salawat, zikr: other, tasbihat, pages };
};

export const currentWeekTotals = (now = new Date()) => weekTotals(loadZikr(), loadPractice(), now);
