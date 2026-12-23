import { figure, t } from '../i18n';

export type CampKind = 'quran' | 'quran_ru' | 'cevsen' | 'book' | 'salawat' | 'qada';
export const CAMP_KINDS: CampKind[] = ['quran', 'quran_ru', 'cevsen', 'book', 'salawat', 'qada'];

export type Points = Record<CampKind, [number, number]>;
export const DEFAULT_POINTS: Points = { quran: [5, 1], quran_ru: [2, 1], cevsen: [1, 1], book: [2, 1], salawat: [1, 100], qada: [20, 5] };

export const KIND_NAME: Record<CampKind, () => string> = {
    quran: () => t('Куран'),
    quran_ru: () => t('Куран (котормо)'),
    cevsen: () => t('Жевшен'),
    book: () => t('Китеп окуу'),
    salawat: () => t('Салават'),
    qada: () => t('Каза намаздар')
};
export const KIND_SHORT: Record<CampKind, () => string> = {
    quran: () => t('Куран'),
    quran_ru: () => t('Котормо'),
    cevsen: () => t('Жевшен'),
    book: () => t('Китеп'),
    salawat: () => t('Салават'),
    qada: () => t('Каза')
};
export const KIND_UNIT: Record<CampKind, (n: number) => string> = {
    quran: n => t('{0} бет', figure(n)),
    quran_ru: n => t('{0} бет', figure(n)),
    cevsen: n => t('{0} бөлүм', figure(n)),
    book: n => t('{0} бет', figure(n)),
    salawat: n => t('{0} жолу', figure(n)),
    qada: n => t('{0} намаз', figure(n))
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

export const pointsOf = (kind: CampKind, amount: number, points: Points) => {
    const [p, per] = points[kind];
    return Math.floor((Math.max(0, amount) * p) / per + 1e-9);
};
export const scoreOf = (totals: Totals, points: Points) =>
    Math.round(CAMP_KINDS.reduce((s, k) => s + pointsOf(k, totals[k] ?? 0, points), 0) * 10) / 10;

export interface BoardRow { userId: string; memberId?: string | null; name: string; house: string | null; guest: boolean; totals: Totals; lastAt: string | null }
export interface Ranked extends BoardRow { score: number; place: number }

export const rank = (rows: BoardRow[], points: Points): Ranked[] => {
    const scored = rows.map(r => ({ ...r, score: scoreOf(r.totals, points) }));
    scored.sort((a, b) => b.score - a.score || (a.lastAt ?? '').localeCompare(b.lastAt ?? '') || a.name.localeCompare(b.name));
    let place = 0, prev = Number.NaN;
    return scored.map((r, i) => {
        if (r.score !== prev) { place = i + 1; prev = r.score; }
        return { ...r, place };
    });
};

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
export const phaseOf = (c: Camp, now = new Date()): CampPhase => {
    if ((c.closedAt && now >= new Date(c.closedAt)) || now >= endOf(c)) return 'over';
    return now < new Date(c.startsAt) ? 'soon' : 'on';
};
export const endOf = (c: Camp) => {
    const [y, m, d] = c.lastDay.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d + 1) - 3600_000);
};
export const endsAt = (c: Camp) => {
    const end = endOf(c), closed = c.closedAt ? new Date(c.closedAt) : null;
    return closed && closed < end ? closed : end;
};
export const dayOf = (c: Camp, today: string) => {
    const a = new Date(`${c.firstDay}T12:00:00Z`).getTime(), b = new Date(`${today}T12:00:00Z`).getTime(), z = new Date(`${c.lastDay}T12:00:00Z`).getTime();
    const all = Math.round((z - a) / 864e5) + 1;
    return { day: Math.min(all, Math.max(1, Math.round((b - a) / 864e5) + 1)), of: all };
};

export const campTotals = (rows: BoardRow[]): Totals => {
    const out: Totals = {};
    for (const r of rows) for (const k of CAMP_KINDS) { const n = Math.max(0, r.totals[k] ?? 0); if (n) out[k] = (out[k] ?? 0) + n; }
    return out;
};

export interface HouseStanding { key: string; name: string | null; guests: boolean; people: number; score: number; avg: number; best: Ranked | null; place: number }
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
    const teams = all.sort((a, b) => b.score - a.score || b.avg - a.avg);
    teams.forEach((h, i) => { h.place = i > 0 && h.score === teams[i - 1].score ? teams[i - 1].place : i + 1; });
    return teams;
};
