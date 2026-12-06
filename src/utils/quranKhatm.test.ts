import { describe, expect, it } from 'vitest';
import { MUSHAF_PAGES, daysFrom, khatmOf, planState } from './quranKhatm';

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const at = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };

describe('the Quran khatm, from the pages marked read', () => {
    it('counts each page once, in any order, and closes the khatm on the day its last page is read', () => {
        const pages = { '2026-11-01': range(300, 604), '2026-11-02': range(1, 150), '2026-11-03': [10, 20, ...range(151, 299)], '2026-11-04': [1, 2, 3] };
        const s = khatmOf(pages, at('2026-11-04'));
        expect(s.khatms).toEqual(['2026-11-03']);
        // the next khatm began: re-reading pages 1–3 the day after counts for it
        expect(s.round.size).toBe(3);
        expect(s.since).toBe('2026-11-04');
    });
    it('a page opened is not a page read; repeats add nothing; nonsense is ignored', () => {
        const s = khatmOf({ '2026-11-01': [5, 5, 6, 0, 700, 3.5], 'bad': [1] }, at('2026-11-01'));
        expect([...s.round].sort((a, b) => a - b)).toEqual([5, 6]);
        expect(s.khatms).toEqual([]);
    });
    it('knows how far the khatm had come before today', () => {
        const s = khatmOf({ '2026-11-01': range(1, 20), '2026-11-02': range(15, 40) }, at('2026-11-02'));
        expect(s.round.size).toBe(40);
        expect(s.beforeToday).toBe(20);
        const t = khatmOf({ '2026-11-01': range(1, 20) }, at('2026-11-05'));
        expect(t.beforeToday).toBe(20);
    });
    it('two khatms', () => {
        const s = khatmOf({ '2026-01-01': range(1, 604), '2026-02-01': range(1, 604), '2026-03-01': [1] }, at('2026-03-01'));
        expect(s.khatms).toEqual(['2026-01-01', '2026-02-01']);
        expect(s.round.size).toBe(1);
    });
    it('counts days in local time', () => {
        expect(daysFrom('2026-03-28', '2026-03-30')).toBe(2); // across the clock change in Europe
        expect(daysFrom('2026-12-31', '2027-01-01')).toBe(1);
    });
});

describe('the khatm plan', () => {
    const plan = { days: 30, from: '2026-11-01' };
    it('starts from where the khatm stood the day it began, and asks for an even share', () => {
        const pages = { '2026-10-20': range(1, 4) };
        const s = planState(plan, pages, at('2026-11-01'));
        expect(s.base).toBe(4);
        expect(s.perDay).toBe(Math.ceil((MUSHAF_PAGES - 4) / 30));
        expect(s.todayLeft).toBe(s.perDay);
        expect(s.done).toBeNull();
    });
    it('reading today fills today\'s share instead of moving it', () => {
        const pages = { '2026-11-01': range(1, 10) };
        const s = planState(plan, pages, at('2026-11-01'));
        expect(s.perDay).toBe(Math.ceil(MUSHAF_PAGES / 30));
        expect(s.todayLeft).toBe(s.perDay - 10);
    });
    it('ahead or behind, against where the plan says one should be as today begins', () => {
        const pages = { '2026-11-01': range(1, 21), '2026-11-02': range(22, 41), '2026-11-03': range(42, 50) };
        const s = planState(plan, pages, at('2026-11-04'));
        expect(s.should).toBe(Math.round((MUSHAF_PAGES / 30) * 3));
        expect(s.gap).toBe(50 - s.should);
        expect(s.endsAt).not.toBeNull();
    });
    it('is done the day the khatm is finished, and stays done', () => {
        const pages = { '2026-11-01': range(1, 300), '2026-11-10': range(301, 604), '2026-11-11': [1] };
        const s = planState(plan, pages, at('2026-11-12'));
        expect(s.done).toBe('2026-11-10');
    });
    it('a khatm finished before the plan began is not the plan\'s', () => {
        const pages = { '2026-10-01': range(1, 604) };
        expect(planState(plan, pages, at('2026-11-02')).done).toBeNull();
    });
});
