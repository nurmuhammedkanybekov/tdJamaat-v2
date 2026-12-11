import { describe, expect, it } from 'vitest';
import { PLANS, ITEMS, LEVELS, WHOLE, addAmount, paceOf, currentChallenge, doneOf, linesOf, monthSpan, normalizeProgress, normalizeTargets, overall, targetOf, toggleDay, todayPlan, setFullDay, fullStreak } from './challenges';
import type { Level, Progress } from './challenges';

describe('month challenges', () => {
    it('has every deed of the three months at three levels, harder above', () => {
        for (const m of [7, 8, 9] as const) {
            for (const [key, g, s, b] of PLANS[m]) {
                expect(ITEMS[key]).toBeTruthy();
                if (g !== WHOLE) expect(g >= s && s >= b).toBe(true);
            }
        }
        expect(PLANS[7]).toHaveLength(11);
        expect(PLANS[8]).toHaveLength(11);
        expect(PLANS[9]).toHaveLength(10);
    });
    it('tarawih is the whole of Ramadan at every level', () => {
        for (const l of LEVELS) {
            expect(targetOf(9, l, 'tarawih', 30)).toBe(30);
            expect(targetOf(9, l, 'tarawih', 29)).toBe(29);
        }
    });
    it('a captain\'s change wins over the level', () => {
        expect(targetOf(7, 'gold', 'quran', 30)).toBe(3);
        expect(targetOf(7, 'gold', 'quran', 30, { quran: 1 })).toBe(1);
        expect(targetOf(7, 'bronze', 'risale', 30)).toBe(50);
    });
    it('finds Rajab, Sha\'ban and Ramadan 1448', () => {
        const r = monthSpan(1448, 7, 0, new Date(2026, 11, 4))!;
        expect(r.start.toDateString()).toBe(new Date(2026, 11, 10).toDateString());
        expect([29, 30]).toContain(r.days);
        const s = monthSpan(1448, 8, 0, new Date(2026, 11, 4))!;
        expect(s.start.toDateString()).toBe(new Date(2027, 0, 9).toDateString());
        const ram = monthSpan(1448, 9, 0, new Date(2026, 11, 4))!;
        expect(ram.start.toDateString()).toBe(new Date(2027, 1, 8).toDateString());
        expect(ram.end.getTime()).toBeLessThan(new Date(2027, 2, 9).getTime());
    });
    it('shows Rajab coming during Jumada al-Akhira, and the month itself within it', () => {
        const soon = currentChallenge(new Date(2026, 11, 4, 12))!;
        expect(soon.state).toBe('soon');
        expect(soon.span.month).toBe(7);
        expect(soon.daysLeft).toBe(6);
        const now = currentChallenge(new Date(2026, 11, 12, 12))!;
        expect(now.state).toBe('now');
        expect(now.day).toBe(3);
        expect(currentChallenge(new Date(2027, 2, 20, 12))).toBeNull();
    });
    it('counts days by hand and by the app together, once each', () => {
        let p = normalizeProgress({ auto: { d: { fast: [1, 2] } } });
        p = toggleDay(p, 'fast', 2);
        expect(doneOf('fast', p)).toBe(2);
        p = toggleDay(p, 'fast', 5);
        expect(doneOf('fast', p)).toBe(3);
        p = toggleDay(p, 'fast', 5);
        expect(doneOf('fast', p)).toBe(2);
        // the app's own day is not taken back by hand
        expect(toggleDay(p, 'fast', 1)).toBe(p);
    });
    it('counts the Qur\'an in juz from pages', () => {
        let p = normalizeProgress({ auto: { n: { quran: 25 } } });
        p = addAmount(p, 'quran', 20);
        expect(doneOf('quran', p)).toBe(2.3);
        expect(doneOf('quran', addAmount(p, 'quran', -1000))).toBe(1.3);
    });
    it('makes one number of the month', () => {
        const p = normalizeProgress({ d: { fast: [1, 2, 3, 4, 5, 6, 7], istighfar: Array.from({ length: 30 }, (_, i) => i + 1) } });
        const lines = linesOf({ level: 'gold', targets: {}, progress: p }, { month: 7, days: 30 });
        expect(lines.find(l => l.def.key === 'fast')!.pct).toBe(100);
        expect(lines.find(l => l.def.key === 'istighfar')!.pct).toBe(100);
        expect(overall(lines)).toBe(Math.round(200 / 11));
    });
    it('cleans what comes from outside', () => {
        expect(normalizeProgress({ d: { fast: [1, 99, 'x', 2.5, 3], nope: [1] }, n: { risale: -4, quran: 1e9 } })).toEqual({ u: 2, d: { fast: [1, 3] }, n: { risale: 0, quran: 100000 }, auto: { d: {}, n: {} } });
        expect(normalizeTargets({ quran: 2, x: 3, risale: -1, fast: 2.6 })).toEqual({ quran: 2, fast: 3 });
    });
});

import { markable, resultOf, setTotal } from './challenges';
describe('month challenge corrections', () => {
    it('sets an exact total around what the app counted', () => {
        const p = normalizeProgress({ auto: { n: { quran: 30 } } });
        expect(doneOf('quran', setTotal(p, 'quran', 50))).toBe(2.5);
        expect(setTotal(p, 'quran', 10).n?.quran).toBe(0);
        expect(doneOf('risale', setTotal(p, 'risale', 37))).toBe(37);
    });
    it('only the days gone and today can be marked', () => {
        expect(markable(3, 5)).toBe(true);
        expect(markable(5, 5)).toBe(true);
        expect(markable(6, 5)).toBe(false);
        expect(markable(0, 5)).toBe(false);
    });
    it('gives a month\'s result', () => {
        const p = normalizeProgress({ d: { fast: [1, 2, 3, 4, 5, 6, 7] } });
        expect(resultOf({ level: 'gold', targets: {}, progress: p }, { month: 7, days: 30 })).toEqual({ pct: 9, full: 1, of: 11 });
    });
});

describe('todayPlan', () => {
    const span = { month: 7 as const, days: 30 };
    const none = { said: {}, pages: 0, sections: 0, added: {} };
    const gold = (progress: Progress = {}) => ({ level: 'gold' as Level, targets: {}, progress });
    it('spreads what is left over the days left, today included', () => {
        const steps = todayPlan(gold(), span, 21, none); // 10 days left
        const q = steps.find(s => s.key === 'quran')!; // 3 juz = 60 pages
        expect(q.need).toBe(6);
        const r = steps.find(s => s.key === 'risale')!; // 150 pages
        expect(r.need).toBe(15);
    });
    it('far behind on the last day, a day asks at most three days\' share', () => {
        const steps = todayPlan(gold(), span, 30, none);
        expect(steps.find(s => s.key === 'quran')!.need).toBe(6); // not 60
        expect(steps.find(s => s.key === 'cevsen')!.need).toBe(42); // 400 sections: 14 a day, not 400
    });
    it('reading today fills the share instead of shrinking it', () => {
        const before = todayPlan(gold(), span, 21, none).find(s => s.key === 'quran')!;
        const after = todayPlan(gold({ auto: { n: { quran: 4 } } }), span, 21, { ...none, pages: 4 }).find(s => s.key === 'quran')!;
        expect(after.need).toBe(before.need);
        expect(after.got).toBe(4);
        expect(after.done).toBe(false);
    });
    it('a fast is a must when the days left are just enough', () => {
        const fasts = [1, 2, 3, 4];
        const steps = todayPlan(gold({ d: { fast: fasts } }), span, 28, none); // 3 left needed, 3 days left
        expect(steps.find(s => s.key === 'fast')).toMatchObject({ must: true, done: false });
    });
    it('no fast is asked on a day the pace is kept', () => {
        const steps = todayPlan(gold({ d: { fast: [1, 2, 3, 4, 5] } }), span, 10, none);
        expect(steps.find(s => s.key === 'fast')).toBeUndefined();
    });
    it('the day dhikr counts from the counter, and a goal reached drops out', () => {
        const steps = todayPlan(gold({ n: { risale: 150 } }), span, 5, { ...none, said: { istighfar: 40 } });
        expect(steps.find(s => s.key === 'istighfar')).toMatchObject({ need: 100, got: 40, done: false });
        expect(steps.find(s => s.key === 'risale')).toBeUndefined();
    });
    it('steps done today come last', () => {
        const steps = todayPlan(gold(), span, 5, { ...none, said: { istighfar: 100 } });
        expect(steps[steps.length - 1].done).toBe(true);
    });
});

describe('the month as a game: full days and the streak', () => {
    it('a full day is kept and merged; the streak counts back from today or yesterday', () => {
        let p: Progress = {};
        p = setFullDay(p, 3, true); p = setFullDay(p, 4, true); p = setFullDay(p, 5, true);
        expect(fullStreak(p, 5)).toBe(3);
        expect(fullStreak(p, 6)).toBe(3); // today still open
        expect(fullStreak(p, 7)).toBe(0);
        expect(normalizeProgress(JSON.parse(JSON.stringify(p))).full).toEqual([3, 4, 5]);
        expect(setFullDay(p, 4, false).full).toEqual([3, 5]);
    });
});

describe('joining late', () => {
    const span = { month: 7 as const, days: 30 };
    const none = { said: {}, pages: 0, sections: 0, added: {} };
    it('fits the goals to the days left and counts only from the day of joining', () => {
        const c = { level: 'gold' as Level, targets: {}, progress: { from: 16, d: { fast: [3, 16] } } };
        const l = linesOf(c, span, 16);
        expect(l.find(x => x.def.key === 'fast')).toMatchObject({ target: 4, done: 1 }); // 7 fasts in 30 days → 4 in 15
        expect(l.find(x => x.def.key === 'quran')!.target).toBe(2); // 3 juz → 2 (1.5 rounded)
        expect(l.find(x => x.def.key === 'istighfar')!.target).toBe(100); // the daily number stays
        expect(paceOf(c.progress, 16, 30)).toBe(7); // the first of fifteen days
        expect(todayPlan(c, span, 15, none)).toEqual([]); // before joining: nothing asked
    });
    it('a captain\'s own number is kept as given', () => {
        const c = { level: 'gold' as Level, targets: { fast: 7 }, progress: { from: 16 } };
        expect(linesOf(c, span, 16).find(x => x.def.key === 'fast')!.target).toBe(7);
    });
});

describe('the Jawshan in sections', () => {
    it('every section read counts, to a tenth of a khatm', () => {
        const c = { level: 'gold' as Level, targets: {}, progress: { auto: { n: { cevsen: 35 } }, n: { cevsen: 10 } } };
        const l = linesOf(c, { month: 7, days: 30 }).find(x => x.def.key === 'cevsen')!;
        expect(l.done).toBe(0.5);
        expect(l.pct).toBeCloseTo(11.25);
    });
});

describe('amounts written by hand today', () => {
    it('setting today\'s number moves the month by the difference, and other devices see it', async () => {
        const { setHand, handOn, mergeProgress, normalizeProgress, rawOf } = await import('./challenges');
        let p = setHand({}, 2, 'risale', 12);
        p = setHand(p, 2, 'risale', 20); // wrote more later
        expect(rawOf('risale', p)).toBe(20);
        expect(handOn(p, 2)).toEqual({ risale: 20 });
        expect(handOn(p, 3)).toEqual({});
        const back = normalizeProgress(JSON.parse(JSON.stringify(p)));
        expect(back.hand).toEqual({ day: 2, n: { risale: 20 } });
        const next = setHand(back, 3, 'risale', 5); // a new day starts from nothing
        expect(rawOf('risale', next)).toBe(25);
        expect(mergeProgress(p, next).hand).toEqual({ day: 3, n: { risale: 5 } });
    });
});

describe('beyond the goal', () => {
    it('a deed whose goal was met before today still shows what is done today', () => {
        const span = { month: 7 as const, days: 30 };
        const c = { level: 'bronze' as Level, targets: {}, progress: { n: { risale: 58 } } }; // 50 pages was the goal
        const none = { said: {}, pages: 0, sections: 0, added: {} };
        expect(todayPlan(c, span, 10, none).find(s => s.key === 'risale')).toBeUndefined();
        expect(todayPlan(c, span, 10, { ...none, added: { risale: 8 } }).find(s => s.key === 'risale')).toMatchObject({ done: true, got: 8 });
    });
});

describe('the Jawshan unit', () => {
    it('a khatm written by hand before sections is read as a hundred sections, once', () => {
        const old = normalizeProgress({ n: { cevsen: 2 } });
        expect(old.n?.cevsen).toBe(200);
        expect(normalizeProgress(JSON.parse(JSON.stringify(old))).n?.cevsen).toBe(200);
        expect(normalizeProgress({ u: 2, n: { cevsen: 7 } }).n?.cevsen).toBe(7);
    });
});

describe('more than planned', () => {
    it('dhikr said past the day\'s number shows as said, pages past the share as read', () => {
        const span = { month: 7 as const, days: 30 };
        const c = { level: 'bronze' as Level, targets: {}, progress: {} };
        const steps = todayPlan(c, span, 2, { said: { istighfar: 100, salawat: 20 }, pages: 9, sections: 0, added: {} });
        expect(steps.find(s => s.key === 'istighfar')).toMatchObject({ need: 33, got: 100, done: true });
        expect(steps.find(s => s.key === 'salawat')).toMatchObject({ need: 33, got: 20, done: false });
        expect(steps.find(s => s.key === 'quran')).toMatchObject({ got: 9, done: true });
    });
});
