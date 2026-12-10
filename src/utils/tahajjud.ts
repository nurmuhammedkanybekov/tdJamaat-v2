// The Tahajjud challenge: forty nights of tahajjud within sixty days. A round
// begins on the first day of a hijri month (the next one, or today if today
// is the first); the person chooses to join it. The nights are one log, kept
// whether or not a round is on, and read by the month challenge too, so a
// night is marked once.
//
// A night is named by the date of the evening it began: tahajjud prayed at
// 03:00 on 7 December belongs to the night of 6 December. Marked before the
// day's Isha, "last night" is meant; after Isha, the night just begun.
import { dayKey } from './zikr';
import { hijriOf } from './islamicCalendar';

export const GOAL = 40;
export const SPAN = 60;

export interface TahajjudRound { start: string; joined: number }
export interface TahajjudStore {
    /** The nights prayed ("2026-12-06": the night that began that evening). */
    nights: string[];
    /** When each night was last marked (> 0) or taken back (< 0), so two
     *  devices agree: the later choice for a night wins. */
    marks?: Record<string, number>;
    /** The rounds joined, oldest first. */
    rounds: TahajjudRound[];
    /** When the rounds were last changed (two devices agree on the newer). */
    at?: number;
}

const KEY = /^\d{4}-\d{2}-\d{2}$/;
const DAY = 86400000;
const toDate = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (k: string, n: number) => { const d = toDate(k); d.setDate(d.getDate() + n); return dayKey(d); };
const between = (a: string, b: string) => Math.round((toDate(b).getTime() - toDate(a).getTime()) / DAY);

export const emptyTahajjud = (): TahajjudStore => ({ nights: [], rounds: [] });

export const cleanTahajjud = (v: unknown): TahajjudStore => {
    const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
    const nights = Array.isArray(o.nights) ? [...new Set(o.nights.filter((k): k is string => typeof k === 'string' && KEY.test(k)))].sort() : [];
    const rounds = Array.isArray(o.rounds)
        ? o.rounds.filter((r): r is TahajjudRound => !!r && typeof r === 'object' && typeof (r as TahajjudRound).start === 'string' && KEY.test((r as TahajjudRound).start))
            .map(r => ({ start: r.start, joined: typeof r.joined === 'number' ? r.joined : 0 }))
            .sort((a, b) => a.start.localeCompare(b.start))
        : [];
    const marks: Record<string, number> = {};
    if (o.marks && typeof o.marks === 'object') for (const [k, t] of Object.entries(o.marks as Record<string, unknown>)) if (KEY.test(k) && typeof t === 'number' && Number.isFinite(t)) marks[k] = t;
    return { nights, rounds, ...(Object.keys(marks).length ? { marks } : {}), ...(typeof o.at === 'number' ? { at: o.at } : {}) };
};

/** The night a mark made now belongs to. */
export const nightOf = (now: Date, isha: Date): string => {
    if (now.getTime() >= isha.getTime()) return dayKey(now);
    const y = new Date(now); y.setDate(y.getDate() - 1);
    return dayKey(y);
};

/** The round one can still join: this hijri month's, while forty nights are
 *  still possible in it (they begin on the 1st and the nights before joining
 *  can be marked); else the next month's. */
export const joinStart = (now: Date, offset = 0): string => {
    const h = hijriOf(now, offset);
    if (h && SPAN - (h.day - 1) >= GOAL) return dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (h.day - 1)));
    return nextRoundStart(now, offset);
};

/** The first day of the next hijri month (today, if today is the first). */
export const nextRoundStart = (now: Date, offset = 0): string => {
    for (let i = 0; i < 32; i++) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
        const h = hijriOf(d, offset);
        if (h && h.day === 1) return dayKey(d);
    }
    return dayKey(now);
};

export const toggleNight = (s: TahajjudStore, night: string, now = new Date()): TahajjudStore => {
    if (!KEY.test(night)) return s;
    const has = s.nights.includes(night);
    return { ...s, nights: has ? s.nights.filter(n => n !== night) : [...s.nights, night].sort(), marks: { ...s.marks, [night]: has ? -now.getTime() : now.getTime() } };
};

export const joinRound = (s: TahajjudStore, start: string, now = new Date()): TahajjudStore =>
    s.rounds.some(r => r.start === start) ? s : { ...s, rounds: [...s.rounds, { start, joined: now.getTime() }].sort((a, b) => a.start.localeCompare(b.start)), at: now.getTime() };

export const leaveRound = (s: TahajjudStore, start: string, now = new Date()): TahajjudStore =>
    ({ ...s, rounds: s.rounds.filter(r => r.start !== start), at: now.getTime() });

export type RoundStatus = 'soon' | 'on' | 'won' | 'over';
export interface RoundState {
    start: string;
    end: string;
    status: RoundStatus;
    /** nights prayed within the round */
    count: number;
    /** day of the round today (1–60; 0 before it starts) */
    day: number;
    /** days until it starts (soon) */
    until: number;
    /** nights still to come in the round, tonight included */
    nightsLeft: number;
    /** nights still needed for forty */
    need: number;
    /** sixty marks: prayed, or not (yet) */
    grid: Array<{ key: string; done: boolean; past: boolean; today: boolean }>;
    /** nights prayed in a row, up to the latest night */
    streak: number;
    /** still possible to reach forty */
    possible: boolean;
}

export const roundState = (s: TahajjudStore, start: string, tonight: string): RoundState => {
    const end = addDays(start, SPAN - 1);
    const set = new Set(s.nights);
    const grid = Array.from({ length: SPAN }, (_, i) => { const key = addDays(start, i); return { key, done: set.has(key), past: key < tonight, today: key === tonight }; });
    const count = grid.filter(g => g.done).length;
    const day = tonight < start ? 0 : Math.min(SPAN, between(start, tonight) + 1);
    const until = tonight < start ? between(tonight, start) : 0;
    const nightsLeft = tonight > end ? 0 : grid.filter(g => g.key >= tonight && !g.done).length;
    const need = Math.max(0, GOAL - count);
    let streak = 0;
    for (let i = grid.length - 1; i >= 0; i--) {
        const g = grid[i];
        if (g.key > tonight) continue;
        if (g.done) streak++;
        else if (g.key === tonight) continue; // tonight not prayed yet: the run is not broken
        else break;
    }
    const status: RoundStatus = count >= GOAL ? 'won' : tonight < start ? 'soon' : tonight > end ? 'over' : 'on';
    return { start, end, status, count, day, until, nightsLeft, need, grid, streak, possible: count + nightsLeft >= GOAL };
};

/** The round to show: the one running or about to, else the last one joined. */
export const currentRound = (s: TahajjudStore, tonight: string): RoundState | null => {
    const live = s.rounds.filter(r => addDays(r.start, SPAN - 1) >= tonight);
    const pick = live[0] ?? s.rounds[s.rounds.length - 1];
    return pick ? roundState(s, pick.start, tonight) : null;
};

/** Two devices' copies: for each night the later choice (marked or taken
 *  back) wins; a night with no recorded choice is kept if either has it; the
 *  rounds are the newer choice. */
export const mergeTahajjud = (a: unknown, b: unknown): TahajjudStore => {
    const x = cleanTahajjud(a), y = cleanTahajjud(b);
    const marks: Record<string, number> = { ...y.marks };
    for (const [k, t] of Object.entries(x.marks ?? {})) if (!(k in marks) || Math.abs(t) >= Math.abs(marks[k])) marks[k] = t;
    const all = new Set([...x.nights, ...y.nights]);
    for (const [k, t] of Object.entries(marks)) { if (t > 0) all.add(k); else all.delete(k); }
    const pick = (x.at ?? 0) >= (y.at ?? 0) ? x : y;
    return { nights: [...all].sort(), rounds: pick.rounds, ...(Object.keys(marks).length ? { marks } : {}), ...(pick.at !== undefined ? { at: pick.at } : {}) };
};

/** The nights within a span of dates (the month challenge reads them). */
export const nightsBetween = (s: TahajjudStore, from: Date, to: Date): string[] => {
    const a = dayKey(from), b = dayKey(to);
    return s.nights.filter(n => n >= a && n <= b);
};
