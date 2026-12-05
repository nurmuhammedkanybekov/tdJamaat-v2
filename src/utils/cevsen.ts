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
    /** Sections bookmarked to come back to. */
    marks: number[];
    /** The sections of this round read on one day (the last day anything was
     *  read): today's portion is counted from where the day began. */
    day?: { k: string; parts: number[] };
}

export const CLOSING = CEVSEN_PARTS + 1;
/** How many days a round is read in, as the reader chose: the day's portion follows. */
export const PACES = [1, 3, 5, 10, 20] as const;
export const perDay = (days: number) => Math.ceil(CEVSEN_PARTS / Math.max(1, days));

export const emptyCevsen = (): CevsenStore => ({ parts: [], log: {}, khatms: [], marks: [] });

const clean = (v: unknown): CevsenStore => {
    const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
    const parts = Array.isArray(o.parts) ? [...new Set(o.parts.filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= CEVSEN_PARTS))].sort((a, b) => a - b) : [];
    const log: Record<string, number> = {};
    if (o.log && typeof o.log === 'object') for (const [k, n] of Object.entries(o.log as Record<string, unknown>)) if (/^\d{4}-\d{2}-\d{2}$/.test(k) && typeof n === 'number' && n > 0) log[k] = Math.round(n);
    const khatms = Array.isArray(o.khatms) ? o.khatms.filter((k): k is string => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k)) : [];
    const marks = Array.isArray(o.marks) ? [...new Set(o.marks.filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= CLOSING))].sort((a, b) => a - b) : [];
    const d = (o.day && typeof o.day === 'object' ? o.day : null) as { k?: unknown; parts?: unknown } | null;
    const day = d && typeof d.k === 'string' && Array.isArray(d.parts) ? { k: d.k, parts: d.parts.filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= CEVSEN_PARTS) } : undefined;
    return day ? { parts, log, khatms, marks, day } : { parts, log, khatms, marks };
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
    const todays = c.day?.k === k ? c.day.parts : [];
    if (c.parts.includes(part)) {
        const today = c.log[k] ?? 0;
        const log = { ...c.log };
        if (today > 1) log[k] = today - 1; else delete log[k];
        return { ...c, parts: c.parts.filter(p => p !== part), log, day: { k, parts: todays.filter(p => p !== part) } };
    }
    const parts = [...c.parts, part].sort((a, b) => a - b);
    const log = { ...c.log, [k]: (c.log[k] ?? 0) + 1 };
    // The round closes: a new one begins, and today's portion with it.
    if (parts.length >= CEVSEN_PARTS) return { ...c, parts: [], log, khatms: [...c.khatms, k], day: { k, parts: [] } };
    return { ...c, parts, log, day: { k, parts: [...todays, part] } };
};

/** Mark every section from `from` to `to` still unread (in order). */
export const readRange = (c: CevsenStore, from: number, to: number, now = new Date()): CevsenStore => {
    let acc = c;
    for (let n = Math.max(1, from); n <= Math.min(CEVSEN_PARTS, to); n++) if (!acc.parts.includes(n)) acc = toggleCevsen(acc, n, now);
    return acc;
};

/** Today's portion: as many sections as the pace gives, from the first one
 *  that was still unread when the day began, so reading today fills the
 *  portion instead of moving it on. `read` is how many of it are read. */
export const portionOf = (c: CevsenStore, days: number, now = new Date()): { from: number; to: number; read: number } => {
    const todays = c.day?.k === dayKey(now) ? c.day.parts : [];
    const before = c.parts.filter(p => !todays.includes(p));
    let from = 1;
    while (from < CEVSEN_PARTS && before.includes(from)) from++;
    const to = Math.min(CEVSEN_PARTS, from + perDay(days) - 1);
    let read = 0;
    for (let n = from; n <= to; n++) if (c.parts.includes(n)) read++;
    return { from, to, read };
};

/** A name or word as it is searched: Turkish letters without their marks,
 *  no apostrophes or hyphens, lower case ("Yâ Rahîm" → "ya rahim"). */
export const searchKey = (s: string) => s.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').replace(/[’'‘ʿʾ`´-]/g, '').replace(/\s+/g, ' ').trim();

export const toggleMark = (c: CevsenStore, n: number): CevsenStore =>
    Number.isInteger(n) && n >= 1 && n <= CLOSING ? { ...c, marks: c.marks.includes(n) ? c.marks.filter(x => x !== n) : [...c.marks, n].sort((a, b) => a - b) } : c;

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
    // Bookmarks are this device's (the first argument) when it has any, as with favourites.
    const day = x.day && (!y.day || x.day.k >= y.day.k) ? x.day : y.day;
    return { parts, log, khatms, marks: x.marks.length || !y.marks.length ? x.marks : y.marks, ...(day ? { day } : {}) };
};

/** `#/zikr/cevsen/<sub>`: nothing → the contents; `14-23` → those sections;
 *  `24` → from section 24, a day's portion; `101` → the closing prayer. */
export const parseCevsenSub = (sub: string | null, days: number): { from: number; to: number } | null => {
    if (!sub) return null;
    const m = sub.match(/^(\d+)-(\d+)$/);
    if (m) {
        const from = Math.min(CLOSING, Math.max(1, +m[1])), to = Math.min(CLOSING, Math.max(from, +m[2]));
        return { from, to };
    }
    const n = Number(sub);
    if (!Number.isInteger(n) || n < 1 || n > CLOSING) return null;
    return n === CLOSING ? { from: CLOSING, to: CLOSING } : { from: n, to: Math.min(CEVSEN_PARTS, n + perDay(days) - 1) };
};
