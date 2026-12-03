import { describe, expect, it } from 'vitest';
import { journeyOf } from './planGame';
import type { JattooRecord } from './jattoo';
import { surah } from './quranMeta';

let id = 0;
const whole = (s: number, on = '2026-11-20'): JattooRecord =>
    ({ id: ++id, memberId: 'm1', houseId: 'H', category: 'quran', title: surah(s)!.name, surah: s, ayahFrom: 1, ayahTo: surah(s)!.ayahs, amount: surah(s)!.ayahs, recitedOn: on, note: null });
const of = (records: JattooRecord[]) => journeyOf({ goals: [], records, log: [] }, 'm1', '2026-12-03');
const seal = (records: JattooRecord[], sealId: string) => of(records).seals.find(x => x.id === sealId)!;

describe('plan seals', () => {
    it('ask for real work: nothing opens for a first small step', () => {
        expect(of([whole(112)]).seals.filter(x => x.open)).toEqual([]);
    });
    it('the last ten surahs open only when all ten are memorized and heard', () => {
        const nine = [105, 106, 107, 108, 109, 110, 111, 112, 113].map(n => whole(n));
        expect(seal(nine, 'lastten')).toMatchObject({ open: false, have: 9, need: 10 });
        expect(seal([...nine, whole(114)], 'lastten').open).toBe(true);
        // a note the captain has not heard yet does not count
        expect(seal([...nine, { ...whole(114), verified: false }], 'lastten').open).toBe(false);
    });
    it('the same ayahs heard twice count once towards a thousand', () => {
        expect(seal([whole(2), whole(2)], 'ayah1000').have).toBe(286);
    });
    it('unbroken weeks: a missed week starts the count again', () => {
        const at = ['2026-10-01', '2026-10-08', '2026-10-15', '2026-10-29', '2026-11-05'].map(d => whole(112, d));
        expect(seal(at, 'run4').have).toBe(3);
        const four = ['2026-10-01', '2026-10-08', '2026-10-15', '2026-10-22'].map(d => whole(112, d));
        expect(seal(four, 'run4').open).toBe(true);
    });
});
