import type { ZikrStore } from './zikr';
import { dayKey } from './zikr';

export const CEVSEN_PARTS = 100;

export interface CevsenStore {
    parts: number[];
    log: Record<string, number>;
    khatms: string[];
    marks: number[];
    day?: { k: string; parts: number[]; closed?: { n: number; was: number[] } };
    plan?: CevsenPlan | null;
    planAt?: number;
    reads?: Record<string, number[]>;
    readsAt?: Record<string, number>;
    mine?: number[];
    mineAt?: number;
    share?: Share;
    /** When a section (its number), a whole khatm (k and its count) or a reading of some day (d and the day) was taken back, and when it was read again. */
    off?: Record<string, number>;
    on?: Record<string, number>;
}

export interface Share { from: string; days: number | null }

export interface CevsenPlan { days: number; from: string; start: number; khatms: number }

export const CLOSING = CEVSEN_PARTS + 1;
const READ_CAP = 20;
const capReads = (l: number[]) => {
    const seen = new Map<number, number>();
    const out: number[] = [];
    for (const n of l) { const c = seen.get(n) ?? 0; if (c < READ_CAP) { seen.set(n, c + 1); out.push(n); } }
    return out.sort((a, b) => a - b);
};
const unionReads = (a: number[], b: number[]) => {
    const count = (l: number[]) => { const m = new Map<number, number>(); for (const n of l) m.set(n, (m.get(n) ?? 0) + 1); return m; };
    const ma = count(a), mb = count(b), out: number[] = [];
    for (const n of new Set([...a, ...b])) for (let i = Math.max(ma.get(n) ?? 0, mb.get(n) ?? 0); i > 0; i--) out.push(n);
    return out.sort((p, q) => p - q);
};
export const PACES = [1, 3, 5, 10, 20] as const;
export const perDay = (days: number) => Math.ceil(CEVSEN_PARTS / Math.max(1, days));

const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;

const taken = (c: Pick<CevsenStore, 'off' | 'on'>, key: string, now: Date) => ({ off: { ...c.off, [key]: now.getTime() } });
const given = (c: Pick<CevsenStore, 'off' | 'on'>, key: string, now: Date) => (c.off?.[key] ? { on: { ...c.on, [key]: now.getTime() } } : {});
const goneIn = (c: Pick<CevsenStore, 'off' | 'on'>) => (key: string) => !!c.off?.[key] && (c.on?.[key] ?? 0) <= c.off[key];
const DAYS_KEPT = 60;
const khatmKeys = (m: Record<string, number> | undefined) => Object.fromEntries(Object.entries(m ?? {}).filter(([k]) => k[0] === 'k' || k[0] === 'd'));
const dayTaken = (c: Pick<CevsenStore, 'off'>, k: string, now: Date) => {
    const off = { ...c.off, [`d${k}`]: now.getTime() };
    for (const old of Object.keys(off).filter(x => x[0] === 'd').sort().slice(0, -DAYS_KEPT)) delete off[old];
    return { off };
};
/** A closed khatm starts a clean round, so only the notes about khatms go on. */
const fresh = (c: CevsenStore, now: Date) => { const n = { off: khatmKeys(c.off), on: khatmKeys(c.on) }; return { ...n, ...given(n, `k${c.khatms.length + 1}`, now) }; };

export const emptyCevsen = (): CevsenStore => ({ parts: [], log: {}, khatms: [], marks: [] });

const clean = (v: unknown): CevsenStore => {
    const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
    const parts = Array.isArray(o.parts) ? [...new Set(o.parts.filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= CEVSEN_PARTS))].sort((a, b) => a - b) : [];
    const log: Record<string, number> = {};
    if (o.log && typeof o.log === 'object') for (const [k, n] of Object.entries(o.log as Record<string, unknown>)) if (/^\d{4}-\d{2}-\d{2}$/.test(k) && typeof n === 'number' && n > 0) log[k] = Math.round(n);
    const khatms = Array.isArray(o.khatms) ? o.khatms.filter((k): k is string => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k)) : [];
    const marks = Array.isArray(o.marks) ? [...new Set(o.marks.filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= CLOSING))].sort((a, b) => a - b) : [];
    const d = (o.day && typeof o.day === 'object' ? o.day : null) as { k?: unknown; parts?: unknown; closed?: { n?: unknown; was?: unknown } } | null;
    const isPart = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= CEVSEN_PARTS;
    const cl = d?.closed && isPart(d.closed.n) && Array.isArray(d.closed.was) ? { n: d.closed.n, was: d.closed.was.filter(isPart) } : null;
    const day = d && typeof d.k === 'string' && Array.isArray(d.parts) ? { k: d.k, parts: d.parts.filter(isPart), ...(cl ? { closed: cl } : {}) } : undefined;
    const pl = (o.plan && typeof o.plan === 'object' ? o.plan : null) as Record<string, unknown> | null;
    const plan: CevsenPlan | null = pl && Number.isInteger(pl.days) && (pl.days as number) >= 1 && (pl.days as number) <= 365 && typeof pl.from === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(pl.from)
        ? { days: pl.days as number, from: pl.from, start: Number.isInteger(pl.start) ? Math.max(0, Math.min(CEVSEN_PARTS, pl.start as number)) : 0, khatms: Number.isInteger(pl.khatms) ? Math.max(0, pl.khatms as number) : khatms.length }
        : null;
    const planAt = typeof o.planAt === 'number' && Number.isFinite(o.planAt) ? o.planAt : undefined;
    const sec = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= CLOSING;
    const reads: Record<string, number[]> = {};
    if (o.reads && typeof o.reads === 'object') for (const [k, v] of Object.entries(o.reads as Record<string, unknown>)) if (DAY_KEY.test(k) && Array.isArray(v)) { const l = capReads(v.filter(sec)); if (l.length) reads[k] = l; }
    const readsAt: Record<string, number> = {};
    if (o.readsAt && typeof o.readsAt === 'object') for (const [k, v] of Object.entries(o.readsAt as Record<string, unknown>)) if (DAY_KEY.test(k) && typeof v === 'number' && Number.isFinite(v)) readsAt[k] = v;
    const mine = Array.isArray(o.mine) ? [...new Set(o.mine.filter(sec))].sort((a, b) => a - b) : undefined;
    const mineAt = typeof o.mineAt === 'number' && Number.isFinite(o.mineAt) ? o.mineAt : undefined;
    const sh = (o.share && typeof o.share === 'object' ? o.share : null) as { from?: unknown; days?: unknown } | null;
    const share: Share | undefined = sh && typeof sh.from === 'string' && DAY_KEY.test(sh.from)
        ? { from: sh.from, days: Number.isInteger(sh.days) && (sh.days as number) >= 1 && (sh.days as number) <= 1000 ? sh.days as number : null }
        : undefined;
    const stamps = (v: unknown) => Object.fromEntries(Object.entries(v && typeof v === 'object' ? v as Record<string, unknown> : {}).filter((e): e is [string, number] => /^(k?\d{1,4}|d\d{4}-\d{2}-\d{2})$/.test(e[0]) && typeof e[1] === 'number' && Number.isFinite(e[1])));
    const off = stamps(o.off), on = stamps(o.on);
    return {
        ...(Object.keys(off).length ? { off } : {}), ...(Object.keys(on).length ? { on } : {}),
        parts, log, khatms, marks, ...(day ? { day } : {}), ...(plan ? { plan } : o.plan === null ? { plan: null } : {}), ...(planAt !== undefined ? { planAt } : {}),
        ...(Object.keys(reads).length ? { reads } : {}), ...(Object.keys(readsAt).length ? { readsAt } : {}),
        ...(mine ? { mine } : {}), ...(mineAt !== undefined ? { mineAt } : {}), ...(share ? { share } : {})
    };
};

export const cevsenOf = (s: Pick<ZikrStore, 'cevsen'>): CevsenStore => clean(s.cevsen);

export const nextPart = (c: CevsenStore): number => {
    for (let i = 1; i <= CEVSEN_PARTS; i++) if (!c.parts.includes(i)) return i;
    return CEVSEN_PARTS;
};

const withList = (c: CevsenStore, k: string, list: number[], now: Date): Pick<CevsenStore, 'reads' | 'readsAt'> => {
    const reads = { ...c.reads };
    if (list.length) reads[k] = [...list].sort((a, b) => a - b); else delete reads[k];
    return { reads, readsAt: { ...c.readsAt, [k]: now.getTime() } };
};

const withRead = (c: CevsenStore, k: string, n: number, on: boolean, now: Date): Pick<CevsenStore, 'reads' | 'readsAt'> => {
    const was = c.reads?.[k] ?? [];
    return withList(c, k, on ? (was.includes(n) ? was : [...was, n]) : was.filter(x => x !== n), now);
};

const bumpLog = (log: Record<string, number>, k: string, by: number) => {
    const out = { ...log };
    const v = (out[k] ?? 0) + by;
    if (v > 0) out[k] = v; else delete out[k];
    return out;
};

export const readOn = (c: CevsenStore, n: number, k: string) => (c.reads?.[k] ?? []).includes(n);
export const readCount = (c: CevsenStore, n: number, k: string) => (c.reads?.[k] ?? []).filter(x => x === n).length;

export const timesRead = (c: CevsenStore, n: number) => {
    let t = 0;
    for (const l of Object.values(c.reads ?? {})) for (const x of l) if (x === n) t++;
    return t;
};

export const toggleRead = (c: CevsenStore, n: number, k: string, now = new Date()): CevsenStore => {
    if (!Number.isInteger(n) || n < 1 || n > CLOSING || !DAY_KEY.test(k)) return c;
    const had = readCount(c, n, k);
    return { ...c, ...(had ? dayTaken(c, k, now) : {}), ...withRead(c, k, n, !had, now), log: bumpLog(c.log, k, had ? -had : 1) };
};

export const markRead = (c: CevsenStore, n: number, now = new Date(), round = true): CevsenStore => {
    if (!Number.isInteger(n) || n < 1 || n > CLOSING) return c;
    const k = dayKey(now);
    if (readCount(c, n, k) >= READ_CAP) return c;
    const next: CevsenStore = { ...c, ...withList(c, k, [...(c.reads?.[k] ?? []), n], now), log: bumpLog(c.log, k, 1) };
    if (!round || n > CEVSEN_PARTS || c.parts.includes(n)) return next;
    const todays = c.day?.k === k ? c.day.parts : [];
    const parts = [...c.parts, n].sort((a, b) => a - b);
    if (parts.length >= CEVSEN_PARTS) return { ...next, ...fresh(c, now), parts: [], khatms: [...c.khatms, k], day: { k, parts: [], closed: { n, was: todays } } };
    return { ...next, ...given(c, `${n}`, now), parts, day: { k, parts: [...todays, n] } };
};

export const unmarkRead = (c: CevsenStore, n: number, now = new Date()): CevsenStore => {
    const k = dayKey(now);
    const was = c.reads?.[k] ?? [];
    const at = was.lastIndexOf(n);
    if (at < 0) return c;
    c = { ...c, ...dayTaken(c, k, now) };
    const next: CevsenStore = { ...c, ...withList(c, k, [...was.slice(0, at), ...was.slice(at + 1)], now), log: bumpLog(c.log, k, -1) };
    // taking back the section that closed a khatm opens the khatm again
    if (c.day?.k === k && c.day.closed?.n === n && !c.parts.length && c.khatms[c.khatms.length - 1] === k && readCount(next, n, k) === 0) {
        return { ...next, off: { ...khatmKeys(c.off), [`k${c.khatms.length}`]: now.getTime(), [`${n}`]: now.getTime() }, on: khatmKeys(c.on), parts: Array.from({ length: CEVSEN_PARTS }, (_, i) => i + 1).filter(p => p !== n), khatms: c.khatms.slice(0, -1), day: { k, parts: c.day.closed.was } };
    }
    if (readCount(next, n, k) > 0 || c.day?.k !== k || !c.day.parts.includes(n) || !c.parts.includes(n)) return next;
    return { ...next, ...taken(c, `${n}`, now), parts: c.parts.filter(p => p !== n), day: { k, parts: c.day.parts.filter(p => p !== n) } };
};

export const parseSections = (s: string): number[] => {
    const out = new Set<number>();
    for (const bit of s.split(/[,;\s]+/).filter(Boolean)) {
        const m = bit.match(/^(\d{1,3})(?:[-–—](\d{1,3}))?$/);
        if (!m) continue;
        const a = +m[1], b = m[2] ? +m[2] : a;
        for (let n = Math.min(a, b); n <= Math.max(a, b) && n <= CLOSING; n++) if (n >= 1) out.add(n);
    }
    return [...out].sort((a, b) => a - b);
};

export const sectionsLabel = (l: number[]): string => {
    const out: string[] = [];
    for (let i = 0; i < l.length; i++) {
        let j = i;
        while (j + 1 < l.length && l[j + 1] === l[j] + 1) j++;
        out.push(j > i ? `${l[i]}–${l[j]}` : `${l[i]}`);
        i = j;
    }
    return out.join(', ');
};

export const setMine = (c: CevsenStore, list: number[], now = new Date(), share?: Share | null): CevsenStore => {
    const { share: _old, ...rest } = c;
    void _old;
    const next: CevsenStore = { ...rest, mine: list, mineAt: now.getTime() };
    if (list.length && share) next.share = share;
    else if (list.length && c.share && share === undefined) next.share = c.share;
    return next;
};

const shiftKey = (k: string, n: number) => { const [y, m, d] = k.split('-').map(Number); return dayKey(new Date(y, m - 1, d + n)); };
const keyDays = (a: string, b: string) => { const [y1, m1, d1] = a.split('-').map(Number); const [y2, m2, d2] = b.split('-').map(Number); return Math.round((new Date(y2, m2 - 1, d2).getTime() - new Date(y1, m1 - 1, d1).getTime()) / 86400000); };

export const shareOf = (c: CevsenStore): Share | null => {
    if (!c.mine?.length) return null;
    return c.share ?? { from: c.mineAt ? dayKey(new Date(c.mineAt)) : dayKey(new Date()), days: null };
};

export const setShareDay = (c: CevsenStore, k: string, on: boolean, now = new Date()): CevsenStore => {
    let acc = c;
    for (const n of c.mine ?? []) if (readOn(acc, n, k) !== on) acc = toggleRead(acc, n, k, now);
    return acc;
};

export const fillShare = (c: CevsenStore, from: string, to: string, now = new Date()): CevsenStore => {
    let acc = c;
    for (let k = from, i = 0; k <= to && i < 1000; k = shiftKey(k, 1), i++) acc = setShareDay(acc, k, true, now);
    return acc;
};

export type ShareDay = { k: string; state: 'full' | 'part' | 'miss' | 'open' | 'soon'; today: boolean };
export interface ShareState {
    from: string; days: number | null;
    day: number;
    end: string | null;
    full: number; missed: number;
    grid: ShareDay[];
    finished: boolean;
}

export const shareState = (c: CevsenStore, today: string, show = 70): ShareState | null => {
    const sh = shareOf(c);
    const mine = c.mine ?? [];
    if (!sh || !mine.length) return null;
    const end = sh.days ? shiftKey(sh.from, sh.days - 1) : null;
    const day = today < sh.from ? 0 : keyDays(sh.from, today) + 1;
    const last = end ?? today;
    const stateOf = (k: string): ShareDay['state'] => {
        const read = mine.filter(n => readOn(c, n, k)).length;
        if (read === mine.length) return 'full';
        if (k > today) return 'soon';
        if (read > 0) return 'part';
        return k < today ? 'miss' : 'open';
    };
    let full = 0, missed = 0;
    const grid: ShareDay[] = [];
    for (let k = sh.from, i = 0; k <= last && i < 1000; k = shiftKey(k, 1), i++) {
        const st = stateOf(k);
        if (st === 'full') full++;
        if (st === 'miss' || (st === 'part' && k < today)) missed++;
        grid.push({ k, state: st, today: k === today });
    }
    return { from: sh.from, days: sh.days, day, end, full, missed, grid: grid.slice(-Math.max(show, sh.days ?? 0)), finished: !!end && today > end };
};

export const toggleCevsen = (c: CevsenStore, part: number, now = new Date()): CevsenStore => {
    if (!Number.isInteger(part) || part < 1 || part > CEVSEN_PARTS) return c;
    const k = dayKey(now);
    const todays = c.day?.k === k ? c.day.parts : [];
    if (c.parts.includes(part)) {
        const today = c.log[k] ?? 0;
        c = { ...c, ...dayTaken(c, k, now) };
        const log = { ...c.log };
        if (today > 1) log[k] = today - 1; else delete log[k];
        const rd = (c.reads?.[k] ?? []).includes(part) ? withRead(c, k, part, false, now) : {};
        return { ...c, ...rd, ...taken(c, `${part}`, now), parts: c.parts.filter(p => p !== part), log, day: { k, parts: todays.filter(p => p !== part) } };
    }
    const parts = [...c.parts, part].sort((a, b) => a - b);
    const had = (c.reads?.[k] ?? []).includes(part);
    const log = had ? c.log : { ...c.log, [k]: (c.log[k] ?? 0) + 1 };
    const rd = had ? {} : withRead(c, k, part, true, now);
    if (parts.length >= CEVSEN_PARTS) return { ...c, ...rd, ...fresh(c, now), parts: [], log, khatms: [...c.khatms, k], day: { k, parts: [] } };
    return { ...c, ...rd, ...given(c, `${part}`, now), parts, log, day: { k, parts: [...todays, part] } };
};

export const readRange = (c: CevsenStore, from: number, to: number, now = new Date()): CevsenStore => {
    let acc = c;
    const k = dayKey(now);
    for (let n = Math.max(1, from); n <= Math.min(CLOSING, to); n++) if (!readOn(acc, n, k)) acc = markRead(acc, n, now, !c.mine?.includes(n));
    return acc;
};

export const portionOf = (c: CevsenStore, days: number, now = new Date()) => portionBy(c, perDay(days), now);
export const portionBy = (c: CevsenStore, count: number, now = new Date()): { from: number; to: number; read: number } => {
    const todays = c.day?.k === dayKey(now) ? c.day.parts : [];
    const before = c.parts.filter(p => !todays.includes(p));
    let from = 1;
    while (from < CEVSEN_PARTS && before.includes(from)) from++;
    const to = Math.min(CEVSEN_PARTS, from + Math.max(1, count) - 1);
    let read = 0;
    for (let n = from; n <= to; n++) if (c.parts.includes(n)) read++;
    return { from, to, read };
};

// Russian and Kyrgyz spellings of the same name meet here: Рахим, Рохиим and рахиим are one word.
const foldCyrillic = (s: string) => (/[а-я]/.test(s) ? s.replace(/[ъь]/g, '').replace(/[эеёо]/g, 'а').replace(/[өү]/g, 'у').replace(/ы/g, 'и').replace(/дж/g, 'ж').replace(/([а-я])\1+/g, '$1') : s);
export const searchKey = (s: string) => foldCyrillic(s.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').replace(/[’'‘ʿʾ`´-]/g, '').replace(/\s+/g, ' ').trim());

export const toggleMark = (c: CevsenStore, n: number): CevsenStore =>
    Number.isInteger(n) && n >= 1 && n <= CLOSING ? { ...c, marks: c.marks.includes(n) ? c.marks.filter(x => x !== n) : [...c.marks, n].sort((a, b) => a - b) } : c;

export const readToday = (c: CevsenStore, now = new Date()) => c.log[dayKey(now)] ?? 0;

export const khatmsBetween = (c: CevsenStore, from: Date, to: Date): number => {
    const a = dayKey(from), b = dayKey(to);
    let n = 0;
    for (const [k, v] of Object.entries(c.log)) if (k >= a && k <= b) n += v;
    return Math.round((n / CEVSEN_PARTS) * 10) / 10;
};

export const mergeCevsen = (a: unknown, b: unknown): CevsenStore => {
    const x = clean(a), y = clean(b);
    // both sides know of the same undoing (or of none), so what they read that day adds up
    const agree = (k: string) => (x.off?.[`d${k}`] ?? 0) === (y.off?.[`d${k}`] ?? 0);
    const log: Record<string, number> = {};
    for (const k of new Set([...Object.keys(x.log), ...Object.keys(y.log)])) {
        const tx = x.readsAt?.[k] ?? 0, ty = y.readsAt?.[k] ?? 0;
        const n = tx === ty || agree(k) ? Math.max(x.log[k] ?? 0, y.log[k] ?? 0) : (tx > ty ? x.log[k] : y.log[k]) ?? 0;
        if (n) log[k] = n;
    }
    const latest = (p?: Record<string, number>, q?: Record<string, number>) => { const m = { ...p }; for (const [k, v] of Object.entries(q ?? {})) m[k] = Math.max(m[k] ?? 0, v); return m; };
    const both = { off: latest(x.off, y.off), on: latest(x.on, y.on) }, gone = goneIn(both);
    // a khatm that was taken back does not count for the side that still has it
    const length = (c: CevsenStore) => { let n = c.khatms.length; while (n && gone(`k${n}`)) n--; return n; };
    const same = x.khatms.length === y.khatms.length;
    const lead = same || (length(x) === length(y) ? x.khatms.length < y.khatms.length : length(x) > length(y)) ? x : y;
    const khatms = lead.khatms;
    const marksOf = same ? both : { off: { ...lead.off, ...khatmKeys(both.off) }, on: { ...lead.on, ...khatmKeys(both.on) } };
    const parts = same ? [...new Set([...x.parts, ...y.parts])].filter(n => !gone(`${n}`)).sort((p, q) => p - q) : lead.parts;
    const days = [x.day, y.day].filter((d): d is NonNullable<CevsenStore['day']> => !!d).sort((p, q) => (p.k < q.k ? 1 : p.k > q.k ? -1 : 0));
    const top = days[0], other = same && days[1]?.k === top?.k ? days[1] : undefined;
    const from = same ? top : lead.day ?? top;
    const day = from && { ...from, parts: [...new Set([...from.parts, ...(other?.parts ?? [])])].filter(n => parts.includes(n)) };
    const pick = (x.planAt ?? 0) >= (y.planAt ?? 0) ? x : y;
    const planBits = pick.plan !== undefined ? { plan: pick.plan, ...(pick.planAt !== undefined ? { planAt: pick.planAt } : {}) } : {};
    const reads: Record<string, number[]> = {}, readsAt: Record<string, number> = {};
    for (const k of new Set([...Object.keys(x.reads ?? {}), ...Object.keys(y.reads ?? {}), ...Object.keys(x.readsAt ?? {}), ...Object.keys(y.readsAt ?? {})])) {
        const tx = x.readsAt?.[k], ty = y.readsAt?.[k];
        const l = (tx !== undefined || ty !== undefined) && !agree(k)
            ? ((tx ?? 0) >= (ty ?? 0) ? x.reads?.[k] : y.reads?.[k]) ?? []
            : unionReads(x.reads?.[k] ?? [], y.reads?.[k] ?? []);
        if (l.length) reads[k] = l;
        if (l.length > (log[k] ?? 0)) log[k] = l.length;
        const at = Math.max(tx ?? 0, ty ?? 0);
        if (at) readsAt[k] = at;
    }
    const minePick = (x.mineAt ?? 0) >= (y.mineAt ?? 0) ? x : y;
    const mineBits = minePick.mine ? { mine: minePick.mine, ...(minePick.mineAt !== undefined ? { mineAt: minePick.mineAt } : {}), ...(minePick.share ? { share: minePick.share } : {}) } : {};
    if (parts.length >= CEVSEN_PARTS && from) {
        // two devices finished the round together
        const closed = { ...lead, khatms, off: marksOf.off, on: marksOf.on };
        return mergeCevsen({ ...closed, ...fresh(closed, new Date(Math.max(0, ...Object.values(readsAt)))), parts: [], khatms: [...khatms, from.k], day: { k: from.k, parts: [] }, log, reads, readsAt, marks: x.marks.length || !y.marks.length ? x.marks : y.marks, plan: pick.plan, planAt: pick.planAt, ...mineBits }, undefined);
    }
    return {
        ...(Object.keys(marksOf.off).length ? { off: marksOf.off } : {}), ...(Object.keys(marksOf.on).length ? { on: marksOf.on } : {}),
        parts, log, khatms, marks: x.marks.length || !y.marks.length ? x.marks : y.marks, ...(day ? { day } : {}), ...planBits,
        ...(Object.keys(reads).length ? { reads } : {}), ...(Object.keys(readsAt).length ? { readsAt } : {}), ...mineBits
    };
};

const DAY_MS = 86400000;
const dayNo = (k: string) => { const [y, m, d] = k.split('-').map(Number); return Math.round(new Date(y, m - 1, d).getTime() / DAY_MS); };

export const setPlan = (c: CevsenStore, days: number, now = new Date()): CevsenStore => {
    if (!days) return { ...c, plan: null, planAt: now.getTime() };
    const todays = c.day?.k === dayKey(now) ? c.day.parts : [];
    return { ...c, plan: { days: Math.max(1, Math.min(365, Math.round(days))), from: dayKey(now), start: c.parts.filter(p => !todays.includes(p)).length, khatms: c.khatms.length }, planAt: now.getTime() };
};

export interface PlanState {
    done: boolean;
    portion: { from: number; to: number; read: number };
    perDay: number;
    daysLeft: number;
    gap: number;
    endsAt: Date | null;
    until: Date;
}

export const planState = (c: CevsenStore, now = new Date()): PlanState | null => {
    const plan = c.plan;
    if (!plan) return null;
    const until = new Date((dayNo(plan.from) + plan.days) * DAY_MS);
    const done = c.khatms.length > plan.khatms;
    const passed = Math.max(0, dayNo(dayKey(now)) - dayNo(plan.from));
    const daysLeft = Math.max(1, plan.days - passed);
    const todays = c.day?.k === dayKey(now) ? c.day.parts : [];
    const atStart = c.parts.filter(p => !todays.includes(p)).length;
    const perDayN = Math.max(1, Math.ceil((CEVSEN_PARTS - atStart) / daysLeft));
    const should = Math.min(CEVSEN_PARTS, plan.start + Math.round(((CEVSEN_PARTS - plan.start) / plan.days) * Math.min(plan.days, passed)));
    const pace = passed > 0 ? (atStart - plan.start) / passed : 0;
    const left = CEVSEN_PARTS - c.parts.length;
    const endsAt = pace > 0 && left > 0 ? new Date(now.getTime() + Math.ceil(left / pace) * DAY_MS) : null;
    return { done, portion: portionBy(c, perDayN, now), perDay: perDayN, daysLeft, gap: atStart - should, endsAt, until };
};

export const parseCevsenSub = (sub: string | null, days: number, count = perDay(days)): { from: number; to: number } | null => {
    if (!sub) return null;
    const m = sub.match(/^(\d+)-(\d+)$/);
    if (m) {
        const from = Math.min(CLOSING, Math.max(1, +m[1])), to = Math.min(CLOSING, Math.max(from, +m[2]));
        return { from, to };
    }
    const n = Number(sub);
    if (!Number.isInteger(n) || n < 1 || n > CLOSING) return null;
    return n === CLOSING ? { from: CLOSING, to: CLOSING } : { from: n, to: Math.min(CEVSEN_PARTS, n + Math.max(1, count) - 1) };
};
