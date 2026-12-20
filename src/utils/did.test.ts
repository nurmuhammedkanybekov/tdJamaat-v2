import { describe, expect, it } from 'vitest';
import { dayDelta, dayDeltas } from './did';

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
