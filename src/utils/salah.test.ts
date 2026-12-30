import { describe, expect, it } from 'vitest';
import type { Mark, SalahStore } from './salah';
import { FIVE, begun, dayFromLink, nightOrder, cleanSalah, currentSalah, fullRow, gaps, markOn, mergeSalah, missedIn, salahDay, setMark, sumOf } from './salah';
import { cleanQada, prayed, qadaView, setLeft } from './qada';
import { mergeZikr } from './cloudMerge';
import { CITIES, prayerTimes } from './prayer';

const D = (n: number) => new Date(2026, 11, n, 12);
const at = D(26).getTime();
const day = (s: SalahStore, n: number, m: Mark | Mark[]) => FIVE.reduce((x, p, i) => setMark(x, D(n), p, Array.isArray(m) ? m[i] : m, at), s);

describe('prayer journal', () => {
    it('a missed prayer is owed until the mark is changed', () => {
        const s = setMark({}, D(25), 'asr', 'q', at), debt = (x: SalahStore) => ({ ...cleanQada(null), auto: missedIn(x) });
        expect(qadaView(debt(s), D(26))).toMatchObject({ left: 1, started: true });
        expect(qadaView(prayed(debt(s), 'asr', 1, D(26)), D(26))).toMatchObject({ left: 0, done: 1 });
        expect(qadaView(debt(setMark(s, D(25), 'asr', 'a', at + 1)), D(26)).left).toBe(0);
        expect(qadaView(setLeft(debt(s), { asr: 0 }, at), D(26)).left).toBe(0);
        expect(qadaView(setLeft(debt(s), { asr: 7, fajr: 2 }, at), D(26)).left).toBe(9);
    });
    it('the later mark wins on two devices, also when it was taken off', () => {
        const a = setMark({}, D(25), 'fajr', 'q', 10), b = setMark({}, D(25), 'fajr', '', 20);
        for (const m of [mergeSalah(a, b), mergeSalah(b, a), cleanSalah(mergeZikr({ salah: a }, { salah: b }).salah)]) expect(markOn(m, D(25), 'fajr')).toBe('');
        expect(mergeSalah(a, setMark({}, D(25), 'isha', 'j', 5))['2026-12-25']).toEqual({ fajr: ['q', 10], isha: ['j', 5] });
    });
    it('the night belongs to the day before until Fajr', () => {
        const city = CITIES[0], fajr = prayerTimes(city, D(26)).fajr;
        const late = new Date(fajr.getTime() - 60000), early = new Date(fajr.getTime() + 60000);
        expect([salahDay(city, late).getDate(), currentSalah(city, late)]).toEqual([25, 'isha']);
        expect([salahDay(city, early).getDate(), currentSalah(city, early)]).toEqual([26, 'fajr']);
        expect([begun(city, D(26), 'asr', early), begun(city, D(25), 'witr', late)]).toEqual([false, true]);
    });
    it('counts full days in a row, an unfinished today and days without prayer do not break it', () => {
        let s = day(day(day({}, 22, 'a'), 23, 'j'), 25, 'a');
        expect(fullRow(s, D(26))).toBe(1);
        s = day(s, 24, 'x');
        expect(fullRow(s, D(26))).toBe(3);
        expect(fullRow(day(s, 26, 'j'), D(26))).toBe(4);
        expect(fullRow(day(s, 25, ['a', 'a', 'q', 'a', 'a']), D(26))).toBe(0);
    });
    it('sums a month and names the prayer that is missed most', () => {
        let s = {}; for (const n of [1, 2, 3]) s = day(s, n, ['q', 'a', 'j', 'a', n === 1 ? 'q' : 'a']);
        s = day(s, 4, 'j');
        expect(sumOf(s, [1, 2, 3, 4, 5].map(D))).toEqual({ marked: 20, kept: 16, jamaat: 8, missed: 4, full: 1, weak: 'fajr' });
        expect(sumOf({}, [D(1)]).weak).toBeNull();
    });
    it('asks about unmarked prayers only after the journal was begun', () => {
        expect(gaps({}, D(26))).toEqual([]);
        const s = day({}, 25, ['a', 'a', '', 'a', 'a']);
        expect(gaps(s, D(26)).map(g => [g.d.getDate(), g.p])).toEqual([[25, 'asr']]);
    });
    it('old days are dropped but an old missed prayer is still owed', () => {
        const old = new Date(2025, 9, 1, 12), s = setMark(setMark(setMark({}, old, 'fajr', 'q', 1), old, 'isha', 'a', 1), D(26), 'fajr', 'a', at);
        expect(s['2025-10-01']).toEqual({ fajr: ['q', 1] });
    });
});

describe('a day named in a link', () => {
    it.each([['2026-02-31'], ['2026-13-45'], ['0000-00-00'], ['2030-01-01'], ['2026-12-10'], ['xx'], [null]])('%s is not taken', x => expect(dayFromLink(x, '2026-12-10')).toBeNull());
    it('a real past day opens', () => expect(dayFromLink('2026-12-01', '2026-12-10')?.getDate()).toBe(1));
});

describe('the night among the plans of the day', () => {
    const o = { from: 57, isha: 17 * 60 + 39 }, iftar = 15 * 60 + 53;
    it('before Fajr tonight comes before the plans of the coming day', () => {
        const x = nightOrder({ ...o, beforeFajr: true, ahead: true });
        expect(x.witr).toBeLessThan(x.tahajjud); expect(x.tahajjud).toBeLessThan(iftar);
    });
    it('by day it stands first, in the evening last', () => {
        expect(nightOrder({ ...o, beforeFajr: false, ahead: false }).tahajjud).toBeLessThan(0);
        const x = nightOrder({ ...o, beforeFajr: false, ahead: true });
        expect(x.tahajjud).toBeGreaterThan(x.witr); expect(x.witr).toBeGreaterThan(iftar);
    });
});

