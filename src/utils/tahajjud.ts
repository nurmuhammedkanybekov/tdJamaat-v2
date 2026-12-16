// The Tahajjud challenge: seventy nights of tahajjud in the three holy months
// — from the first of Rajab to the last night of Ramadan (some ninety days).
// The person chooses to join the year's round. (Rounds joined before, which
// began on the first of another month, keep their rule: forty of sixty.) The nights are one log, kept
// whether or not a round is on, and read by the month challenge too, so a
// night is marked once.
//
// A night is named by the date of the evening it began: tahajjud prayed at
// 03:00 on 7 December belongs to the night of 6 December. Marked before the
// day's Isha, "last night" is meant; after Isha, the night just begun.
import { dayKey } from './zikr';
import { hijriOf } from './islamicCalendar';

/** The holy months' round: seventy nights within about ninety days. */
export const GOAL = 70;
export const SPAN = 90;
/** The older rounds: forty nights of sixty days. */
const OLD_GOAL = 40, OLD_SPAN = 60;
const RAJAB = 7, SHAWWAL = 10;

/** A round's rule, by its first day: from 1 Rajab, to the end of Ramadan. */
export const ruleOf = (start: string, offset = 0): { goal: number; span: number } => {
    const [y, m, d] = start.split('-').map(Number);
    const h = hijriOf(new Date(y, m - 1, d, 12), offset);
    if (!h || h.month !== RAJAB || h.day !== 1) return { goal: OLD_GOAL, span: OLD_SPAN };
    // The days up to the first of Shawwal (Eid): the three months, whole.
    for (let i = 80; i <= 92; i++) {
        const x = hijriOf(new Date(y, m - 1, d + i, 12), offset);
        if (x && x.month === SHAWWAL && x.day === 1) return { goal: GOAL, span: i };
    }
    return { goal: GOAL, span: SPAN };
};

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

/** The round one can still join: this year's (from 1 Rajab), while seventy
 *  nights are still possible in it (the nights before joining can be marked
 *  too); else next year's. */
export const joinStart = (now: Date, offset = 0): string => {
    const h = hijriOf(now, offset);
    // In Rajab, Sha'ban or Ramadan: the round of these months.
    if (h && h.month >= RAJAB && h.month <= 9) {
        for (let i = 0; i < 95; i++) {
            const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
            const x = hijriOf(d, offset);
            if (x && x.month === RAJAB && x.day === 1) {
                const start = dayKey(d);
                const r = ruleOf(start, offset);
                if (r.span - i >= r.goal) return start;
                break;
            }
        }
    }
    return nextRoundStart(now, offset);
};

/** The next first of Rajab (today, if today is the first). */
export const nextRoundStart = (now: Date, offset = 0): string => {
    for (let i = 0; i < 400; i++) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
        const h = hijriOf(d, offset);
        if (h && h.month === RAJAB && h.day === 1) return dayKey(d);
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
    /** the round's own rule: nights wanted, days it lasts */
    goal: number;
    span: number;
    /** day of the round today (1–span; 0 before it starts) */
    day: number;
    /** days until it starts (soon) */
    until: number;
    /** nights still to come in the round, tonight included */
    nightsLeft: number;
    /** nights still needed for the goal */
    need: number;
    /** one mark a night: prayed, or not (yet) */
    grid: Array<{ key: string; done: boolean; past: boolean; today: boolean }>;
    /** nights prayed in a row, up to the latest night */
    streak: number;
    /** still possible to reach the goal */
    possible: boolean;
}

export const roundState = (s: TahajjudStore, start: string, tonight: string, offset = 0): RoundState => {
    const { goal: GOAL, span: SPAN } = ruleOf(start, offset);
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
    return { start, end, goal: GOAL, span: SPAN, status, count, day, until, nightsLeft, need, grid, streak, possible: count + nightsLeft >= GOAL };
};

/** The round to show: the one running or about to, else the last one joined. */
export const currentRound = (s: TahajjudStore, tonight: string, offset = 0): RoundState | null => {
    const live = s.rounds.filter(r => addDays(r.start, ruleOf(r.start, offset).span - 1) >= tonight);
    const pick = live[0] ?? s.rounds[s.rounds.length - 1];
    return pick ? roundState(s, pick.start, tonight, offset) : null;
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

/** The last day of a round (its rule's span). */
export const roundEnd = (start: string, offset = 0) => addDays(start, ruleOf(start, offset).span - 1);
