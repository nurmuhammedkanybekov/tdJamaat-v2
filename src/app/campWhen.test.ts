import { describe, expect, it } from 'vitest';
import { campLeft } from './campWhen';
import { DEFAULT_POINTS, type Camp } from '../utils/camp';

const camp = (closedAt: string | null = null): Camp => ({ id: 'c', name: 'C', firstDay: '2026-12-19', lastDay: '2026-12-23', startsAt: '2026-12-19T10:40:00Z', closedAt, points: DEFAULT_POINTS });
const nums = (s: string | null) => s?.match(/\d+/g)?.map(Number) ?? null;

describe('time left in the challenge', () => {
    it('shows only on the last day', () => {
        expect(campLeft(camp(), new Date('2026-12-22T22:59:00Z'))).toBeNull();
        expect(nums(campLeft(camp(), new Date('2026-12-23T12:30:00Z')))).toEqual([10, 30]);
        expect(nums(campLeft(camp(), new Date('2026-12-23T21:00:00Z')))).toEqual([2]);
        expect(nums(campLeft(camp(), new Date('2026-12-23T22:59:30Z')))).toEqual([1]);
        expect(campLeft(camp(), new Date('2026-12-23T23:00:00Z'))).toBeNull();
    });
    it('follows an earlier end set by the admin', () => {
        expect(nums(campLeft(camp('2026-12-23T18:00:00Z'), new Date('2026-12-23T16:15:00Z')))).toEqual([1, 45]);
    });
});
