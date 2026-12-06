import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadZikr, saveZikr } from './zikr';
import { mergeZikr } from './cloudMerge';
import { CEVSEN_PARTS, CLOSING, cevsenOf, emptyCevsen, khatmsBetween, mergeCevsen, nextPart, parseCevsenSub, perDay, planState, portionOf, readRange, readToday, searchKey, setPlan, toggleCevsen, toggleMark } from './cevsen';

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
        // Read yesterday: today's portion starts after them.
        expect(portionOf(c, 10, day(6))).toEqual({ from: 3, to: 12, read: 0 });
        expect(portionOf(c, 1, day(6))).toEqual({ from: 3, to: 100, read: 0 });
    });
    it('reading today fills today\'s portion; it does not move on', () => {
        let c = readRange(emptyCevsen(), 1, 5, day(4));      // yesterday: 1–5
        expect(portionOf(c, 20, day(5))).toEqual({ from: 6, to: 10, read: 0 });
        c = toggleCevsen(c, 6, day(5));
        expect(portionOf(c, 20, day(5))).toEqual({ from: 6, to: 10, read: 1 });
        c = readRange(c, 6, 10, day(5));
        expect(portionOf(c, 20, day(5))).toEqual({ from: 6, to: 10, read: 5 });
        c = toggleCevsen(c, 11, day(5));                     // read ahead
        expect(portionOf(c, 20, day(5))).toEqual({ from: 6, to: 10, read: 5 });
        // The next day the portion begins where today ended.
        expect(portionOf(c, 20, day(6))).toEqual({ from: 12, to: 16, read: 0 });
        // Taking a section back today puts it back in the portion.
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
        const st = planState(c, d('2026-12-07'))!; // two days on, only day one read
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

describe('a khatm read from a book', () => {
    it('counts one khatm and a hundred sections today, the round untouched, and can be taken back', async () => {
        const { addKhatm, undoKhatm, emptyCevsen, toggleCevsen, readToday } = await import('./cevsen');
        const now = new Date(2026, 11, 6, 10);
        const start = toggleCevsen(emptyCevsen(), 1, now);
        const a = addKhatm(start, now);
        expect(a.khatms).toEqual(['2026-12-06']);
        expect(readToday(a, now)).toBe(101);
        expect(a.parts).toEqual([1]);
        const b = undoKhatm(a, now);
        expect(b.khatms).toEqual([]);
        expect(readToday(b, now)).toBe(1);
        expect(undoKhatm(b, now)).toBe(b);
    });
});
