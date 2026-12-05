import { describe, expect, it } from 'vitest';
import { CEVSEN_PARTS, cevsenOf, emptyCevsen, khatmsBetween, mergeCevsen, nextPart, readToday, toggleCevsen } from './cevsen';

const day = (d: number) => new Date(2026, 11, d, 12);

describe('Jawshan', () => {
    it('marks sections in turn and counts the day', () => {
        let c = emptyCevsen();
        expect(nextPart(c)).toBe(1);
        c = toggleCevsen(c, 1, day(5)); c = toggleCevsen(c, 2, day(5));
        expect(c.parts).toEqual([1, 2]);
        expect(nextPart(c)).toBe(3);
        expect(readToday(c, day(5))).toBe(2);
    });
    it('a section taken back comes off the day', () => {
        let c = toggleCevsen(emptyCevsen(), 4, day(5));
        c = toggleCevsen(c, 4, day(5));
        expect(c.parts).toEqual([]);
        expect(readToday(c, day(5))).toBe(0);
    });
    it('the hundredth section closes the khatm and opens a new round', () => {
        let c = emptyCevsen();
        for (let i = 1; i <= CEVSEN_PARTS; i++) c = toggleCevsen(c, i, day(i <= 50 ? 5 : 6));
        expect(c.parts).toEqual([]);
        expect(c.khatms).toEqual(['2026-12-06']);
        expect(nextPart(c)).toBe(1);
        expect(khatmsBetween(c, day(1), day(31))).toBe(1);
        expect(khatmsBetween(c, day(6), day(6))).toBe(0.5);
    });
    it('ignores what is not a section', () => {
        const c = toggleCevsen(emptyCevsen(), 0, day(5));
        expect(toggleCevsen(c, 101, day(5))).toEqual(c);
        expect(cevsenOf({ cevsen: { parts: [3, 3, 200, 'x'], log: { bad: 2, '2026-12-05': 1 }, khatms: [5] } })).toEqual({ parts: [3], log: { '2026-12-05': 1 }, khatms: [] });
    });
    it('two devices: the round further on is kept, days take the larger count', () => {
        const a = { parts: [1, 2, 3], log: { '2026-12-05': 3 }, khatms: [] };
        const b = { parts: [1], log: { '2026-12-05': 1, '2026-12-04': 2 }, khatms: [] };
        expect(mergeCevsen(a, b)).toEqual({ parts: [1, 2, 3], log: { '2026-12-05': 3, '2026-12-04': 2 }, khatms: [] });
        const done = { parts: [], log: {}, khatms: ['2026-12-01'] };
        expect(mergeCevsen(a, done).khatms).toEqual(['2026-12-01']);
        expect(mergeCevsen(a, done).parts).toEqual([]);
    });
});
