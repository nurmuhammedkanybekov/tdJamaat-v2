// The camp challenge: five kinds of worship turned into points, one board.
// Pure: what the camp counts, how amounts become points, who stands where.
// The points live in the database (camps.points) and can change at any time;
// the board is always worked out from the totals with the points as they are.
import { t } from '../i18n';

export type CampKind = 'quran' | 'quran_ru' | 'cevsen' | 'book' | 'salawat' | 'qada';
export const CAMP_KINDS: CampKind[] = ['quran', 'quran_ru', 'cevsen', 'book', 'salawat', 'qada'];

/** [points, per amount]: [10, 1] is 10 points a page; [1, 150] is 1 point for 150. */
export type Points = Record<CampKind, [number, number]>;
export const DEFAULT_POINTS: Points = { quran: [5, 1], quran_ru: [2, 1], cevsen: [1, 1], book: [2, 1], salawat: [1, 150], qada: [20, 5] };

export const KIND_NAME: Record<CampKind, () => string> = {
    quran: () => t('Куран'),
    quran_ru: () => t('Куран (орусча)'),
    cevsen: () => t('Жевшен'),
    book: () => t('Китеп окуу'),
    salawat: () => t('Салават'),
    qada: () => t('Каза намаздар')
};
/** How an amount of each kind is said: "12 бет", "3 бөлүм", "450 жолу". */
export const KIND_UNIT: Record<CampKind, (n: number) => string> = {
    quran: n => t('{0} бет', n),
    quran_ru: n => t('{0} бет', n),
    cevsen: n => t('{0} бөлүм', n),
    book: n => t('{0} бет', n),
    salawat: n => t('{0} жолу', n),
    qada: n => t('{0} намаз', n)
};

export const normalizePoints = (raw: unknown): Points => {
    const out = { ...DEFAULT_POINTS };
    if (raw && typeof raw === 'object') {
        for (const k of CAMP_KINDS) {
            const v = (raw as Record<string, unknown>)[k];
            if (Array.isArray(v) && v.length === 2) {
                const [p, per] = v.map(Number);
                if (Number.isFinite(p) && p >= 0 && Number.isFinite(per) && per > 0) out[k] = [p, per];
            }
        }
    }
    return out;
};

export type Totals = Partial<Record<CampKind, number>>;

/** Points for an amount of one kind, in whole points (rounded down): one qada
 *  prayer of "30 for 5" gives 6; 149 salawat of "5 for 150" give 4. */
export const pointsOf = (kind: CampKind, amount: number, points: Points) => {
    const [p, per] = points[kind];
    return Math.floor((Math.max(0, amount) * p) / per + 1e-9);
};
/** All the points of one person's totals. */
export const scoreOf = (totals: Totals, points: Points) =>
    Math.round(CAMP_KINDS.reduce((s, k) => s + pointsOf(k, totals[k] ?? 0, points), 0) * 10) / 10;

export interface BoardRow { userId: string; memberId?: string | null; name: string; house: string | null; guest: boolean; totals: Totals; lastAt: string | null }
export interface Ranked extends BoardRow { score: number; place: number }

/** Best first. Equal scores share a place; among them whoever got there
 *  first (the earlier last entry) is listed first. */
export const rank = (rows: BoardRow[], points: Points): Ranked[] => {
    const scored = rows.map(r => ({ ...r, score: scoreOf(r.totals, points) }));
    scored.sort((a, b) => b.score - a.score || (a.lastAt ?? '').localeCompare(b.lastAt ?? '') || a.name.localeCompare(b.name));
    let place = 0, prev = Number.NaN;
    return scored.map((r, i) => {
        if (r.score !== prev) { place = i + 1; prev = r.score; }
        return { ...r, place };
    });
};

/** The leader of each kind (most of it), when anyone has any. */
export const kindLeaders = (rows: BoardRow[]): Partial<Record<CampKind, { name: string; amount: number }>> => {
    const out: Partial<Record<CampKind, { name: string; amount: number }>> = {};
    for (const k of CAMP_KINDS) {
        let best: BoardRow | null = null;
        for (const r of rows) if ((r.totals[k] ?? 0) > 0 && (!best || (r.totals[k] ?? 0) > (best.totals[k] ?? 0))) best = r;
        if (best) out[k] = { name: best.name, amount: best.totals[k] ?? 0 };
    }
    return out;
};

export interface Camp { id: string; name: string; firstDay: string; lastDay: string; startsAt: string; closedAt: string | null; points: Points }

export type CampPhase = 'soon' | 'on' | 'over';
/** Before counting begins, counting, or over (ended by the admin, or its last day is past). */
export const phaseOf = (c: Camp, now = new Date()): CampPhase => {
    // closed_at: when it ends; set ahead of time, it ends then.
    if ((c.closedAt && now >= new Date(c.closedAt)) || now >= endOf(c)) return 'over';
    return now < new Date(c.startsAt) ? 'soon' : 'on';
};
/** The end of the camp's last day (Budapest time, as the database reads it). */
export const endOf = (c: Camp) => {
    const [y, m, d] = c.lastDay.split('-').map(Number);
    // Midnight after the last day in Central Europe: 23:00 UTC in winter.
    return new Date(Date.UTC(y, m - 1, d + 1) - 3600_000);
};
/** Which day of the camp it is (1-based), clamped to the camp's days. */
export const dayOf = (c: Camp, today: string) => {
    const a = new Date(`${c.firstDay}T12:00:00Z`).getTime(), b = new Date(`${today}T12:00:00Z`).getTime(), z = new Date(`${c.lastDay}T12:00:00Z`).getTime();
    const all = Math.round((z - a) / 864e5) + 1;
    return { day: Math.min(all, Math.max(1, Math.round((b - a) / 864e5) + 1)), of: all };
};

/** Everyone's amounts added up, kind by kind. */
export const campTotals = (rows: BoardRow[]): Totals => {
    const out: Totals = {};
    for (const r of rows) for (const k of CAMP_KINDS) { const n = Math.max(0, r.totals[k] ?? 0); if (n) out[k] = (out[k] ?? 0) + n; }
    return out;
};

export interface HouseStanding { key: string; name: string | null; guests: boolean; people: number; score: number; avg: number; best: Ranked | null; place: number }
/** The houses by their members' points together (guests apart, without a place). */
export const houseStandings = (rows: Ranked[]): HouseStanding[] => {
    const by = new Map<string, Ranked[]>();
    for (const r of rows) {
        const key = r.guest || !r.house ? '' : r.house;
        by.set(key, [...(by.get(key) ?? []), r]);
    }
    const all = [...by].map(([key, list]) => {
        const score = list.reduce((s, r) => s + r.score, 0);
        return { key: key || 'guests', name: key || null, guests: !key, people: list.length, score, avg: list.length ? score / list.length : 0, best: list[0] ?? null, place: 0 };
    });
    const houses = all.filter(h => !h.guests).sort((a, b) => b.score - a.score || b.avg - a.avg);
    houses.forEach((h, i) => { h.place = i > 0 && h.score === houses[i - 1].score ? houses[i - 1].place : i + 1; });
    return [...houses, ...all.filter(h => h.guests)];
};
