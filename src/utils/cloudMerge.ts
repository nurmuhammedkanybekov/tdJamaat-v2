export type CloudKey = 'zikr' | 'practice' | 'quran' | 'tasbihat' | 'city' | 'calendar' | 'prefs' | 'ink';
export const CLOUD_KEYS: CloudKey[] = ['zikr', 'practice', 'quran', 'tasbihat', 'city', 'calendar', 'prefs', 'ink'];

import { mergeCalendarStores } from './calendarStore';
import { mergeCevsen } from './cevsen';
import { mergeTahajjud } from './tahajjud';
import { mergeQada } from './qada';
import { mergeSalah } from './salah';
import { normalizeProgress } from './challenges';

const mergeMonths = (a: unknown, b: unknown): Record<string, unknown> => {
    const x = (a && typeof a === 'object' ? a : {}) as Record<string, Record<string, unknown>>;
    const y = (b && typeof b === 'object' ? b : {}) as Record<string, Record<string, unknown>>;
    const out: Record<string, unknown> = { ...y };
    for (const [k, v] of Object.entries(x)) {
        const w = y[k];
        if (!w) { out[k] = v; continue; }
        const newer = String(v.updatedAt ?? '') >= String(w.updatedAt ?? '') ? v : w;
        out[k] = { ...newer, progress: normalizeProgress(newer.progress) };
    }
    return out;
};
import { mergeInk } from './ink';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const obj = (v: unknown): Obj => (isObj(v) ? v : {});
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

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

type Pair = [number, number];
type TallyMap = Record<string, Record<string, Record<string, Pair>>>;
const pair = (v: unknown): Pair => (Array.isArray(v) ? [num(v[0]), num(v[1])] : [0, 0]);
const mergeTally = (a: unknown, b: unknown): TallyMap => {
    const out: TallyMap = {};
    for (const src of [obj(a), obj(b)]) {
        for (const [dev, days] of Object.entries(src)) {
            const o = (out[dev] ??= {});
            for (const [day, ids] of Object.entries(obj(days))) {
                const d = (o[day] ??= {});
                for (const [id, v] of Object.entries(obj(ids))) { const [p, m] = pair(v), [q, n] = d[id] ?? [0, 0]; d[id] = [Math.max(p, q), Math.max(m, n)]; }
            }
        }
    }
    return out;
};
const tallySum = (t: TallyMap, day: string, id: string) => Object.values(t).reduce((n, days) => { const [p, m] = days[day]?.[id] ?? [0, 0]; return n + p - m; }, 0);

const tallied = (l: Obj, s: Obj) => {
    const lt = mergeTally(l.tally, {}), st = mergeTally(s.tally, {}), both = mergeTally(l.tally, s.tally);
    const ld = maxCounts(l.days, {}), sd = maxCounts(s.days, {});
    const out: Record<string, Record<string, number>> = {};
    const dayKeys = new Set([...Object.keys(ld), ...Object.keys(sd)]);
    for (const day of dayKeys) {
        const ids = new Set([...Object.keys(ld[day] ?? {}), ...Object.keys(sd[day] ?? {})]);
        for (const id of ids) {
            const base = Math.max((ld[day]?.[id] ?? 0) - tallySum(lt, day, id), (sd[day]?.[id] ?? 0) - tallySum(st, day, id));
            const n = Math.max(0, base + tallySum(both, day, id));
            if (n > 0 || ld[day]?.[id] !== undefined || sd[day]?.[id] !== undefined) (out[day] ??= {})[id] = n;
        }
    }
    return out;
};

export const mergeZikr = (local: unknown, saved: unknown) => {
    const l = obj(local), s = obj(saved);
    const current: Record<string, number> = {};
    for (const src of [obj(s.current), obj(l.current)]) for (const [id, n] of Object.entries(src)) current[id] = Math.max(current[id] ?? 0, num(n));
    const custom = new Map<string, Obj>();
    for (const src of [s.custom, l.custom]) if (Array.isArray(src)) for (const c of src) if (isObj(c) && typeof c.id === 'string') custom.set(c.id, c);
    const customOff = laterTimes(l.customOff, s.customOff);
    for (const id of Object.keys(customOff)) custom.delete(id);
    const favs = Array.isArray(l.favs) && (l.favs.length || !Array.isArray(s.favs)) ? l.favs : Array.isArray(s.favs) ? s.favs : [];
    const fixed: Record<string, { n: number; at: number }> = {};
    for (const src of [obj(s.fixed), obj(l.fixed)]) {
        for (const [k, v] of Object.entries(src)) {
            const f = obj(v);
            if (!fixed[k] || num(f.at) >= fixed[k].at) fixed[k] = { n: num(f.n), at: num(f.at) };
        }
    }
    const days = tallied(l, s);
    for (const [k, f] of Object.entries(fixed)) {
        const [d, id] = [k.slice(0, k.indexOf('|')), k.slice(k.indexOf('|') + 1)];
        (days[d] ??= {})[id] = f.n;
    }
    return { ...s, ...l, ...(Object.keys(customOff).length ? { customOff } : {}), days, fixed, tally: mergeTally(l.tally, s.tally), current, targets: { ...obj(s.targets), ...obj(l.targets) }, custom: [...custom.values()], favs, weekGoal: num(l.weekGoal) || num(s.weekGoal), weekPlan: { ...obj(s.weekPlan), ...obj(l.weekPlan) }, cevsen: mergeCevsen(l.cevsen, s.cevsen), tahajjud: mergeTahajjud(l.tahajjud, s.tahajjud), months: mergeMonths(l.months, s.months), ...(l.qada || s.qada ? { qada: mergeQada(l.qada, s.qada) } : {}), ...(l.salah || s.salah ? { salah: mergeSalah(l.salah, s.salah) } : {}) };
};

const laterTimes = (a: unknown, b: unknown) => {
    const out: Record<string, number> = {};
    for (const src of [obj(a), obj(b)]) for (const [k, v] of Object.entries(src)) out[k] = Math.max(out[k] ?? 0, num(v));
    return out;
};

const againOf = (a: unknown, b: unknown): Record<string, { at: number; l: number[] }> | undefined => {
    const out: Record<string, { at: number; l: number[] }> = {};
    for (const src of [obj(a), obj(b)]) for (const [k, v] of Object.entries(src)) {
        if (!isObj(v) || !Array.isArray(v.l)) continue;
        const at = num(v.at);
        if (!out[k] || at > out[k].at) out[k] = { at, l: (v.l as unknown[]).filter((p): p is number => typeof p === 'number') };
    }
    return Object.keys(out).length ? out : undefined;
};

export const mergePractice = (local: unknown, saved: unknown) => {
    const l = obj(local), s = obj(saved);
    const off = laterTimes(l.off, s.off), on = laterTimes(l.on, s.on);
    const gone = (k: string) => !!off[k] && !((on[k] ?? 0) > off[k]);
    const again = againOf(l.again, s.again), tr = againOf(l.tr, s.tr);
    const keepOnly = <T extends string | number>(days: Record<string, T[]>, kind: string) =>
        Object.fromEntries(Object.entries(days).map(([d, list]) => [d, list.filter(x => !gone(`${kind}|${d}|${x}`))]));
    return {
        tasbihat: keepOnly(joinDays<string>(l.tasbihat, s.tasbihat, (x, y) => x.localeCompare(y)), 't'),
        pages: keepOnly(joinDays<number>(l.pages, s.pages, (x, y) => x - y), 'p'),
        off, on, ...(again ? { again } : {}), ...(tr ? { tr } : {})
    };
};

export const mergeQuran = (local: unknown, saved: unknown) => {
    const l = obj(local), s = obj(saved);
    const ll = isObj(l.last) ? l.last : null, sl = isObj(s.last) ? s.last : null;
    const last = ll && sl ? (String(sl.at ?? '') > String(ll.at ?? '') ? sl : ll) : ll ?? sl ?? undefined;
    const marks = new Map<string, Obj>();
    for (const src of [s.marks, l.marks]) {
        if (!Array.isArray(src)) continue;
        for (const m of src) if (isObj(m)) marks.set(`${m.surah}:${m.ayah}`, m);
    }
    // a mark that was taken off on one device does not come back from the other
    const unmarked = laterTimes(l.unmarked, s.unmarked);
    const kept = [...marks].filter(([k, m]) => !(unmarked[k] >= Date.parse(String(m.at ?? '')))).map(([, m]) => m).sort((a, b) => String(b.at ?? '').localeCompare(String(a.at ?? ''))).slice(0, 50);
    const out: Obj = { ...s, ...l, marks: kept, ...(Object.keys(unmarked).length ? { unmarked } : {}) };
    if (last) out.last = last; else delete out.last;
    const lm = isObj(l.marked) ? l.marked : null, sm = isObj(s.marked) ? s.marked : null;
    const marked = lm && sm ? (String(sm.at ?? '') > String(lm.at ?? '') ? sm : lm) : lm ?? sm;
    if (marked) out.marked = marked; else delete out.marked;
    return out;
};

export const mergeCalendar = (local: unknown, saved: unknown) => mergeCalendarStores(local, saved);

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

export const mergePrefs = (local: unknown, saved: unknown) => {
    const l = obj(local), s = obj(saved);
    const ls = obj(l.steps), ss = obj(s.steps);
    const arr = (x: unknown) => (Array.isArray(x) ? x.map(String) : []);
    return {
        ...s, ...l,
        steps: {
            hidden: !!ls.hidden || !!ss.hidden,
            small: ls.small === undefined ? !!ss.small : !!ls.small,
            done: [...new Set([...arr(ss.done), ...arr(ls.done)])],
            later: [...new Set([...arr(ss.later), ...arr(ls.later)])]
        }
    };
};
