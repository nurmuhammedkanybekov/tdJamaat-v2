import { describe, expect, it } from 'vitest';
import { laterMark, mergeMarks, timeOf } from './chatSeen';

describe('chat read marks', () => {
    it('reads server times with microseconds', () => {
        expect(timeOf('2026-12-03T08:17:39.017938+00:00')).toBe(Date.parse('2026-12-03T08:17:39.017Z'));
    });
    it('compares by time, not by spelling', () => {
        expect(laterMark('2026-12-03T08:17:39.5Z', '2026-12-03T09:00:00.000001+00:00')).toBe('2026-12-03T09:00:00.000001+00:00');
        expect(laterMark('2026-12-03T10:00:00+01:00', '2026-12-03T09:30:00Z')).toBe('2026-12-03T09:30:00Z');
    });
    it('keeps the finer spelling within one millisecond', () => {
        expect(laterMark('2026-12-03T08:17:39.017Z', '2026-12-03T08:17:39.017938+00:00')).toBe('2026-12-03T08:17:39.017938+00:00');
    });
    it('joins two devices: each chat as far as either read', () => {
        expect(mergeMarks({ 'house:a': '2026-12-01T00:00:00Z', 'room:all': '2026-12-03T00:00:00Z' }, { 'house:a': '2026-12-02T00:00:00Z' }))
            .toEqual({ 'house:a': '2026-12-02T00:00:00Z', 'room:all': '2026-12-03T00:00:00Z' });
    });
});
