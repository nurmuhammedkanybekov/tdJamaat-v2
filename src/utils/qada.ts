import type { City } from './prayer';
import { prayerTimes } from './prayer';
import { dayKey, deviceId } from './zikr';

/** Missed prayers that are made up. In the Hanafi school these are the five obligatory prayers and witr. */
export type QadaPrayer = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha' | 'witr';
export const FARD: QadaPrayer[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
export const QADA_PRAYERS: QadaPrayer[] = [...FARD, 'witr'];
export type Counts = Partial<Record<QadaPrayer, number>>;

type Pair = [number, number];
/** device > day > prayer > [added, taken back]. Both numbers only grow, so two devices are joined without losing or doubling anything. */
type Book = Record<string, Record<string, Partial<Record<QadaPrayer, Pair>>>>;
export interface QadaStore {
    /** What was owed at the start. Everything prayed and missed since then is in the two books. */
    base?: { n: Counts; at: number };
    done: Book;
    missed: Book;
    witr?: { on: boolean; at: number };
    plan?: { days: number; at: number };
    /** Missed in the prayer journal. Counted from it each time and never saved here, so a changed mark changes the debt too. */
    auto?: Counts;
}
export const MAX_OWED = 99999;

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const whole = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(MAX_OWED, Math.floor(v)) : 0);
const cleanCounts = (v: unknown): Counts => {
    const out: Counts = {};
    if (isObj(v)) for (const p of QADA_PRAYERS) { const n = whole(v[p]); if (n) out[p] = n; }
    return out;
};
const cleanBook = (v: unknown): Book => {
    const out: Book = {};
    if (!isObj(v)) return out;
    for (const [dev, days] of Object.entries(v)) {
        if (!isObj(days)) continue;
        for (const [day, row] of Object.entries(days)) {
            if (!isObj(row) || !/^\d{4}-\d{2}-\d{2}$/.test(day)) continue;
            for (const p of QADA_PRAYERS) {
                const x = row[p];
                if (Array.isArray(x) && (whole(x[0]) || whole(x[1]))) ((out[dev] ??= {})[day] ??= {})[p] = [whole(x[0]), whole(x[1])];
            }
        }
    }
    return out;
};
export const cleanQada = (raw: unknown): QadaStore => {
    const s = isObj(raw) ? raw : {};
    const at = (v: unknown) => (isObj(v) ? whole0(v.at) : 0);
    return {
        ...(isObj(s.base) ? { base: { n: cleanCounts(s.base.n), at: at(s.base) } } : {}),
        done: cleanBook(s.done), missed: cleanBook(s.missed),
        ...(isObj(s.witr) ? { witr: { on: s.witr.on !== false, at: at(s.witr) } } : {}),
        ...(isObj(s.plan) ? { plan: { days: Math.max(1, Math.min(10, whole(s.plan.days) || 1)), at: at(s.plan) } } : {})
    };
};
const whole0 = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

const joinBooks = (a: Book, b: Book): Book => {
    const out: Book = {};
    for (const src of [a, b]) for (const [dev, days] of Object.entries(src)) for (const [day, row] of Object.entries(days)) {
        const to = ((out[dev] ??= {})[day] ??= {});
        for (const p of QADA_PRAYERS) {
            const x = row[p], y = to[p];
            if (x) to[p] = y ? [Math.max(x[0], y[0]), Math.max(x[1], y[1])] : [...x];
        }
    }
    return out;
};
const later = <T extends { at: number }>(a: T | undefined, b: T | undefined) => (!a ? b : !b ? a : a.at >= b.at ? a : b);
export const mergeQada = (a: unknown, b: unknown): QadaStore => {
    const x = cleanQada(a), y = cleanQada(b);
    const base = later(x.base, y.base), witr = later(x.witr, y.witr), plan = later(x.plan, y.plan);
    return { ...(base ? { base } : {}), done: joinBooks(x.done, y.done), missed: joinBooks(x.missed, y.missed), ...(witr ? { witr } : {}), ...(plan ? { plan } : {}) };
};

const missedOf = (s: QadaStore) => { const out = sum(s.missed); for (const p of QADA_PRAYERS) out[p] += s.auto?.[p] ?? 0; return out; };
const sum = (b: Book, day?: string): Record<QadaPrayer, number> => {
    const out = { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0, witr: 0 };
    for (const days of Object.values(b)) for (const [d, row] of Object.entries(days)) {
        if (day && d !== day) continue;
        for (const p of QADA_PRAYERS) { const x = row[p]; if (x) out[p] += x[0] - x[1]; }
    }
    return out;
};
export const withWitr = (s: QadaStore) => s.witr?.on !== false;
export const shownPrayers = (s: QadaStore) => (withWitr(s) ? QADA_PRAYERS : FARD);

export interface QadaView { rows: Array<{ p: QadaPrayer; left: number; done: number; today: number }>; left: number; done: number; today: number; total: number; pct: number; most: number; fardLeft: number; started: boolean }
export const qadaView = (s: QadaStore, now = new Date()): QadaView => {
    const done = sum(s.done), missed = missedOf(s), today = sum(s.done, dayKey(now));
    const rows = shownPrayers(s).map(p => ({ p, done: Math.max(0, done[p]), today: Math.max(0, today[p]), left: Math.max(0, (s.base?.n[p] ?? 0) + missed[p] - done[p]) }));
    const add = (f: (r: typeof rows[number]) => number) => rows.reduce((n, r) => n + f(r), 0);
    const left = add(r => r.left), all = add(r => r.done);
    return {
        rows, left, done: all, today: add(r => r.today), total: left + all, pct: left + all ? (all / (left + all)) * 100 : 0,
        most: Math.max(0, ...rows.map(r => r.left)), fardLeft: rows.filter(r => r.p !== 'witr').reduce((n, r) => n + r.left, 0),
        started: !!s.base || left > 0 || all > 0
    };
};

const write = (b: Book, p: QadaPrayer, by: number, day: string): Book => {
    const me = deviceId(), [plus, minus] = b[me]?.[day]?.[p] ?? [0, 0];
    return { ...b, [me]: { ...b[me], [day]: { ...b[me]?.[day], [p]: by > 0 ? [plus + by, minus] : [plus, minus - by] } } };
};
/** Never more than is owed, and never fewer than were prayed that day. */
export const prayed = (s: QadaStore, p: QadaPrayer, by = 1, now = new Date()): QadaStore => {
    const r = qadaView(s, now).rows.find(x => x.p === p);
    if (!r) return s;
    const step = by > 0 ? Math.min(by, r.left) : -Math.min(-by, r.today);
    return step ? { ...s, done: write(s.done, p, step, dayKey(now)) } : s;
};
export const prayedDay = (s: QadaStore, now = new Date()): QadaStore => shownPrayers(s).reduce((x, p) => prayed(x, p, 1, now), s);
export const missedOne = (s: QadaStore, p: QadaPrayer, by = 1, now = new Date()): QadaStore => {
    const today = sum(s.missed, dayKey(now))[p];
    const step = by > 0 ? by : -Math.min(-by, Math.max(0, today));
    return step ? { ...s, missed: write(s.missed, p, step, dayKey(now)) } : s;
};
/** The person says how many are left now. What is already in the books stays there, the start is counted back from it. */
export const setLeft = (s: QadaStore, left: Counts, now = Date.now()): QadaStore => {
    const done = sum(s.done), missed = missedOf(s), n: Counts = {};
    for (const p of QADA_PRAYERS) {
        const v = p in left ? whole(left[p]) : Math.max(0, (s.base?.n[p] ?? 0) + missed[p] - done[p]);
        n[p] = v + done[p] - missed[p];
    }
    const under = QADA_PRAYERS.filter(p => n[p]! < 0);
    let out: QadaStore = { ...s, base: { n: cleanCounts(n), at: now } };
    // fewer than what was written down as missed: the surplus is taken back from the book of missed prayers
    for (const p of under) out = { ...out, missed: write(out.missed, p, n[p]!, dayKey(new Date(now))) };
    return out;
};

/** Rounded up: it is better to pray a little more than to leave some out. */
export const estimate = (years: number, months: number, offPerMonth = 0): number => {
    const m = Math.max(0, years) * 12 + Math.max(0, months);
    const off = Math.max(0, Math.min(15, offPerMonth));
    return Math.min(MAX_OWED, Math.ceil(m * (365.25 / 12) - Math.floor(m) * off));
};
export const daysToFinish = (v: QadaView, perDay: number) => Math.ceil(v.most / Math.max(1, perDay));
export const daysDone = (s: QadaStore, count: number, now = new Date()) => Array.from({ length: count }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (count - 1 - i), 12), row = sum(s.done, dayKey(d));
    return { d, n: shownPrayers(s).reduce((k, p) => k + Math.max(0, row[p]), 0) };
});

export type Closed = 'sunrise' | 'zenith' | 'sunset';
/** The three times when a missed prayer is not prayed. The edges are rounded to the safe side. */
export const closedTimes = (city: City, now: Date): Array<{ k: Closed; from: Date; to: Date }> => {
    const x = prayerTimes(city, now), min = (d: Date, n: number) => new Date(d.getTime() + n * 60000);
    return [
        { k: 'sunrise', from: x.sunrise, to: min(x.sunrise, 20) },
        { k: 'zenith', from: min(x.dhuhr, -10), to: x.dhuhr },
        { k: 'sunset', from: min(x.maghrib, -40), to: x.maghrib }
    ];
};
export const closedNow = (city: City, now: Date) => closedTimes(city, now).find(c => now >= c.from && now < c.to) ?? null;

export interface Road { unit: 'day' | 'month'; size: number; all: number; full: number; part: number; toNext: number }
/** The whole debt cut into pieces a person can finish: days when it is short, months when it is long. */
export const roadOf = (v: QadaView): Road => {
    const day = Math.max(1, v.rows.length), unit = v.total <= 45 * day ? 'day' as const : 'month' as const;
    const size = unit === 'day' ? day : day * 30, all = Math.ceil(v.total / size), full = Math.floor(v.done / size);
    const end = Math.min(v.total, (full + 1) * size), part = v.left ? (v.done - full * size) / Math.max(1, end - full * size) : 0;
    return { unit, size, all, full: v.left ? full : all, part, toNext: v.left ? end - v.done : 0 };
};
/** Prayers a day over the last two weeks, counted from the first day that has any. Too few days say nothing. */
export const realPace = (s: QadaStore, now = new Date()): number => {
    const days = daysDone(s, 14, now), from = days.findIndex(d => d.n > 0);
    if (from < 0 || days.length - from < 5) return 0;
    const list = days.slice(from, days[days.length - 1].n ? undefined : -1);
    return list.reduce((n, d) => n + d.n, 0) / list.length;
};
