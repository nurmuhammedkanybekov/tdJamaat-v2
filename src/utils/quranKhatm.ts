import { dayKey } from './zikr';

export const MUSHAF_PAGES = 604;

export interface KhatmState {
    khatms: string[];
    round: Set<number>;
    since: string | null;
    beforeToday: number;
}

const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;

export const localDay = (k: string): Date => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const daysFrom = (a: string, b: string) => Math.round((localDay(b).getTime() - localDay(a).getTime()) / 86400000);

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

const roundBefore = (pages: Record<string, number[]>, k: string): { size: number; khatms: number } => {
    const prev: Record<string, number[]> = {};
    for (const [d, l] of Object.entries(pages)) if (d < k) prev[d] = l;
    const [y, m, dd] = k.split('-').map(Number);
    const s = khatmOf(prev, new Date(y, m - 1, dd - 1, 12));
    return { size: s.round.size, khatms: s.khatms.length };
};

export interface KhatmPlanShape { days: number; from: string }

export interface PlanState {
    done: string | null;
    read: number;
    readBefore: number;
    base: number;
    daysLeft: number;
    perDay: number;
    todayLeft: number;
    should: number;
    gap: number;
    endsAt: Date | null;
}

export const planState = (plan: KhatmPlanShape, pages: Record<string, number[]>, now = new Date()): PlanState => {
    const today = dayKey(now);
    const st = khatmOf(pages, now);
    const before = roundBefore(pages, plan.from);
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
