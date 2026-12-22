import { describe, expect, it } from 'vitest';
import { buildHistory, byDay, fixNote, inParts, type LogEntry } from './campLog';
import { errDetail, errText } from './errText';

const e = (id: number, amount: number, o: Partial<LogEntry> = {}): LogEntry => ({ id, kind: 'cevsen', amount, source: 'hand', note: null, at: `2026-12-2${id % 3}T10:00:00Z`, ...o });

describe('camp history', () => {
    it('shows an edited entry with its new amount', () => {
        const h = buildHistory([e(1, 100), e(2, -40, { note: fixNote(1) })]);
        expect(h).toHaveLength(1);
        expect(h[0]).toMatchObject({ id: 1, amount: 100, now: 60, edited: true, undone: false });
    });
    it('undoes the very entry that was chosen, not a twin of it', () => {
        const h = buildHistory([e(1, 10), e(2, 10), e(3, -10, { note: fixNote(1) })]);
        expect(h.map(x => [x.id, x.undone])).toEqual([[2, false], [1, true]]);
    });
    it('still pairs undos written by the earlier version', () => {
        const h = buildHistory([e(1, 10), e(2, -10, { note: 'кайтарылды' }), e(3, 5)]);
        expect(h.map(x => [x.id, x.undone])).toEqual([[3, false], [1, true]]);
    });
    it('allows several edits and a reason from a captain', () => {
        const h = buildHistory([e(1, 10), e(2, 5, { note: '#1' }), e(3, -15, { note: '#1 катачылык', source: 'staff' })]);
        expect(h[0]).toMatchObject({ now: 0, undone: true, staffFixed: true, note: 'катачылык' });
    });
    it('keeps the sum of what is shown equal to the sum of the log', () => {
        const log = [e(1, 10), e(2, -3), e(3, 20, { kind: 'quran' }), e(4, -20, { kind: 'quran', note: '#3' }), e(5, 20, { kind: 'quran_ru' }), e(6, 4, { note: '#99' })];
        expect(buildHistory(log).reduce((s, x) => s + x.now, 0)).toBe(log.reduce((s, x) => s + x.amount, 0));
    });
    it('hides the marks the app writes for itself', () => {
        expect(buildHistory([e(1, 3, { source: 'app', note: '~ab12.0' })])[0].note).toBeNull();
    });
    it('groups by day', () => {
        expect(byDay(buildHistory([e(1, 1), e(4, 1), e(5, 1)]), iso => iso.slice(0, 10)).map(d => d.items.length)).toEqual([1, 2]);
    });
    it('splits a big amount and loses nothing', () => {
        expect(inParts('cevsen', 450)).toEqual([200, 200, 50]);
        expect(inParts('quran', -301)).toEqual([-300, -1]);
        expect(inParts('book', 0)).toEqual([]);
    });
});

describe('error text', () => {
    it('reads the message of a database error, which is a plain object', () => {
        const err = { message: 'daily limit', details: '100/202', hint: null, code: 'P0001' };
        expect(errText(err)).toBe('daily limit');
        expect(errDetail(err)).toBe('100/202');
        expect(errText({})).toBe('');
        expect(errText(new Error('x'))).toBe('x');
    });
});
