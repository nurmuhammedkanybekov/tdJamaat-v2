import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadZikr, saveZikr } from './zikr';
import { mergeZikr } from './cloudMerge';
import { CEVSEN_PARTS, CLOSING, cevsenOf, emptyCevsen, khatmsBetween, markRead, mergeCevsen, readCount, readOn, timesRead, unmarkRead, nextPart, parseCevsenSub, perDay, planState, portionOf, readRange, readToday, searchKey, setPlan, toggleCevsen, toggleMark } from './cevsen';

const day = (d: number) => new Date(2026, 11, d, 12);

describe('Jawshan', () => {
    it('marks sections in turn and counts the day', () => {
        let c = emptyCevsen();
        expect(nextPart(c)).toBe(1);
        c = toggleCevsen(c, 1, day(5)); c = toggleCevsen(c, 2, day(5));
        expect(c.parts).toEqual([1, 2]);
        expect(nextPart(c)).toBe(3);
        expect(readToday(c, day(5))).toBe(2);
    });
    it('a section taken back comes off the day', () => {
        let c = toggleCevsen(emptyCevsen(), 4, day(5));
        c = toggleCevsen(c, 4, day(5));
        expect(c.parts).toEqual([]);
        expect(readToday(c, day(5))).toBe(0);
    });
    it('the hundredth section closes the khatm and opens a new round', () => {
        let c = emptyCevsen();
        for (let i = 1; i <= CEVSEN_PARTS; i++) c = toggleCevsen(c, i, day(i <= 50 ? 5 : 6));
        expect(c.parts).toEqual([]);
        expect(c.khatms).toEqual(['2026-12-06']);
        expect(nextPart(c)).toBe(1);
        expect(khatmsBetween(c, day(1), day(31))).toBe(1);
        expect(khatmsBetween(c, day(6), day(6))).toBe(0.5);
    });
    it('ignores what is not a section', () => {
        const c = toggleCevsen(emptyCevsen(), 0, day(5));
        expect(toggleCevsen(c, 101, day(5))).toEqual(c);
        expect(cevsenOf({ cevsen: { parts: [3, 3, 200, 'x'], log: { bad: 2, '2026-12-05': 1 }, khatms: [5] } })).toEqual({ parts: [3], log: { '2026-12-05': 1 }, khatms: [], marks: [] });
    });
    it('two devices: the round further on is kept, days take the larger count', () => {
        const a = { parts: [1, 2, 3], log: { '2026-12-05': 3 }, khatms: [] };
        const b = { parts: [1], log: { '2026-12-05': 1, '2026-12-04': 2 }, khatms: [] };
        expect(mergeCevsen(a, b)).toEqual({ parts: [1, 2, 3], log: { '2026-12-05': 3, '2026-12-04': 2 }, khatms: [], marks: [] });
        const done = { parts: [], log: {}, khatms: ['2026-12-01'] };
        expect(mergeCevsen(a, done).khatms).toEqual(['2026-12-01']);
        expect(mergeCevsen(a, done).parts).toEqual([]);
    });
    it('the day\'s portion follows the pace and the place reached', () => {
        expect(perDay(10)).toBe(10);
        expect(perDay(3)).toBe(34);
        expect(perDay(1)).toBe(100);
        const c = toggleCevsen(toggleCevsen(emptyCevsen(), 1, day(5)), 2, day(5));
        expect(portionOf(c, 10, day(6))).toEqual({ from: 3, to: 12, read: 0 });
        expect(portionOf(c, 1, day(6))).toEqual({ from: 3, to: 100, read: 0 });
    });
    it('reading today fills today\'s portion; it does not move on', () => {
        let c = readRange(emptyCevsen(), 1, 5, day(4));
        expect(portionOf(c, 20, day(5))).toEqual({ from: 6, to: 10, read: 0 });
        c = toggleCevsen(c, 6, day(5));
        expect(portionOf(c, 20, day(5))).toEqual({ from: 6, to: 10, read: 1 });
        c = readRange(c, 6, 10, day(5));
        expect(portionOf(c, 20, day(5))).toEqual({ from: 6, to: 10, read: 5 });
        c = toggleCevsen(c, 11, day(5));
        expect(portionOf(c, 20, day(5))).toEqual({ from: 6, to: 10, read: 5 });
        expect(portionOf(c, 20, day(6))).toEqual({ from: 12, to: 16, read: 0 });
        c = toggleCevsen(c, 7, day(5));
        expect(portionOf(c, 20, day(5))).toEqual({ from: 6, to: 10, read: 4 });
    });
    it('a run read at once marks only what was unread', () => {
        let c = toggleCevsen(emptyCevsen(), 12, day(5));
        c = readRange(c, 11, 20, day(5));
        expect(c.parts).toEqual([11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
        expect(readToday(c, day(5))).toBe(10);
        expect(readRange(c, 95, CLOSING, day(5)).parts).toContain(100);
    });
    it('the whole round read closes the khatm', () => {
        const c = readRange(emptyCevsen(), 1, CEVSEN_PARTS, day(5));
        expect(c.khatms).toEqual(['2026-12-05']);
        expect(c.parts).toEqual([]);
    });
    it('names are found whatever their marks', () => {
        expect(searchKey('Yâ Rahîm')).toBe('ya rahim');
        expect(searchKey('Yâ ‘Uddetî ‘inde şiddeti')).toBe('ya uddeti inde siddeti');
        expect(searchKey('Gıyâsî')).toBe('giyasi');
        expect(searchKey('mine’n-nâr')).toBe('minennar');
    });
    it('bookmarks come and go, and the closing prayer can be one', () => {
        let c = toggleMark(emptyCevsen(), 40);
        c = toggleMark(c, CLOSING);
        expect(c.marks).toEqual([40, CLOSING]);
        expect(toggleMark(c, 40).marks).toEqual([CLOSING]);
        expect(toggleMark(c, 0)).toEqual(c);
    });
    it('reads its address', () => {
        expect(parseCevsenSub(null, 10)).toBeNull();
        expect(parseCevsenSub('14-23', 10)).toEqual({ from: 14, to: 23 });
        expect(parseCevsenSub('23-14', 10)).toEqual({ from: 23, to: 23 });
        expect(parseCevsenSub('24', 10)).toEqual({ from: 24, to: 33 });
        expect(parseCevsenSub('95', 10)).toEqual({ from: 95, to: 100 });
        expect(parseCevsenSub('101', 10)).toEqual({ from: CLOSING, to: CLOSING });
        expect(parseCevsenSub('x', 10)).toBeNull();
        expect(parseCevsenSub('0', 10)).toBeNull();
    });
    describe('kept with the zikr counts', () => {
        const mem = new Map<string, string>();
        beforeEach(() => { (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, v); }, removeItem: (k: string) => { mem.delete(k); } }; });
        afterEach(() => { mem.clear(); delete (globalThis as { localStorage?: unknown }).localStorage; });
        it('survives saving and loading again', () => {
            const c = toggleMark(toggleCevsen(emptyCevsen(), 1, day(5)), 7);
            saveZikr({ ...loadZikr(), cevsen: c });
            expect(cevsenOf(loadZikr())).toEqual(c);
        });
        it('survives the merge of two devices', () => {
            const c = toggleCevsen(emptyCevsen(), 1, day(5));
            expect(cevsenOf(mergeZikr({ days: {}, cevsen: c }, { days: {} }) as { cevsen?: unknown })).toEqual(c);
        });
    });
});

describe('the Jawshan khatm plan', () => {
    const d = (s: string) => new Date(`${s}T12:00:00`);
    it('no plan until one is chosen', () => {
        expect(planState(emptyCevsen(), d('2026-12-05'))).toBeNull();
    });
    it('a plan of 10 days asks 10 sections a day, from the first unread', () => {
        const c = setPlan(emptyCevsen(), 10, d('2026-12-05'));
        const st = planState(c, d('2026-12-05'))!;
        expect(st.perDay).toBe(10);
        expect(st.portion).toMatchObject({ from: 1, to: 10, read: 0 });
        expect(st.daysLeft).toBe(10);
    });
    it('reading today fills the portion, it does not move', () => {
        let c = setPlan(emptyCevsen(), 10, d('2026-12-05'));
        c = readRange(c, 1, 4, d('2026-12-05'));
        const st = planState(c, d('2026-12-05'))!;
        expect(st.portion).toMatchObject({ from: 1, to: 10, read: 4 });
    });
    it('a day missed: the rest is spread over the days left, and it says behind', () => {
        let c = setPlan(emptyCevsen(), 10, d('2026-12-05'));
        c = readRange(c, 1, 10, d('2026-12-05'));
        const st = planState(c, d('2026-12-07'))!;
        expect(st.gap).toBe(-10);
        expect(st.perDay).toBe(Math.ceil(90 / 8));
    });
    it('the plan knows its khatm is done', () => {
        let c = setPlan(emptyCevsen(), 1, d('2026-12-05'));
        c = readRange(c, 1, 100, d('2026-12-05'));
        expect(planState(c, d('2026-12-05'))!.done).toBe(true);
    });
    it('the newer choice wins between devices, a plan taken off included', () => {
        const a = setPlan(emptyCevsen(), 10, new Date(1000));
        const b = setPlan(a, 0, new Date(2000));
        expect(mergeCevsen(a, b).plan).toBeNull();
        expect(mergeCevsen(b, a).plan).toBeNull();
        expect(cevsenOf({ cevsen: a } as never).plan?.days).toBe(10);
    });
});

describe('each section counted on its own', () => {
    it('counts the days a section was read, made-up days too, once a day however it is marked', async () => {
        const { emptyCevsen, toggleRead, toggleCevsen, readRange, timesRead, readOn, readToday } = await import('./cevsen');
        const d1 = new Date(2026, 11, 4, 9), d2 = new Date(2026, 11, 5, 9), d3 = new Date(2026, 11, 6, 9);
        let c = emptyCevsen();
        c = toggleRead(c, 20, '2026-12-04', d1);
        c = toggleRead(c, 20, '2026-12-06', d3);
        c = toggleRead(c, 20, '2026-12-05', d3);
        expect(timesRead(c, 20)).toBe(3);
        c = toggleCevsen(c, 20, d3);
        expect(readToday(c, d3)).toBe(1);
        expect(timesRead(c, 20)).toBe(3);
        const d4 = new Date(2026, 11, 7, 9);
        c = readRange(c, 20, 22, d4);
        expect([20, 21, 22].every(n => readOn(c, n, '2026-12-07'))).toBe(true);
        expect(timesRead(c, 20)).toBe(4);
        expect(readToday(c, d4)).toBe(3);
        c = toggleRead(c, 20, '2026-12-07', d4);
        expect(timesRead(c, 20)).toBe(3);
        expect(readToday(c, d4)).toBe(2);
        void d2;
    });
    it('parses and writes a share of sections', async () => {
        const { parseSections, sectionsLabel } = await import('./cevsen');
        expect(parseSections('20-22, 35 101 0 300')).toEqual([20, 21, 22, 35, 101]);
        expect(parseSections('22–20')).toEqual([20, 21, 22]);
        expect(sectionsLabel([20, 21, 22, 35, 101])).toBe('20–22, 35, 101');
    });
    it('two devices: each day the list changed last wins; the later choice of sections', async () => {
        const { mergeCevsen, emptyCevsen, toggleRead, setMine, timesRead } = await import('./cevsen');
        const base = toggleRead(emptyCevsen(), 20, '2026-12-06', new Date(1000));
        const phone = toggleRead(base, 20, '2026-12-06', new Date(3000));
        const laptop = setMine(base, [20, 21, 22], new Date(2000));
        const m = mergeCevsen(phone, laptop);
        expect(timesRead(m, 20)).toBe(0);
        expect(m.mine).toEqual([20, 21, 22]);
    });
});

describe('the share: the same sections every day, for a number of days', () => {
    const at = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
    it('begun three days ago, those days filled in at once; today still open', async () => {
        const { emptyCevsen, setMine, fillShare, shareState, timesRead } = await import('./cevsen');
        let c = setMine(emptyCevsen(), [20, 21, 22], at('2026-12-06'), { from: '2026-12-03', days: 40 });
        c = fillShare(c, '2026-12-03', '2026-12-05', at('2026-12-06'));
        const s = shareState(c, '2026-12-06')!;
        expect(s.day).toBe(4);
        expect(s.full).toBe(3);
        expect(s.missed).toBe(0);
        expect(s.end).toBe('2027-01-11');
        expect(s.grid).toHaveLength(40);
        expect(s.grid[3]).toMatchObject({ k: '2026-12-06', state: 'open', today: true });
        expect(timesRead(c, 21)).toBe(3);
    });
    it('a day tapped is the whole share; a part read day counts as missed once it is gone', async () => {
        const { emptyCevsen, setMine, setShareDay, toggleRead, shareState } = await import('./cevsen');
        let c = setMine(emptyCevsen(), [5, 6], at('2026-12-01'), { from: '2026-12-01', days: 7 });
        c = setShareDay(c, '2026-12-01', true, at('2026-12-03'));
        c = toggleRead(c, 5, '2026-12-02', at('2026-12-03'));
        const s = shareState(c, '2026-12-03')!;
        expect(s.grid.map(d => d.state)).toEqual(['full', 'part', 'open', 'soon', 'soon', 'soon', 'soon']);
        expect(s.missed).toBe(1);
        const off = setShareDay(c, '2026-12-01', false, at('2026-12-03'));
        expect(shareState(off, '2026-12-03')!.grid[0].state).toBe('miss');
    });
    it('finished when the days are over; no end shows the last days', async () => {
        const { emptyCevsen, setMine, shareState } = await import('./cevsen');
        const c = setMine(emptyCevsen(), [1], at('2026-11-01'), { from: '2026-11-01', days: 7 });
        expect(shareState(c, '2026-11-08')!.finished).toBe(true);
        const open = setMine(emptyCevsen(), [1], at('2026-01-01'), { from: '2026-01-01', days: null });
        const s = shareState(open, '2026-12-06')!;
        expect(s.finished).toBe(false);
        expect(s.grid).toHaveLength(70);
        expect(s.grid[69].today).toBe(true);
    });
    it('a share set before days could be given counts from the day it was chosen; changing it keeps the readings', async () => {
        const { emptyCevsen, setMine, toggleRead, shareOf, timesRead } = await import('./cevsen');
        let c = setMine(emptyCevsen(), [20], at('2026-12-02'));
        expect(shareOf(c)).toEqual({ from: '2026-12-02', days: null });
        c = toggleRead(c, 20, '2026-12-02', at('2026-12-02'));
        c = setMine(c, [20, 21], at('2026-12-04'), { from: '2026-12-02', days: 40 });
        expect(timesRead(c, 20)).toBe(1);
        expect(shareOf(c)).toEqual({ from: '2026-12-02', days: 40 });
        c = setMine(c, [20], at('2026-12-05'));
        expect(shareOf(c)?.days).toBe(40);
    });
});

describe('reading a section again', () => {
    const at = new Date(2026, 11, 20, 10);
    const next = new Date(2026, 11, 21, 10);
    it('counts each reading and moves the round only once', () => {
        let c = markRead(emptyCevsen(), 5, at);
        c = markRead(c, 5, at);
        expect(c.parts).toEqual([5]);
        expect(readCount(c, 5, '2026-12-20')).toBe(2);
        expect(c.log['2026-12-20']).toBe(2);
        expect(timesRead(c, 5)).toBe(2);
        c = markRead(c, 5, next);
        expect(timesRead(c, 5)).toBe(3);
        expect(c.parts).toEqual([5]);
    });
    it('undo removes one reading and leaves earlier days alone', () => {
        let c = markRead(emptyCevsen(), 7, at);
        c = markRead(c, 7, next);
        c = unmarkRead(c, 7, next);
        expect(c.parts).toEqual([7]);
        expect(c.log['2026-12-20']).toBe(1);
        expect(c.log['2026-12-21']).toBeUndefined();
        expect(unmarkRead(c, 7, next)).toBe(c);
    });
    it('undo on the same day takes the section out of the round', () => {
        let c = markRead(emptyCevsen(), 3, at);
        c = unmarkRead(c, 3, at);
        expect(c.parts).toEqual([]);
        expect(c.log).toEqual({});
    });
    it('finishing the hundredth section closes a khatm', () => {
        let c = emptyCevsen();
        for (let n = 1; n <= 100; n++) c = markRead(c, n, at);
        expect(c.khatms).toEqual(['2026-12-20']);
        expect(c.parts).toEqual([]);
        c = markRead(c, 1, next);
        expect(c.parts).toEqual([1]);
    });
    it('keeps repeated readings through clean and merge', () => {
        const c = markRead(markRead(emptyCevsen(), 9, at), 9, at);
        const plain = { ...c, readsAt: undefined };
        expect(mergeCevsen(plain, { ...emptyCevsen(), reads: { '2026-12-20': [9] } }).reads?.['2026-12-20']).toEqual([9, 9]);
    });
    it('sections of my own share stay out of the round', () => {
        const c = markRead(emptyCevsen(), 12, at, false);
        expect(c.parts).toEqual([]);
        expect(readOn(c, 12, '2026-12-20')).toBe(true);
    });
});
