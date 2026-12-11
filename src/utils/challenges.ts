// The month challenges of the three holy months: Rajab, Sha'ban and Ramadan.
// Each month has the same short list of deeds at three levels — gold, silver,
// bronze — and a member chooses one for the month. The captain may change a
// target for one person. What a person did is kept by day of the hijri month
// (a fast, a night of tahajjud, a day of the daily dhikr) or as an amount (Qur'an
// pages, pages of a book). Some of it the app already knows and fills in by
// itself: fasts from the fasting calendar, Qur'an pages from the reader,
// istighfar and salawat from the dhikr counter.
import { t } from '../i18n';
import { hijriOf } from './islamicCalendar';

export type Level = 'gold' | 'silver' | 'bronze';
export const LEVELS: Level[] = ['gold', 'silver', 'bronze'];
export const LEVEL_NAME: Record<Level, () => string> = { gold: () => t('Алтын'), silver: () => t('Күмүш'), bronze: () => t('Коло') };

export type ItemKey = 'fast' | 'tarawih' | 'tahajjud' | 'qaza' | 'nafl' | 'quran' | 'cevsen' | 'risale' | 'pirlanta' | 'istighfar' | 'salawat' | 'yunus';
/** day: once a day at most (a fast, a night); count: any number a day (nafl
 *  prayers); amount: a quantity (pages, a hatim); daily: a number to say every
 *  day — what counts is the days it was said in full. */
export type Mode = 'day' | 'count' | 'amount' | 'daily';
export interface ItemDef { key: ItemKey; mode: Mode; name: () => string; unit: (n: number) => string; step: number; auto?: 'fast' | 'quran' | 'istighfar' | 'salawat' | 'cevsen' }

/** Qur'an amounts are kept in pages; a juz (пара) is twenty. */
export const JUZ = 20;
/** Jawshan amounts are kept in sections; a khatm is a hundred. */
export const SECTIONS = 100;

export const ITEMS: Record<ItemKey, ItemDef> = {
    fast: { key: 'fast', mode: 'day', name: () => t('Орозо'), unit: n => t('{0} күн', n), step: 1, auto: 'fast' },
    tarawih: { key: 'tarawih', mode: 'day', name: () => t('Таравих'), unit: n => t('{0} түн', n), step: 1 },
    tahajjud: { key: 'tahajjud', mode: 'day', name: () => t('Тахажжуд'), unit: n => t('{0} жолу', n), step: 1 },
    qaza: { key: 'qaza', mode: 'day', name: () => t('Каза намаз'), unit: n => t('{0} күн', n), step: 1 },
    nafl: { key: 'nafl', mode: 'count', name: () => t('Нафил намаз'), unit: n => t('{0} жолу', n), step: 1 },
    quran: { key: 'quran', mode: 'amount', name: () => t('Куран'), unit: n => t('{0} пара', n), step: JUZ, auto: 'quran' },
    cevsen: { key: 'cevsen', mode: 'amount', name: () => t('Жевшен'), unit: n => t('{0} хатм', n), step: SECTIONS / 10, auto: 'cevsen' },
    risale: { key: 'risale', mode: 'amount', name: () => t('Рисале-и Нур'), unit: n => t('{0} бет', n), step: 10 },
    pirlanta: { key: 'pirlanta', mode: 'amount', name: () => t('Пырланта'), unit: n => t('{0} бет', n), step: 10 },
    istighfar: { key: 'istighfar', mode: 'daily', name: () => t('Истигфар'), unit: n => t('күнүнө {0}', n), step: 1, auto: 'istighfar' },
    salawat: { key: 'salawat', mode: 'daily', name: () => t('Салават'), unit: n => t('күнүнө {0}', n), step: 1, auto: 'salawat' },
    yunus: { key: 'yunus', mode: 'daily', name: () => t('Юнус дубасы'), unit: n => t('күнүнө {0}', n), step: 1 }
};

/** -1: the whole month (every night of it). */
export const WHOLE = -1;
type Row = [ItemKey, number, number, number];
/** The goals as the jamaat set them (gold, silver, bronze). */
export const PLANS: Record<7 | 8 | 9, Row[]> = {
    7: [
        ['fast', 7, 5, 3], ['tahajjud', 7, 5, 3], ['qaza', 4, 3, 2], ['nafl', 5, 4, 2], ['quran', 3, 2, 1], ['cevsen', 4, 2, 1],
        ['risale', 150, 100, 50], ['pirlanta', 250, 150, 100], ['istighfar', 100, 33, 33], ['salawat', 100, 33, 33], ['yunus', 33, 33, 33]
    ],
    8: [
        ['fast', 8, 6, 4], ['quran', 4, 3, 2], ['tahajjud', 8, 6, 4], ['qaza', 4, 3, 2], ['nafl', 8, 6, 4], ['cevsen', 4, 2, 1],
        ['risale', 150, 100, 50], ['pirlanta', 250, 150, 100], ['istighfar', 100, 33, 33], ['salawat', 100, 33, 33], ['yunus', 33, 33, 33]
    ],
    9: [
        ['tarawih', WHOLE, WHOLE, WHOLE], ['quran', 5, 4, 3], ['tahajjud', 20, 15, 10], ['qaza', 2, 1, 1], ['cevsen', 4, 2, 1],
        ['risale', 150, 100, 50], ['pirlanta', 250, 150, 100], ['istighfar', 100, 33, 33], ['salawat', 100, 33, 33], ['yunus', 33, 33, 33]
    ]
};
export const MONTH_NAME: Record<7 | 8 | 9, () => string> = { 7: () => t('Ражаб'), 8: () => t('Шаабан'), 9: () => t('Рамазан') };
export const isChallengeMonth = (m: number): m is 7 | 8 | 9 => m === 7 || m === 8 || m === 9;

/** What a person did: days of the hijri month by deed, and amounts; `auto`
 *  is what the app found by itself (kept apart so a hand-made change never
 *  fights with it). */
export interface Progress {
    /** The units' version (2: the Jawshan in sections). */
    u?: number;
    /** The day of the month the person joined, when it was after the first:
     *  the goals are for the days from it, and only those days count. */
    from?: number;
    d?: Partial<Record<ItemKey, number[]>>;
    /** The days of the month whose milestone was done in full (the streak and the path). */
    full?: number[];
    n?: Partial<Record<ItemKey, number>>;
    auto?: { d?: Partial<Record<ItemKey, number[]>>; n?: Partial<Record<ItemKey, number>> };
    /** What was written by hand on one day (already inside `n`): the day's
     *  own amounts, so every device shows today's share as done. */
    hand?: { day: number; n: Partial<Record<ItemKey, number>> };
}
/** The amounts written by hand on this day (none on another day). */
export const handOn = (p: Progress, day: number): Partial<Record<ItemKey, number>> => (p.hand?.day === day ? p.hand.n : {});
/** Today's hand-written amount of a deed set to `mine`: the month's total moves by the difference. */
export const setHand = (p: Progress, day: number, key: ItemKey, mine: number): Progress => {
    const before = handOn(p, day)[key] ?? 0;
    const v = Math.max(0, Math.min(100000, Math.round(mine)));
    if (v === before) return p;
    const n = Math.max(0, Math.min(100000, (p.n?.[key] ?? 0) + v - before));
    return { ...p, n: { ...p.n, [key]: n }, hand: { day, n: { ...handOn(p, day), [key]: v } } };
};
export interface Challenge {
    memberId: string; month: string; level: Level; targets: Partial<Record<ItemKey, number>>; progress: Progress; note: string | null; chosenAt: string; updatedAt: string;
    /** Who set the level last: the person, their captain or the admin. */
    levelBy?: 'member' | 'leader' | 'admin';
}

export const monthKey = (year: number, month: number) => `${year}-${String(month).padStart(2, '0')}`;
export const parseMonthKey = (k: string): { year: number; month: 7 | 8 | 9 } | null => {
    const m = /^(\d{4})-(0[789])$/.exec(k);
    return m ? { year: +m[1], month: +m[2] as 7 | 8 | 9 } : null;
};

/* ── the month on the calendar ─────────────────────────────────────────── */

export interface MonthSpan { year: number; month: 7 | 8 | 9; key: string; start: Date; end: Date; days: number }
const DAY = 86400000;
const at0 = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const cache = new Map<string, MonthSpan | null>();
/** The civil days of a hijri month (as the person's calendar reckons it, with their offset). */
export const monthSpan = (year: number, month: 7 | 8 | 9, offset = 0, near = new Date()): MonthSpan | null => {
    const k = `${year}-${month}-${offset}`;
    if (cache.has(k)) return cache.get(k)!;
    let start: Date | null = null;
    // A hijri month is never more than a year from "near" for our purposes.
    for (let i = -400; i <= 400 && !start; i++) {
        const d = at0(new Date(near.getTime() + i * DAY));
        const h = hijriOf(d, offset);
        if (h && h.year === year && h.month === month && h.day === 1) start = d;
    }
    if (!start) { cache.set(k, null); return null; }
    let days = 29;
    const h30 = hijriOf(new Date(start.getTime() + 29 * DAY + DAY / 2), offset);
    if (h30 && h30.month === month) days = 30;
    const span = { year, month, key: monthKey(year, month), start, end: at0(new Date(start.getTime() + (days - 1) * DAY + DAY / 2)), days };
    cache.set(k, span);
    return span;
};

/** The challenge to show now: the month we are in (Rajab, Sha'ban, Ramadan),
 *  or Rajab coming, from the start of the month before it. */
export const currentChallenge = (now = new Date(), offset = 0): { span: MonthSpan; state: 'now' | 'soon'; day: number; daysLeft: number } | null => {
    const h = hijriOf(now, offset);
    if (!h) return null;
    if (isChallengeMonth(h.month)) {
        const span = monthSpan(h.year, h.month, offset, now);
        if (!span) return null;
        return { span, state: 'now', day: h.day, daysLeft: Math.max(0, span.days - h.day) };
    }
    if (h.month === 6) {
        const span = monthSpan(h.year, 7, offset, now);
        if (!span) return null;
        return { span, state: 'soon', day: 0, daysLeft: Math.max(0, Math.round((span.start.getTime() - at0(now).getTime()) / DAY)) };
    }
    return null;
};

/* ── goals and progress ────────────────────────────────────────────────── */

export interface Line { def: ItemDef; target: number; base: number; changed: boolean; done: number; pct: number; today: boolean }

/** The first day that counts (1, or the day of joining late). */
export const fromOf = (p: Progress | undefined) => Math.min(30, Math.max(1, Math.round(p?.from ?? 1)));
/** The days the person's month has: all of it, or from the day they joined. */
export const ownDays = (p: Progress | undefined, days: number) => Math.max(1, days - fromOf(p) + 1);
/** A level's goal fitted to the days one has (a late start asks the same pace, not the whole). */
export const scaled = (base: number, have: number, days: number) => (have >= days || base <= 0 ? base : Math.max(1, Math.round((base * have) / days)));

/** The goal of one deed for this person, in its own unit (days, juz, pages…). */
export const targetOf = (month: 7 | 8 | 9, level: Level, key: ItemKey, days: number, targets: Partial<Record<ItemKey, number>> = {}) => {
    const row = PLANS[month].find(r => r[0] === key);
    if (!row) return 0;
    const base = row[1 + LEVELS.indexOf(level)] as number;
    const own = targets[key];
    if (typeof own === 'number' && own >= 0) return own;
    return base === WHOLE ? days : base;
};

const uniq = (a: number[] = [], b: number[] = []) => [...new Set([...a, ...b])].filter(x => x >= 1 && x <= 30);

/** An amount as kept: pages for the Qur'an, sections for the Jawshan, the deed's own unit otherwise. */
export const rawOf = (key: ItemKey, p: Progress): number => (p.n?.[key] ?? 0) + (p.auto?.n?.[key] ?? 0);
/** How much of a deed is done, in the unit of its goal (a juz, a khatm to a tenth). */
export const doneOf = (key: ItemKey, p: Progress): number => {
    const def = ITEMS[key];
    if (def.mode === 'day' || def.mode === 'daily') { const from = fromOf(p); return uniq(p.d?.[key], p.auto?.d?.[key]).filter(x => x >= from).length; }
    const n = rawOf(key, p);
    return key === 'quran' ? Math.round((n / JUZ) * 10) / 10 : key === 'cevsen' ? Math.round((n / SECTIONS) * 10) / 10 : n;
};
export const doneToday = (key: ItemKey, p: Progress, day: number) => uniq(p.d?.[key], p.auto?.d?.[key]).includes(day);

export const linesOf = (c: Pick<Challenge, 'level' | 'targets' | 'progress'>, span: Pick<MonthSpan, 'month' | 'days'>, day = 0): Line[] =>
    PLANS[span.month].map(([key, g, s, b]) => {
        const base = [g, s, b][LEVELS.indexOf(c.level)];
        const have = ownDays(c.progress, span.days);
        const own = typeof c.targets[key] === 'number';
        // Joined late: the level's goal for the days left (a captain's own number stays as given).
        // The level's goal for this person (fitted to a late start), and theirs if the captain set one.
        const fitted = base === WHOLE ? have : ITEMS[key].mode === 'daily' ? base : scaled(base, have, span.days);
        const target = own ? targetOf(span.month, c.level, key, span.days, c.targets) : fitted;
        const done = doneOf(key, c.progress);
        // The share from the exact amount (pages, sections), not the rounded juz or khatm.
        const exact = key === 'quran' ? rawOf(key, c.progress) / JUZ : key === 'cevsen' ? rawOf(key, c.progress) / SECTIONS : done;
        // A daily dhikr is for every day of one's month; its "target" is the number to say.
        const goal = ITEMS[key].mode === 'daily' ? have : target;
        return {
            def: ITEMS[key], target, base: fitted, changed: own && c.targets[key] !== fitted,
            done, pct: goal > 0 ? Math.min(100, (exact / goal) * 100) : 100, today: day > 0 && doneToday(key, c.progress, day)
        };
    });

/** The month as one number: the mean of every deed's share, each counted at most in full. */
export const overall = (lines: Line[]) => (lines.length ? Math.round(lines.reduce((s, l) => s + l.pct, 0) / lines.length) : 0);

/** Where one should be by now: the share of the month gone. */
export const expectedPct = (day: number, days: number) => (days ? Math.round((Math.max(0, Math.min(day, days)) / days) * 100) : 0);
/** The same for one person: their month runs from the day they joined. */
export const paceOf = (p: Progress | undefined, day: number, days: number) => expectedPct(day - fromOf(p) + 1, ownDays(p, days));

/* ── changes ───────────────────────────────────────────────────────────── */

export const toggleDay = (p: Progress, key: ItemKey, day: number): Progress => {
    const list = p.d?.[key] ?? [];
    const auto = p.auto?.d?.[key] ?? [];
    // A day the app found by itself is not taken back by hand (the source is the fasting calendar or the counter).
    if (auto.includes(day) && !list.includes(day)) return p;
    const next = list.includes(day) ? list.filter(x => x !== day) : [...list, day].sort((a, b) => a - b);
    return { ...p, d: { ...p.d, [key]: next } };
};
export const addAmount = (p: Progress, key: ItemKey, by: number): Progress => {
    const n = Math.max(0, Math.min(100000, (p.n?.[key] ?? 0) + by));
    return { ...p, n: { ...p.n, [key]: n } };
};

/** Normalize what comes from the database (or another device). */
export const normalizeProgress = (raw: unknown): Progress => {
    const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const days = (v: unknown) => {
        const out: Partial<Record<ItemKey, number[]>> = {};
        if (v && typeof v === 'object') for (const [k, a] of Object.entries(v)) if (k in ITEMS && Array.isArray(a)) out[k as ItemKey] = uniq(a.filter((x): x is number => Number.isInteger(x)));
        return out;
    };
    const nums = (v: unknown) => {
        const out: Partial<Record<ItemKey, number>> = {};
        if (v && typeof v === 'object') for (const [k, n] of Object.entries(v)) if (k in ITEMS && typeof n === 'number' && Number.isFinite(n)) out[k as ItemKey] = Math.max(0, Math.min(100000, Math.round(n)));
        return out;
    };
    const auto = (o.auto && typeof o.auto === 'object' ? o.auto : {}) as Record<string, unknown>;
    const full = Array.isArray(o.full) ? uniq(o.full.filter((x): x is number => Number.isInteger(x))).sort((a, b) => a - b) : [];
    const from = typeof o.from === 'number' && Number.isInteger(o.from) && o.from > 1 && o.from <= 30 ? o.from : undefined;
    const h = (o.hand && typeof o.hand === 'object' ? o.hand : null) as { day?: unknown; n?: unknown } | null;
    const hand = h && typeof h.day === 'number' && Number.isInteger(h.day) && h.day >= 1 && h.day <= 30 ? { day: h.day, n: nums(h.n) } : undefined;
    // Until December 2026 the Jawshan written by hand was in khatms (1, 2…); it is in sections now.
    const n = nums(o.n);
    if (o.u !== 2 && !hand && n.cevsen && n.cevsen < 10) n.cevsen *= SECTIONS;
    return { u: 2, ...(from ? { from } : {}), d: days(o.d), n, auto: { d: days(auto.d), n: nums(auto.n) }, ...(full.length ? { full } : {}), ...(hand ? { hand } : {}) };
};
export const normalizeTargets = (raw: unknown): Partial<Record<ItemKey, number>> => {
    const out: Partial<Record<ItemKey, number>> = {};
    if (raw && typeof raw === 'object') for (const [k, n] of Object.entries(raw)) if (k in ITEMS && typeof n === 'number' && Number.isFinite(n) && n >= 0) out[k as ItemKey] = Math.min(10000, Math.round(n));
    return out;
};

/** Two copies of the same progress (this device and the saved one): every day
 *  either kept, the larger amount. */
export const mergeProgress = (a: Progress, b: Progress): Progress => {
    const keys = Object.keys(ITEMS) as ItemKey[];
    const d: Partial<Record<ItemKey, number[]>> = {}, n: Partial<Record<ItemKey, number>> = {};
    for (const k of keys) {
        const days = uniq(a.d?.[k], b.d?.[k]);
        if (days.length) d[k] = days.sort((x, y) => x - y);
        const amt = Math.max(a.n?.[k] ?? 0, b.n?.[k] ?? 0);
        if (amt) n[k] = amt;
    }
    const full = uniq(a.full, b.full).sort((x, y) => x - y);
    const from = a.from ?? b.from;
    // The later day's hand-written amounts; on the same day, the larger of each.
    const ha = a.hand, hb = b.hand;
    const hand = !ha ? hb : !hb ? ha : ha.day !== hb.day ? (ha.day > hb.day ? ha : hb)
        : { day: ha.day, n: Object.fromEntries([...new Set([...Object.keys(ha.n), ...Object.keys(hb.n)])].map(k => [k, Math.max(ha.n[k as ItemKey] ?? 0, hb.n[k as ItemKey] ?? 0)])) as Partial<Record<ItemKey, number>> };
    return { u: 2, ...(from ? { from } : {}), d, n, auto: a.auto ?? b.auto, ...(full.length ? { full } : {}), ...(hand ? { hand } : {}) };
};

/** Mark (or unmark) a day of the month as done in full. */
export const setFullDay = (p: Progress, day: number, full: boolean): Progress => {
    const has = (p.full ?? []).includes(day);
    if (has === full) return p;
    return { ...p, full: full ? [...(p.full ?? []), day].sort((a, b) => a - b) : (p.full ?? []).filter(x => x !== day) };
};

/** Full days in a row, ending today (or yesterday, while today is still open). */
export const fullStreak = (p: Progress, today: number): number => {
    const set = new Set(p.full ?? []);
    let d = set.has(today) ? today : today - 1, n = 0;
    while (d >= 1 && set.has(d)) { n++; d--; }
    return n;
};

/** Set what was done by hand so the whole comes to `total` (the app's own
 *  part stays as it is; the hand-made part is never below zero). In the
 *  deed's own unit, except the Qur'an (pages) and the Jawshan (sections). */
export const setTotal = (p: Progress, key: ItemKey, total: number): Progress => {
    const auto = p.auto?.n?.[key] ?? 0;
    const n = Math.max(0, Math.min(100000, Math.round(total) - auto));
    return { ...p, n: { ...p.n, [key]: n } };
};

/** The days of the month that can still be marked: the ones gone and today. */
export const markable = (day: number, today: number) => day >= 1 && day <= today;

/** A month's result once it is over (or as it stands): the share, and the deeds done in full. */
export const resultOf = (c: Pick<Challenge, 'level' | 'targets' | 'progress'>, span: Pick<MonthSpan, 'month' | 'days'>) => {
    const lines = linesOf(c, span);
    return { pct: overall(lines), full: lines.filter(l => l.pct >= 100).length, of: lines.length };
};

/* ── today's milestone ─────────────────────────────────────────────────── */

/** One thing to do today for the month's goal. `need` and `got` are in the
 *  step's own unit (a day, a count, pages, sections, the day's dhikr). */
export interface TodayStep {
    key: ItemKey;
    /** mark: tap once (a fast, a night); add: add an amount (pages, prayers);
     *  read: done elsewhere in the app (Qur'an, Jawshan, the dhikr counter). */
    kind: 'mark' | 'add' | 'read';
    need: number;
    got: number;
    done: boolean;
    /** Without it today the month's goal can no longer be reached. */
    must: boolean;
}
/** What was done today, as the app knows it. */
export interface TodayKnown {
    /** dhikr said today (istighfar, salawat) */
    said: Partial<Record<ItemKey, number>>;
    /** Qur'an pages read today */
    pages: number;
    /** Jawshan sections read today */
    sections: number;
    /** amounts added by hand today (risale, pirlanta, nafl) */
    added: Partial<Record<ItemKey, number>>;
}

const READ_IN_APP: Partial<Record<ItemKey, true>> = { quran: true, cevsen: true, istighfar: true, salawat: true };

/** Today's share of every goal: what is left of it as the day began, spread
 *  over the days left (today included), at most three ordinary days' share.
 *  Doing today's share does not shrink
 *  it while the day lasts; a deed whose goal is reached drops out. Steps that
 *  must be done today come first, those done today last. */
export const todayPlan = (c: Pick<Challenge, 'level' | 'targets' | 'progress'>, span: Pick<MonthSpan, 'month' | 'days'>, day: number, k: TodayKnown): TodayStep[] => {
    if (day < 1 || day > span.days) return [];
    const left = span.days - day + 1;
    const from = fromOf(c.progress), have = ownDays(c.progress, span.days);
    if (day < from) return [];
    const out: TodayStep[] = [];
    for (const l of linesOf(c, span, day)) {
        const key = l.def.key;
        const kind: TodayStep['kind'] = READ_IN_APP[key] ? 'read' : l.def.mode === 'day' || (l.def.mode === 'daily') ? 'mark' : 'add';
        if (l.def.mode === 'day') {
            const before = l.done - (l.today ? 1 : 0);
            const rest = l.target - before;
            if (rest <= 0) continue;
            const should = Math.ceil((l.target * (day - from + 1)) / have);
            const must = rest >= left;
            // Not every day needs a fast or a night: only when behind the month's pace, or out of days.
            if (!must && !l.today && before >= should) continue;
            out.push({ key, kind: 'mark', need: 1, got: l.today ? 1 : 0, done: l.today, must });
            continue;
        }
        if (l.def.mode === 'daily') {
            // What was said, as it was: more than the day's number is more, never cut to it.
            const said = key === 'istighfar' || key === 'salawat' ? k.said[key] ?? 0 : 0;
            const done = l.today || said >= l.target;
            out.push({ key, kind: READ_IN_APP[key] ? 'read' : 'mark', need: l.target, got: Math.max(said, done ? l.target : 0), done, must: true });
            continue;
        }
        // Amounts: in pages for the Qur'an, sections for the Jawshan, the deed's unit otherwise.
        const got = key === 'quran' ? k.pages : key === 'cevsen' ? k.sections : k.added[key] ?? 0;
        const goal = key === 'quran' ? l.target * JUZ : key === 'cevsen' ? l.target * SECTIONS : l.target;
        const doneNow = rawOf(key, c.progress);
        const rest = goal - (doneNow - got);
        // The month's goal was reached before today: nothing is asked, but what
        // is done today still shows (and can be written, more is always more).
        if (rest <= 0) { if (got > 0) out.push({ key, kind, need: got, got, done: true, must: false }); continue; }
        // Behind near the end, the rest spread over the last days becomes a
        // number no one can read in a day: a day asks at most three days' share.
        const even = Math.ceil(goal / have);
        const need = Math.max(1, Math.min(Math.ceil(rest / left), even * 3));
        out.push({ key, kind, need, got, done: got >= need, must: false });
    }
    const rank = (s: TodayStep) => (s.done ? 2 : s.must ? 0 : 1);
    return out.sort((a, b) => rank(a) - rank(b));
};
