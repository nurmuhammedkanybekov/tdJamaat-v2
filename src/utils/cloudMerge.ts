// What a personal account keeps, and how two copies of it become one: the
// phone's and the one saved from another device. Counts never add up twice
// (the larger is kept), marks are joined, and a setting made on this device
// wins over the saved one. Pure functions; src/services/cloudStore.ts does
// the reading and writing.

export type CloudKey = 'zikr' | 'practice' | 'quran' | 'tasbihat' | 'city' | 'calendar' | 'prefs' | 'ink';
export const CLOUD_KEYS: CloudKey[] = ['zikr', 'practice', 'quran', 'tasbihat', 'city', 'calendar', 'prefs', 'ink'];

import { mergeCalendarStores } from './calendarStore';
import { mergeCevsen } from './cevsen';
import { mergeTahajjud } from './tahajjud';
import { normalizeProgress } from './challenges';

/** A personal month challenge on two devices: the later level, every day of either. */
const mergeMonths = (a: unknown, b: unknown): Record<string, unknown> => {
    const x = (a && typeof a === 'object' ? a : {}) as Record<string, Record<string, unknown>>;
    const y = (b && typeof b === 'object' ? b : {}) as Record<string, Record<string, unknown>>;
    const out: Record<string, unknown> = { ...y };
    for (const [k, v] of Object.entries(x)) {
        const w = y[k];
        if (!w) { out[k] = v; continue; }
        // The copy changed last wins whole: a day taken back or a number lowered
        // stays so (a union would bring them back from the other device). What
        // the app counts by itself is counted again on each device anyway.
        const newer = String(v.updatedAt ?? '') >= String(w.updatedAt ?? '') ? v : w;
        out[k] = { ...newer, progress: normalizeProgress(newer.progress) };
    }
    return out;
};
import { mergeMarks } from './chatSeen';
import { mergeInk } from './ink';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const obj = (v: unknown): Obj => (isObj(v) ? v : {});
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

/** day → id → count: the larger count of each. */
const maxCounts = (a: unknown, b: unknown) => {
    const out: Record<string, Record<string, number>> = {};
    for (const src of [obj(a), obj(b)]) {
        for (const [day, ids] of Object.entries(src)) {
            const d = (out[day] ??= {});
            for (const [id, n] of Object.entries(obj(ids))) d[id] = Math.max(d[id] ?? 0, num(n));
        }
    }
    return out;
};

/** day → list: both lists joined. */
const joinDays = <T extends string | number>(a: unknown, b: unknown, sort: (x: T, y: T) => number) => {
    const out: Record<string, T[]> = {};
    for (const src of [obj(a), obj(b)]) {
        for (const [day, list] of Object.entries(src)) {
            if (!Array.isArray(list)) continue;
            out[day] = [...new Set([...(out[day] ?? []), ...(list as T[])])].sort(sort);
        }
    }
    return out;
};

export const mergeZikr = (local: unknown, saved: unknown) => {
    const l = obj(local), s = obj(saved);
    const current: Record<string, number> = {};
    for (const src of [obj(s.current), obj(l.current)]) for (const [id, n] of Object.entries(src)) current[id] = Math.max(current[id] ?? 0, num(n));
    // Own zikrs: both devices' kept (by id; this device's version first).
    const custom = new Map<string, Obj>();
    for (const src of [s.custom, l.custom]) if (Array.isArray(src)) for (const c of src) if (isObj(c) && typeof c.id === 'string') custom.set(c.id, c);
    const favs = Array.isArray(l.favs) && (l.favs.length || !Array.isArray(s.favs)) ? l.favs : Array.isArray(s.favs) ? s.favs : [];
    // A count set by hand (a correction) is kept as set: the later correction wins.
    const fixed: Record<string, { n: number; at: number }> = {};
    for (const src of [obj(s.fixed), obj(l.fixed)]) {
        for (const [k, v] of Object.entries(src)) {
            const f = obj(v);
            if (!fixed[k] || num(f.at) >= fixed[k].at) fixed[k] = { n: num(f.n), at: num(f.at) };
        }
    }
    const days = maxCounts(l.days, s.days);
    for (const [k, f] of Object.entries(fixed)) {
        const [d, id] = [k.slice(0, k.indexOf('|')), k.slice(k.indexOf('|') + 1)];
        (days[d] ??= {})[id] = f.n;
    }
    return { ...s, ...l, days, fixed, current, targets: { ...obj(s.targets), ...obj(l.targets) }, custom: [...custom.values()], favs, weekGoal: num(l.weekGoal) || num(s.weekGoal), weekPlan: { ...obj(s.weekPlan), ...obj(l.weekPlan) }, cevsen: mergeCevsen(l.cevsen, s.cevsen), tahajjud: mergeTahajjud(l.tahajjud, s.tahajjud), months: mergeMonths(l.months, s.months) };
};

/** key → time: the later time of each. */
const laterTimes = (a: unknown, b: unknown) => {
    const out: Record<string, number> = {};
    for (const src of [obj(a), obj(b)]) for (const [k, v] of Object.entries(src)) out[k] = Math.max(out[k] ?? 0, num(v));
    return out;
};

/** Marks are joined, except one taken back (on either device) and not made again since. */
export const mergePractice = (local: unknown, saved: unknown) => {
    const l = obj(local), s = obj(saved);
    const off = laterTimes(l.off, s.off), on = laterTimes(l.on, s.on);
    const gone = (k: string) => !!off[k] && !((on[k] ?? 0) > off[k]);
    const keepOnly = <T extends string | number>(days: Record<string, T[]>, kind: string) =>
        Object.fromEntries(Object.entries(days).map(([d, list]) => [d, list.filter(x => !gone(`${kind}|${d}|${x}`))]));
    return {
        tasbihat: keepOnly(joinDays<string>(l.tasbihat, s.tasbihat, (x, y) => x.localeCompare(y)), 't'),
        pages: keepOnly(joinDays<number>(l.pages, s.pages, (x, y) => x - y), 'p'),
        off, on
    };
};

export const mergeQuran = (local: unknown, saved: unknown) => {
    const l = obj(local), s = obj(saved);
    // The place one stopped reading: the later one (an older copy has no time: the phone's wins).
    const ll = isObj(l.last) ? l.last : null, sl = isObj(s.last) ? s.last : null;
    const last = ll && sl ? (String(sl.at ?? '') > String(ll.at ?? '') ? sl : ll) : ll ?? sl ?? undefined;
    const marks = new Map<string, Obj>();
    for (const src of [s.marks, l.marks]) {
        if (!Array.isArray(src)) continue;
        for (const m of src) if (isObj(m)) marks.set(`${m.surah}:${m.ayah}`, m);
    }
    const out: Obj = { ...s, ...l, marks: [...marks.values()] };
    if (last) out.last = last; else delete out.last;
    // The reading marked last: the later one.
    const lm = isObj(l.marked) ? l.marked : null, sm = isObj(s.marked) ? s.marked : null;
    const marked = lm && sm ? (String(sm.at ?? '') > String(lm.at ?? '') ? sm : lm) : lm ?? sm;
    if (marked) out.marked = marked; else delete out.marked;
    return out;
};

/** Fasts, tasks and notes: the later change of each (src/app/fasting.ts). */
export const mergeCalendar = (local: unknown, saved: unknown) => mergeCalendarStores(local, saved);

/** Settings: this device's choice, else the saved one. */
export const mergeSettings = (local: unknown, saved: unknown) => ({ ...obj(saved), ...obj(local) });

export const MERGE: Record<CloudKey, (local: unknown, saved: unknown) => unknown> = {
    zikr: mergeZikr,
    practice: mergePractice,
    quran: mergeQuran,
    tasbihat: mergeSettings,
    city: (local, saved) => local ?? saved,
    calendar: mergeCalendar,
    prefs: (local, saved) => mergePrefs(local, saved),
    ink: (local, saved) => mergeInk(local, saved)
};

/** Small choices that must follow the person (src/utils/prefs.ts): a step
 *  closed once stays closed, marks are joined, a fold follows this device. */
export const mergePrefs = (local: unknown, saved: unknown) => {
    const l = obj(local), s = obj(saved);
    const ls = obj(l.steps), ss = obj(s.steps);
    const arr = (x: unknown) => (Array.isArray(x) ? x.map(String) : []);
    return {
        ...s, ...l,
        // How far each chat was read: the furthest either device got.
        ...(l.seen || s.seen ? { seen: mergeMarks(s.seen, l.seen) } : {}),
        steps: {
            hidden: !!ls.hidden || !!ss.hidden,
            small: ls.small === undefined ? !!ss.small : !!ls.small,
            done: [...new Set([...arr(ss.done), ...arr(ls.done)])],
            later: [...new Set([...arr(ss.later), ...arr(ls.later)])]
        }
    };
};
