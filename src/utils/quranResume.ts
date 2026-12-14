// Where to go on reading: the page after the reading last marked, or the
// place last opened, whichever happened later. Opening page 590 to look up
// a verse moves "last opened", but not where the khatm stands; marking pages
// 501–507 of juz 26 means the reading goes on at 508 (or the first page
// after it not read yet in this khatm).
import { MUSHAF_PAGES } from './quranKhatm';

export interface Resume { page: number; from: 'marked' | 'opened' | 'start' }

/** The first page after `after` not yet read in this khatm (wrapping to the start). */
export const nextUnread = (read: Set<number>, after: number): number | null => {
    if (read.size >= MUSHAF_PAGES) return null;
    for (let i = 1; i <= MUSHAF_PAGES; i++) {
        const p = ((after + i - 1) % MUSHAF_PAGES) + 1;
        if (!read.has(p)) return p;
    }
    return null;
};

/** The pages of [from, to] not read yet, as runs: [[508, 512], [515, 521]]. */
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
