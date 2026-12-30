import type { City } from './prayer';
import { prayerTimes } from './prayer';
import { dayKey } from './zikr';

/** The five prayers of the day and witr, marked by the person. Nobody else sees it. */
export type SalahPrayer = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha' | 'witr';
export const FIVE: SalahPrayer[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
export const SALAH: SalahPrayer[] = [...FIVE, 'witr'];
/** jamaat, alone, missed (goes to qada), a day without prayer (for women), and '' for a mark that was taken off */
export type Mark = 'j' | 'a' | 'q' | 'x' | '';
/** day > prayer > [mark, when it was set]. The later one wins between two devices. */
export type SalahStore = Record<string, Partial<Record<SalahPrayer, [Mark, number]>>>;

const MARKS: Mark[] = ['j', 'a', 'q', 'x', ''];
const KEEP_DAYS = 400;
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
export const cleanSalah = (raw: unknown): SalahStore => {
    const out: SalahStore = {};
    if (!isObj(raw)) return out;
    for (const [day, row] of Object.entries(raw)) {
        if (!isObj(row) || !/^\d{4}-\d{2}-\d{2}$/.test(day)) continue;
        for (const p of SALAH) { const x = row[p]; if (Array.isArray(x) && MARKS.includes(x[0] as Mark) && typeof x[1] === 'number') (out[day] ??= {})[p] = [x[0] as Mark, x[1]]; }
    }
    return out;
};
export const mergeSalah = (a: unknown, b: unknown): SalahStore => {
    const out = cleanSalah(b);
    for (const [day, row] of Object.entries(cleanSalah(a))) for (const p of SALAH) { const x = row[p], y = out[day]?.[p]; if (x && (!y || x[1] >= y[1])) (out[day] ??= {})[p] = x; }
    return out;
};
export const markOn = (s: SalahStore, day: Date, p: SalahPrayer): Mark => s[dayKey(day)]?.[p]?.[0] ?? '';
export const setMark = (s: SalahStore, day: Date, p: SalahPrayer, m: Mark, now = Date.now()): SalahStore => {
    const key = dayKey(day), next: SalahStore = { ...s, [key]: { ...s[key], [p]: [m, now] } };
    // old days go, but a missed prayer is owed however old it is
    const edge = dayKey(new Date(now - KEEP_DAYS * 86400000));
    for (const k of Object.keys(next)) if (k < edge && k !== key) {
        const owed = Object.entries(next[k]).filter(([, v]) => v[0] === 'q');
        if (owed.length) next[k] = Object.fromEntries(owed); else delete next[k];
    }
    return next;
};
/** What the journal adds to qada. */
export const missedIn = (s: SalahStore): Record<SalahPrayer, number> => {
    const out = { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0, witr: 0 };
    for (const row of Object.values(s)) for (const p of SALAH) if (row[p]?.[0] === 'q') out[p]++;
    return out;
};

/** Until Fajr the night still belongs to the day before, so Isha at one in the morning is marked where it belongs. */
export const salahDay = (city: City, now: Date): Date => {
    const d = new Date(now); if (now < prayerTimes(city, now).fajr) d.setDate(d.getDate() - 1);
    d.setHours(12, 0, 0, 0); return d;
};
export const begun = (city: City, day: Date, p: SalahPrayer, now: Date) => now >= prayerTimes(city, day)[p === 'witr' ? 'isha' : p];
export const currentSalah = (city: City, now: Date): SalahPrayer => { const d = salahDay(city, now); return [...FIVE].reverse().find(p => begun(city, d, p, now)) ?? 'fajr'; };

const kept = (m: Mark) => m === 'j' || m === 'a';
const whole = (s: SalahStore, d: Date) => FIVE.every(p => { const m = markOn(s, d, p); return kept(m) || m === 'x'; });
const back = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - n, 12);
/** Days in a row with all five. Today counts when it is full and never breaks the row before it ends. */
export const fullRow = (s: SalahStore, today: Date): number => {
    let n = 0;
    for (let i = whole(s, today) ? 0 : 1; whole(s, back(today, i)); i++) if (FIVE.some(p => kept(markOn(s, back(today, i), p)))) n++;
    return n;
};
export interface SalahSum { marked: number; kept: number; jamaat: number; missed: number; full: number; weak: SalahPrayer | null }
export const sumOf = (s: SalahStore, days: Date[]): SalahSum => {
    const out: SalahSum = { marked: 0, kept: 0, jamaat: 0, missed: 0, full: 0, weak: null }, miss: Partial<Record<SalahPrayer, number>> = {};
    for (const d of days) {
        for (const p of FIVE) {
            const m = markOn(s, d, p);
            if (!m || m === 'x') continue;
            out.marked++;
            if (kept(m)) out.kept++; else { out.missed++; miss[p] = (miss[p] ?? 0) + 1; }
            if (m === 'j') out.jamaat++;
        }
        if (FIVE.every(p => kept(markOn(s, d, p)))) out.full++;
    }
    const top = FIVE.filter(p => (miss[p] ?? 0) >= 3).sort((a, b) => miss[b]! - miss[a]!);
    if (top[0] && (miss[top[0]] ?? 0) > (miss[top[1]] ?? 0)) out.weak = top[0];
    return out;
};
/** Prayers of the last days that have no mark, the newest first. Only for someone who already keeps the journal. */
export const gaps = (s: SalahStore, today: Date, days = 3): Array<{ d: Date; p: SalahPrayer }> => {
    const first = Object.keys(s).filter(k => Object.values(s[k]).some(v => v[0])).sort()[0], out: Array<{ d: Date; p: SalahPrayer }> = [];
    if (!first) return out;
    for (let i = 1; i <= days; i++) { const d = back(today, i); if (dayKey(d) < first) break; for (const p of FIVE) if (!markOn(s, d, p)) out.push({ d, p }); }
    return out;
};

/** The day a link names, when there is such a day and it is over. Anything else (31 February, a day ahead, odd text) is null. */
export const dayFromLink = (text: string | null, todayKey: string): Date | null => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text ?? '');
    if (!m || text! >= todayKey) return null;
    const d = new Date(+m[1], +m[2] - 1, +m[3], 12);
    return +m[1] > 1900 && dayKey(d) === text ? d : null;
};

/** Where the things of the night stand among the day's plans. Before Fajr the night is still running, so they come first;
    by day a mark for tahajjud is about the night that is over; in the evening it waits at the end. */
export const nightOrder = (o: { beforeFajr: boolean; ahead: boolean; from: number; isha: number }) => ({
    witr: o.beforeFajr ? -3 : o.isha + .5,
    tahajjud: o.beforeFajr ? -2 : o.ahead ? o.from + (o.from < 720 ? 1440 : 0) : -1
});
