export const TAZALYK_MAX = 25;
export const ITEM_MAX = 5;

export const DEFAULT_TAZALYK_ITEMS = ['Ашкана', 'Ажаткана жана ванна', 'Бөлмөлөр', 'Коридор жана кире бериш', 'Жалпы тартип'];

export type TazalykScores = Record<string, number>;

export interface TazalykEntry {
    scores: TazalykScores;
    total: number;
    note: string | null;
    by: string | null;
}

const clamp = (n: number) => Math.min(Math.max(Number.isFinite(n) ? n : 0, 0), ITEM_MAX);

export const tazalykPoints = (scores: TazalykScores, items: string[]): number => {
    if (items.length === 0) return 0;
    const sum = items.reduce((s, item) => s + clamp(Number(scores[item] ?? 0)), 0);
    return Math.round((sum / (ITEM_MAX * items.length)) * TAZALYK_MAX * 10) / 10;
};

export const normalizeScores = (value: unknown, items: string[]): TazalykScores => {
    const src = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
    const out: TazalykScores = {};
    for (const item of items) {
        const n = Number(src[item]);
        if (src[item] !== undefined && src[item] !== null && Number.isFinite(n)) out[item] = Math.round(clamp(n));
    }
    return out;
};

export const isComplete = (scores: TazalykScores, items: string[]) => items.every(i => scores[i] !== undefined);

export const itemsOfRating = (stored: unknown, current: string[]): string[] => {
    const list = Array.isArray(stored) ? stored.map(v => String(v ?? '').trim()).filter(Boolean) : [];
    return list.length ? [...new Set(list)] : current;
};
