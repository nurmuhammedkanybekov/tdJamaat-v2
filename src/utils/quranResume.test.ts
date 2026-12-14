import { describe, expect, it } from 'vitest';
import { gapsIn, nextUnread, resumeOf } from './quranResume';

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

describe('where the reading goes on', () => {
    it('the page after the reading marked last', () => {
        const read = new Set(range(502, 507));
        expect(resumeOf({ marked: { page: 507, at: '2026-12-10T10:00' }, opened: { page: 3, at: '2026-12-09T10:00' }, read })).toEqual({ page: 508, from: 'marked' });
    });
    it('skips pages already read after it', () => {
        const read = new Set([...range(502, 507), 508, 509]);
        expect(nextUnread(read, 507)).toBe(510);
    });
    it('a page opened later wins over an older marking', () => {
        expect(resumeOf({ marked: { page: 507, at: '2026-12-10T10:00' }, opened: { page: 590, at: '2026-12-11T10:00' }, read: new Set() })).toEqual({ page: 590, from: 'opened' });
    });
    it('wraps to the start, and is null when the khatm is complete', () => {
        expect(nextUnread(new Set([603, 604]), 604)).toBe(1);
        expect(nextUnread(new Set(range(1, 604)), 10)).toBeNull();
    });
    it('the gaps of a juz', () => {
        expect(gapsIn(new Set([502, 503, 506]), 502, 508)).toEqual([[504, 505], [507, 508]]);
    });
});
