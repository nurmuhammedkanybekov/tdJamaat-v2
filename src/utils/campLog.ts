import type { CampKind } from './camp';

export interface LogEntry { id: number; kind: CampKind; amount: number; source: 'app' | 'hand' | 'staff'; note: string | null; at: string }
export interface HistoryEntry extends LogEntry { now: number; undone: boolean; edited: boolean; staffFixed: boolean }

const FIX = /^#(\d+)(?:\s+(.*))?$/s;
export const APP_REF = '~';
export const fixNote = (id: number, why = '') => `#${id}${why.trim() ? ` ${why.trim()}` : ''}`.slice(0, 200);

export const buildHistory = (log: LogEntry[]): HistoryEntry[] => {
    const oldest = [...log].sort((a, b) => a.id - b.id);
    const byId = new Map<number, HistoryEntry>();
    const top: HistoryEntry[] = [];
    for (const e of oldest) {
        const fix = FIX.exec(e.note ?? '');
        const target = fix ? byId.get(Number(fix[1])) : undefined;
        if (target && target.kind === e.kind) {
            target.now += e.amount;
            if (e.source === 'staff') target.staffFixed = true;
            if (fix?.[2]) target.note = fix[2];
            continue;
        }
        if (e.amount < 0 && !fix) {
            const same = [...top].reverse().find(p => p.kind === e.kind && p.now === -e.amount && p.amount > 0);
            if (same) { same.now = 0; continue; }
        }
        const note = fix ? fix[2] ?? null : e.note?.startsWith(APP_REF) ? null : e.note;
        const h: HistoryEntry = { ...e, note, now: e.amount, undone: false, edited: false, staffFixed: false };
        byId.set(e.id, h);
        top.push(h);
    }
    for (const h of top) { h.undone = h.amount > 0 && h.now <= 0; h.edited = h.now !== h.amount && !h.undone; }
    return top.reverse();
};

export interface HistoryDay { day: string; items: HistoryEntry[] }
export const byDay = (list: HistoryEntry[], key: (iso: string) => string): HistoryDay[] => {
    const out: HistoryDay[] = [];
    for (const e of list) {
        const day = key(e.at);
        const last = out[out.length - 1];
        if (last && last.day === day) last.items.push(e); else out.push({ day, items: [e] });
    }
    return out;
};

export const ASK_FROM: Record<CampKind, number> = { quran: 20, quran_ru: 20, cevsen: 30, book: 30, salawat: 1000, qada: 20 };

const CHUNK: Record<CampKind, number> = { quran: 300, quran_ru: 300, cevsen: 200, book: 500, salawat: 20000, qada: 50 };
export const inParts = (kind: CampKind, amount: number): number[] => {
    const max = CHUNK[kind], out: number[] = [];
    let left = Math.round(amount);
    while (left !== 0) { const step = Math.sign(left) * Math.min(Math.abs(left), max); out.push(step); left -= step; }
    return out;
};
