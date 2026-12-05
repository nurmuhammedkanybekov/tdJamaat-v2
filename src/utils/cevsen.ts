// Жевшен (al-Jawshan al-Kabir): its hundred sections read in turn; a full
// round of the hundred is one khatm. Only the reading is kept here, never
// the text: the person reads from their own book.
import type { ZikrStore } from './zikr';
import { dayKey } from './zikr';

export const CEVSEN_PARTS = 100;

export interface CevsenStore {
    /** Sections read in the round now open (1–100). */
    parts: number[];
    /** Sections marked read on each day ("2026-12-05" → 7). */
    log: Record<string, number>;
    /** The day each finished khatm was completed. */
    khatms: string[];
}

export const emptyCevsen = (): CevsenStore => ({ parts: [], log: {}, khatms: [] });

const clean = (v: unknown): CevsenStore => {
    const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
    const parts = Array.isArray(o.parts) ? [...new Set(o.parts.filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= CEVSEN_PARTS))].sort((a, b) => a - b) : [];
    const log: Record<string, number> = {};
    if (o.log && typeof o.log === 'object') for (const [k, n] of Object.entries(o.log as Record<string, unknown>)) if (/^\d{4}-\d{2}-\d{2}$/.test(k) && typeof n === 'number' && n > 0) log[k] = Math.round(n);
    const khatms = Array.isArray(o.khatms) ? o.khatms.filter((k): k is string => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k)) : [];
    return { parts, log, khatms };
};

export const cevsenOf = (s: Pick<ZikrStore, 'cevsen'>): CevsenStore => clean(s.cevsen);

/** The first section not yet read in this round. */
export const nextPart = (c: CevsenStore): number => {
    for (let i = 1; i <= CEVSEN_PARTS; i++) if (!c.parts.includes(i)) return i;
    return CEVSEN_PARTS;
};

/** Mark a section read or unread. The hundredth read closes the khatm and
 *  opens a new round. A section taken back today is taken off today's count. */
export const toggleCevsen = (c: CevsenStore, part: number, now = new Date()): CevsenStore => {
    if (!Number.isInteger(part) || part < 1 || part > CEVSEN_PARTS) return c;
    const k = dayKey(now);
    if (c.parts.includes(part)) {
        const today = c.log[k] ?? 0;
        const log = { ...c.log };
        if (today > 1) log[k] = today - 1; else delete log[k];
        return { ...c, parts: c.parts.filter(p => p !== part), log };
    }
    const parts = [...c.parts, part].sort((a, b) => a - b);
    const log = { ...c.log, [k]: (c.log[k] ?? 0) + 1 };
    if (parts.length >= CEVSEN_PARTS) return { parts: [], log, khatms: [...c.khatms, k] };
    return { ...c, parts, log };
};

export const readToday = (c: CevsenStore, now = new Date()) => c.log[dayKey(now)] ?? 0;

/** Sections read from `from` to `to` (inclusive), as khatms to one decimal. */
export const khatmsBetween = (c: CevsenStore, from: Date, to: Date): number => {
    const a = dayKey(from), b = dayKey(to);
    let n = 0;
    for (const [k, v] of Object.entries(c.log)) if (k >= a && k <= b) n += v;
    return Math.round((n / CEVSEN_PARTS) * 10) / 10;
};

/** Two devices' rounds: the one further on is kept, each day's count is the
 *  larger, and every khatm either device finished stays. */
export const mergeCevsen = (a: unknown, b: unknown): CevsenStore => {
    const x = clean(a), y = clean(b);
    const log: Record<string, number> = { ...y.log };
    for (const [k, n] of Object.entries(x.log)) log[k] = Math.max(log[k] ?? 0, n);
    const khatms = x.khatms.length >= y.khatms.length ? x.khatms : y.khatms;
    const parts = x.khatms.length !== y.khatms.length ? (x.khatms.length > y.khatms.length ? x.parts : y.parts) : (x.parts.length >= y.parts.length ? x.parts : y.parts);
    return { parts, log, khatms };
};
