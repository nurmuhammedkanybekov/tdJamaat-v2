import { describe, expect, it } from 'vitest';
import { emptyCevsen, markRead, mergeCevsen, unmarkRead } from './cevsen';
import { cevsenGain } from './did';

describe('undoing the last section of a khatm', () => {
    const now = new Date(2026, 11, 23, 14);
    const close = () => { let c = { ...emptyCevsen(), parts: Array.from({ length: 98 }, (_, i) => i + 1) }; c = markRead(c, 99, now); return { before: c, done: markRead(c, 100, now) }; };
    it('opens the khatm again as it was', () => {
        const { before, done } = close();
        expect(done.khatms).toHaveLength(1);
        const back = unmarkRead(done, 100, now);
        expect(back.khatms).toHaveLength(0);
        expect(back.parts).toEqual(before.parts);
        expect(back.day).toEqual(before.day);
        expect(Object.values(cevsenGain(done, back, now))).toEqual([-1]);
    });
    it('leaves the khatm alone once a new round has begun', () => {
        const next = markRead(close().done, 1, now);
        expect(unmarkRead(next, 100, now).khatms).toHaveLength(1);
    });
});

describe('what was undone stays undone after a sync', () => {
    const at = (h: number, m = 0) => new Date(2026, 11, 23, h, m);
    const three = () => [1, 2, 3].reduce((c, n) => markRead(c, n, at(10, n)), emptyCevsen());
    it('does not bring back a section from the cloud, from either side', () => {
        const cloud = three(), local = unmarkRead(cloud, 3, at(11));
        for (const m of [mergeCevsen(local, cloud), mergeCevsen(cloud, local)]) {
            expect(m.parts).toEqual([1, 2]);
            expect(Object.values(m.log)).toEqual([2]);
            expect(m.day?.parts).toEqual([1, 2]);
            expect(cevsenGain(local, m)).toEqual({});
        }
    });
    it('keeps a section that was read again after the undo', () => {
        const cloud = three(), local = markRead(unmarkRead(cloud, 3, at(11)), 3, at(12));
        expect(mergeCevsen(local, cloud).parts).toEqual([1, 2, 3]);
        expect(mergeCevsen(unmarkRead(cloud, 3, at(11)), local).parts).toEqual([1, 2, 3]);
    });
    it('adds up sections read on two devices', () => {
        const phone = markRead(three(), 4, at(12)), ipad = markRead(three(), 7, at(13));
        expect(mergeCevsen(phone, ipad).parts).toEqual([1, 2, 3, 4, 7]);
    });
    it('does not bring back a khatm that was taken back, and keeps one that was closed again', () => {
        const near = { ...emptyCevsen(), parts: Array.from({ length: 99 }, (_, i) => i + 1) };
        const cloud = markRead(near, 100, at(14)), local = unmarkRead(cloud, 100, at(14, 5));
        for (const m of [mergeCevsen(local, cloud), mergeCevsen(cloud, local)]) { expect(m.khatms).toHaveLength(0); expect(m.parts).toHaveLength(99); }
        const again = markRead(local, 100, at(15));
        for (const m of [mergeCevsen(again, local), mergeCevsen(local, again), mergeCevsen(again, cloud)]) { expect(m.khatms).toHaveLength(1); expect(m.parts).toHaveLength(0); }
    });
    it('takes the side with the newer khatm, and changes nothing when both agree', () => {
        const near = { ...emptyCevsen(), parts: Array.from({ length: 99 }, (_, i) => i + 1) };
        const done = markRead(markRead(near, 100, at(14)), 1, at(15));
        expect(mergeCevsen(near, done).parts).toEqual([1]);
        expect(mergeCevsen(done, done)).toEqual(mergeCevsen(done, undefined));
    });
    it('counts the readings of one day from both devices, but not one that was taken back', () => {
        const day = '2026-12-23', phone = markRead(three(), 4, at(12)), ipad = markRead(three(), 7, at(13));
        const m = mergeCevsen(phone, ipad);
        expect(m.reads?.[day]).toEqual([1, 2, 3, 4, 7]);
        expect(m.log[day]).toBe(5);
        const later = mergeCevsen(unmarkRead(m, 7, at(14)), ipad);
        expect(later.reads?.[day]).toEqual([1, 2, 3, 4]);
        expect(later.log[day]).toBe(4);
    });
    it('closes the khatm when two devices finish the round together', () => {
        const half = { ...emptyCevsen(), parts: Array.from({ length: 98 }, (_, i) => i + 1) };
        const a = markRead(half, 99, at(12)), b = markRead(half, 100, at(13)), m = mergeCevsen(a, b);
        expect(m.khatms).toEqual(['2026-12-23']);
        expect(m.parts).toEqual([]);
        expect(mergeCevsen(m, a).khatms).toHaveLength(1);
        expect(mergeCevsen(b, m).parts).toEqual([]);
        expect(mergeCevsen(mergeCevsen(b, a), m).khatms).toHaveLength(1);
    });
});
