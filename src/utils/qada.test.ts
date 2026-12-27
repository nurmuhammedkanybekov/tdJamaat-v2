import { describe, expect, it } from 'vitest';
import { cleanQada, closedNow, closedTimes, daysToFinish, estimate, mergeQada, missedOne, prayed, prayedDay, qadaView, realPace, roadOf, setLeft } from './qada';
import { mergeZikr } from './cloudMerge';
import { CITIES } from './prayer';

const now = new Date(2026, 11, 26, 13);
const ten = { fajr: 10, dhuhr: 10, asr: 10, maghrib: 10, isha: 10, witr: 10 };
const start = () => setLeft(cleanQada(null), ten, now.getTime());
const other = (s: ReturnType<typeof start>, id: string) => ({ ...s, done: Object.fromEntries(Object.values(s.done).map(v => [id, v])) });

describe('missed prayers', () => {
    it('one prayed is one fewer, and never below none', () => {
        let s = prayed(start(), 'fajr', 3, now);
        expect(qadaView(s, now)).toMatchObject({ left: 57, done: 3, today: 3, total: 60 });
        s = prayed(s, 'fajr', 50, now);
        expect(qadaView(s, now).rows[0]).toEqual({ p: 'fajr', left: 0, done: 10, today: 10 });
        expect(prayed(s, 'fajr', 1, now)).toBe(s);
    });
    it('only what was prayed today can be taken back', () => {
        const s = prayed(start(), 'asr', 2, new Date(2026, 11, 25, 13));
        expect(prayed(s, 'asr', -1, now)).toBe(s);
        expect(qadaView(prayed(prayed(s, 'asr', 1, now), 'asr', -5, now), now).left).toBe(58);
    });
    it('a whole day is one of each', () => {
        expect(qadaView(prayedDay(start(), now), now)).toMatchObject({ left: 54, today: 6, most: 9 });
        const noWitr = { ...start(), witr: { on: false, at: 1 } };
        expect(qadaView(prayedDay(noWitr, now), now)).toMatchObject({ left: 45, today: 5 });
    });
    it('a new count keeps the history', () => {
        const s = setLeft(prayed(start(), 'fajr', 4, now), { fajr: 100 });
        expect(qadaView(s, now).rows[0]).toMatchObject({ left: 100, done: 4 });
        expect(qadaView(s, now).rows[1].left).toBe(10);
        expect(qadaView(setLeft(missedOne(cleanQada(null), 'isha', 3, now), { isha: 0 }, now.getTime()), now).left).toBe(0);
    });
    it('two devices are added together, the same device is not doubled', () => {
        const base = start(), a = prayed(base, 'fajr', 2, now), b = other(prayed(base, 'fajr', 3, now), 'laptop');
        expect(qadaView(mergeQada(a, b), now).rows[0].left).toBe(5);
        expect(mergeQada(mergeQada(a, b), b)).toEqual(mergeQada(a, b));
        expect(mergeQada(a, b)).toEqual(mergeQada(b, a));
        expect(qadaView(cleanQada(mergeZikr({ qada: a }, { qada: b }).qada), now).rows[0].left).toBe(5);
    });
    it('the estimate is rounded up and leaves out the days when there is no prayer', () => {
        expect(estimate(1, 0)).toBe(366);
        expect(estimate(0, 1)).toBe(31);
        expect(estimate(1, 0, 6)).toBe(294);
        expect(estimate(0, 0)).toBe(0);
        expect(daysToFinish(qadaView(start(), now), 3)).toBe(4);
    });
    it('knows the three times without qada', () => {
        const city = CITIES[0], [rise, noon, set] = closedTimes(city, now);
        expect(closedNow(city, new Date(rise.from.getTime() + 60000))?.k).toBe('sunrise');
        expect(closedNow(city, rise.to)).toBeNull();
        expect(closedNow(city, new Date(noon.to.getTime() - 60000))?.k).toBe('zenith');
        expect(closedNow(city, new Date(set.to.getTime() - 60000))?.k).toBe('sunset');
        expect(closedNow(city, set.to)).toBeNull();
    });
    it('the road is cut into days when it is short and months when it is long', () => {
        expect(roadOf(qadaView(prayed(start(), 'fajr', 8, now), now))).toEqual({ unit: 'day', size: 6, all: 10, full: 1, part: 2 / 6, toNext: 4 });
        const long = setLeft(cleanQada(null), { fajr: 400, dhuhr: 400, asr: 400, maghrib: 400, isha: 400, witr: 400 }, 1);
        expect(roadOf(qadaView(prayed(long, 'asr', 200, now), now))).toMatchObject({ unit: 'month', all: 14, full: 1, toNext: 160 });
        let all = start(); for (let i = 0; i < 10; i++) all = prayedDay(all, now);
        expect(roadOf(qadaView(all, now))).toMatchObject({ all: 10, full: 10, toNext: 0 });
    });
    it('yesterday can be marked today', () => {
        const y = new Date(2026, 11, 25, 12), s = prayed(start(), 'isha', 2, y);
        expect([qadaView(s, now).today, qadaView(s, y).today, qadaView(s, now).left]).toEqual([0, 2, 58]);
    });
    it('the real pace needs a few days and does not punish a day that has just begun', () => {
        let s = start();
        for (let i = 1; i <= 6; i++) s = prayed(s, 'fajr', 1, new Date(2026, 11, 26 - i, 12));
        expect(realPace(s, now)).toBe(1);
        expect(realPace(prayed(start(), 'fajr', 5, now), now)).toBe(0);
    });
    it('broken data does not break the page', () => {
        expect(qadaView(cleanQada({ base: { n: { fajr: 'x', asr: -4 } }, done: [1], missed: { d: { bad: { fajr: [1, 0] } } } })).left).toBe(0);
    });
});
