// The Quran khatm, worked out from the pages marked read (src/app/practice):
// a khatm is the 604 pages of the mushaf, each read at least once since the
// last khatm was finished — in any order, on any days, from the app or from a
// paper mushaf. The day the last of them is marked, the khatm is counted and
// the next one begins. The page one happens to have open is not progress:
// opening page 590 to look something up reads nothing.
//
// The khatm plan (how many pages a day to finish by a chosen day) reads the
// same: where the khatm stood the day the plan began, where it stands now.
import { dayKey } from './zikr';

export const MUSHAF_PAGES = 604;

export interface KhatmState {
    /** The day each finished khatm was completed, oldest first. */
    khatms: string[];
    /** The pages of the khatm now being read. */
    round: Set<number>;
    /** The first day of the khatm now being read (null before any page). */
    since: string | null;
    /** How many of the round's pages were read before today (today's share
     *  is counted from where the day began). */
    beforeToday: number;
}

const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;

/** "2026-12-06" as that day in the person's own time (not UTC). */
export const localDay = (k: string): Date => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
/** Whole days from `a` to `b` (both "yyyy-mm-dd"). */
export const daysFrom = (a: string, b: string) => Math.round((localDay(b).getTime() - localDay(a).getTime()) / 86400000);

/** Walks the days in order: each khatm closes on the day its last page is
 *  marked. Days after `now` (a clock moved back) are not counted. */
export const khatmOf = (pages: Record<string, number[]>, now = new Date()): KhatmState => {
    const today = dayKey(now);
    const days = Object.keys(pages).filter(k => DAY_KEY.test(k) && k <= today).sort();
    const khatms: string[] = [];
    let round = new Set<number>();
    let since: string | null = null;
    let beforeToday = 0;
    for (const k of days) {
        if (k === today) beforeToday = round.size;
        for (const p of [...(pages[k] ?? [])].sort((a, b) => a - b)) {
            if (!Number.isInteger(p) || p < 1 || p > MUSHAF_PAGES) continue;
            if (!round.has(p)) { round.add(p); if (!since) since = k; }
            if (round.size >= MUSHAF_PAGES) {
                khatms.push(k);
                round = new Set();
                since = null;
                if (k === today) beforeToday = 0;
            }
        }
    }
    if (!days.includes(today)) beforeToday = round.size;
    return { khatms, round, since, beforeToday };
};

/** How far the round had come before the day `k` began. */
const roundBefore = (pages: Record<string, number[]>, k: string): { size: number; khatms: number } => {
    const prev: Record<string, number[]> = {};
    for (const [d, l] of Object.entries(pages)) if (d < k) prev[d] = l;
    const [y, m, dd] = k.split('-').map(Number);
    const s = khatmOf(prev, new Date(y, m - 1, dd - 1, 12));
    return { size: s.round.size, khatms: s.khatms.length };
};

export interface KhatmPlanShape { days: number; from: string }

export interface PlanState {
    /** The plan's khatm was finished (on this day). */
    done: string | null;
    /** Pages of the round read so far, and before today began. */
    read: number;
    readBefore: number;
    /** Where the round stood the day the plan began. */
    base: number;
    daysLeft: number;
    /** Pages a day from here, counted from where today began. */
    perDay: number;
    /** Pages still to read today for today's share (0: done). */
    todayLeft: number;
    /** Where the plan says one should be as today begins. */
    should: number;
    /** Pages ahead (> 0) or behind (< 0) of the plan. */
    gap: number;
    /** When the khatm ends at the pace kept since the plan began. */
    endsAt: Date | null;
}

export const planState = (plan: KhatmPlanShape, pages: Record<string, number[]>, now = new Date()): PlanState => {
    const today = dayKey(now);
    const st = khatmOf(pages, now);
    const before = roundBefore(pages, plan.from);
    // A khatm finished on or after the day the plan began: the plan is kept.
    const done = st.khatms.length > before.khatms ? st.khatms[before.khatms] : null;
    const base = before.size;
    const read = st.round.size, readBefore = st.beforeToday;
    const passed = Math.max(0, daysFrom(plan.from, today));
    const daysLeft = Math.max(1, plan.days - passed);
    const perDay = Math.ceil(Math.max(0, MUSHAF_PAGES - readBefore) / daysLeft);
    const todayLeft = Math.max(0, perDay - (read - readBefore));
    const should = Math.min(MUSHAF_PAGES, base + Math.round(((MUSHAF_PAGES - base) / plan.days) * Math.min(plan.days, passed)));
    const pace = passed > 0 ? (readBefore - base) / passed : 0;
    const left = MUSHAF_PAGES - read;
    const endsAt = pace > 0 && left > 0 ? new Date(now.getFullYear(), now.getMonth(), now.getDate() + Math.ceil(left / pace)) : null;
    return { done, read, readBefore, base, daysLeft, perDay, todayLeft, should, gap: readBefore - should, endsAt };
};
