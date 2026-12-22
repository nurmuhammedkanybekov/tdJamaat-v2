import { describe, expect, it } from 'vitest';
import { campLeft, campWhen } from './campWhen';
import { DEFAULT_POINTS, type Camp } from '../utils/camp';

const camp = (closedAt: string | null = null): Camp => ({ id: 'c', name: 'C', firstDay: '2026-12-19', lastDay: '2026-12-23', startsAt: '2026-12-19T10:40:00Z', closedAt, points: DEFAULT_POINTS });
const nums = (s: string | null) => s?.match(/\d+/g)?.map(Number) ?? null;

describe('time left in the challenge', () => {
    it('promises no time while the admin has not set one', () => {
        expect(campLeft(camp(), new Date('2026-12-23T12:30:00Z'))).toBeNull();
        expect(campWhen(camp(), new Date(2026, 11, 23, 12))).not.toMatch(/\d/);
    });
    it('counts down to the end the admin set', () => {
        expect(campLeft(camp('2026-12-23T18:00:00Z'), new Date('2026-12-22T17:59:00Z'))).toBeNull();
        expect(nums(campLeft(camp('2026-12-23T18:00:00Z'), new Date('2026-12-23T16:15:00Z')))).toEqual([1, 45]);
        expect(nums(campLeft(camp('2026-12-23T18:00:00Z'), new Date('2026-12-23T17:59:30Z')))).toEqual([1]);
        expect(campLeft(camp('2026-12-23T18:00:00Z'), new Date('2026-12-23T18:00:00Z'))).toBeNull();
    });
});
