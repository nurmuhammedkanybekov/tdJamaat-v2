import { describe, expect, it } from 'vitest';
import { cevsenGain, dayDelta, dayDeltas, pageDays } from './did';
import { emptyCevsen, markRead, setMine, unmarkRead } from './cevsen';

const now = new Date(2026, 11, 20, 12);
const len = (v: number[] | undefined) => v?.length ?? 0;

describe('what was just done', () => {
    it('counts pages added and taken back today', () => {
        expect(dayDelta({ '2026-12-20': [1] }, { '2026-12-20': [1, 2, 3] }, len, now)).toBe(2);
        expect(dayDelta({ '2026-12-20': [1, 2] }, {}, len, now)).toBe(-2);
    });
    it('ignores old days being tidied away', () => {
        expect(dayDelta({ '2026-11-01': [1, 2, 3], '2026-12-20': [] }, { '2026-12-20': [4] }, len, now)).toBe(1);
    });
    it('keeps the change day by day', () => {
        expect(dayDeltas({ '2026-12-18': [1] }, { '2026-12-18': [1, 2], '2026-12-20': [3] }, len, now)).toEqual({ '2026-12-18': 1, '2026-12-20': 1 });
    });
});

describe('what the challenge counts', () => {
    it('counts a page once a day however often it is read', () => {
        expect(pageDays({}, { '2026-12-20': [5, 5, 6] }, now)).toEqual({ '2026-12-20': 2 });
    });
    it('does not count a Jawshan section again before the hundred are finished', () => {
        const a = emptyCevsen(), b = markRead(a, 7, now), c = markRead(b, 7, now);
        expect(cevsenGain(a, b, now)).toEqual({ '2026-12-20': 1 });
        expect(cevsenGain(b, c, now)).toEqual({});
        expect(cevsenGain(c, unmarkRead(c, 7, now), now)).toEqual({});
        expect(cevsenGain(b, unmarkRead(b, 7, now), now)).toEqual({ '2026-12-20': -1 });
    });
    it('counts two full readings as two hundred', () => {
        let c = emptyCevsen();
        for (let r = 0; r < 2; r++) for (let n = 1; n <= 100; n++) c = markRead(c, n, now);
        expect(cevsenGain(emptyCevsen(), c, now)).toEqual({ '2026-12-20': 200 });
    });
    it('counts a section of a shared reading once a day', () => {
        const a = setMine(emptyCevsen(), [19]), b = markRead(a, 19, now, false), c = markRead(b, 19, now, false);
        expect(cevsenGain(a, b, now)).toEqual({ '2026-12-20': 1 });
        expect(cevsenGain(b, c, now)).toEqual({});
    });
});
