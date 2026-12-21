import { MUSHAF_PAGES } from './quranKhatm';

export interface Resume { page: number; from: 'marked' | 'opened' | 'start' }

export const nextUnread = (read: Set<number>, after: number): number | null => {
    if (read.size >= MUSHAF_PAGES) return null;
    for (let i = 1; i <= MUSHAF_PAGES; i++) {
        const p = ((after + i - 1) % MUSHAF_PAGES) + 1;
        if (!read.has(p)) return p;
    }
    return null;
};

export const gapsIn = (read: Set<number>, from: number, to: number): Array<[number, number]> => {
    const out: Array<[number, number]> = [];
    for (let p = from; p <= to; p++) {
        if (read.has(p)) continue;
        const last = out[out.length - 1];
        if (last && last[1] === p - 1) last[1] = p; else out.push([p, p]);
    }
    return out;
};

export const resumeOf = (opts: {
    opened?: { page?: number; at?: string } | null;
    marked?: { page: number; at: string } | null;
    read: Set<number>;
}): Resume => {
    const { opened, marked, read } = opts;
    const openedAt = opened?.at ?? '', markedAt = marked?.at ?? '';
    if (marked && markedAt >= openedAt) {
        const next = nextUnread(read, marked.page);
        if (next) return { page: next, from: 'marked' };
    }
    if (opened?.page) return { page: opened.page, from: 'opened' };
    if (marked) return { page: nextUnread(read, marked.page) ?? 1, from: 'marked' };
    return { page: nextUnread(read, 0) ?? 1, from: 'start' };
};
