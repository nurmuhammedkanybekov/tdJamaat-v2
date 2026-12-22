import { describe, expect, it } from 'vitest';
import { addCount, emptyStore } from '../utils/zikr';
import { mergePractice } from '../utils/cloudMerge';
import { addPages, markTasbihat, pageTimesOn, pagesCount, pagesOn, readPages, readTranslation, removePages, removeTranslation, trCount, unreadTranslation, tasbihatDone, unreadPage, weekTotals } from './practice';
import type { PracticeStore } from './practice';
const at = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d, 12); };

describe('practice', () => {
    it('adds the jamaat week from Thursday to Wednesday', () => {
        let z = emptyStore();
        z = addCount(z, 'salawat', 100, at('2026-11-19'));
        z = addCount(z, 'istighfar', 50, at('2026-11-25'));
        z = addCount(z, 'istighfar', 7, at('2026-11-18'));
        let p = { tasbihat: {}, pages: {} };
        p = markTasbihat(p, 'fajr', true, at('2026-11-20'));
        p = markTasbihat(p, 'isha', true, at('2026-11-20'));
        p = markTasbihat(p, 'isha', true, at('2026-11-20'));
        p = addPages(p, [1, 2, 2, 3], at('2026-11-21'));
        const w = weekTotals(z, p, at('2026-11-24'));
        expect(w).toEqual({ start: '2026-11-19', end: '2026-11-25', salawat: 100, zikr: 50, tasbihat: 2, pages: 3 });
        expect(tasbihatDone(p, 'fajr', at('2026-11-20'))).toBe(true);
        expect(pagesOn(p, at('2026-11-21'))).toBe(3);
        expect(markTasbihat(p, 'fajr', false, at('2026-11-20')).tasbihat['2026-11-20']).toEqual(['isha']);
    });
});

describe('ayah of the day', () => {
    it('points at real ayahs and changes daily', async () => {
        const { DAILY_AYAHS, ayahOfDay } = await import('./quranData');
        const { SURAHS } = await import('../utils/quranMeta');
        for (const [s, a] of DAILY_AYAHS) expect(a).toBeLessThanOrEqual(SURAHS[s - 1][2]);
        expect(ayahOfDay(new Date(2026, 10, 24))).not.toEqual(ayahOfDay(new Date(2026, 10, 25)));
    });
});

const day = new Date(2026, 11, 20, 12);
const empty = (): PracticeStore => ({ tasbihat: {}, pages: {} });

describe('reading a page again on the same day', () => {
    it('counts the repeat without touching the set of pages', () => {
        let s = readPages(empty(), [10, 11], day);
        s = readPages(s, [10], day);
        expect(s.pages['2026-12-20']).toEqual([10, 11]);
        expect(pagesCount(s, '2026-12-20')).toBe(3);
        expect(pageTimesOn(s, 10, '2026-12-20')).toBe(2);
    });
    it('undo takes the repeat back first, then the page', () => {
        let s = readPages(readPages(empty(), [5], day), [5], day);
        s = unreadPage(s, 5, day);
        expect(pagesCount(s, '2026-12-20')).toBe(1);
        s = unreadPage(s, 5, day);
        expect(pagesCount(s, '2026-12-20')).toBe(0);
    });
    it('removing a page removes its repeats too', () => {
        let s = readPages(readPages(empty(), [7, 8], day), [7, 7], day);
        s = removePages(s, [7], day);
        expect(pagesCount(s, '2026-12-20')).toBe(1);
    });
    it('keeps the newer list of repeats when merging', () => {
        const a = { pages: { '2026-12-20': [1] }, again: { '2026-12-20': { at: 5, l: [1, 1] } } };
        const b = { pages: { '2026-12-20': [1] }, again: { '2026-12-20': { at: 9, l: [1] } } };
        expect(mergePractice(a, b).again?.['2026-12-20'].l).toEqual([1]);
        expect(mergePractice({ pages: {} }, { pages: {} })).not.toHaveProperty('again');
    });
});

describe('reading the translation', () => {
    it('keeps translation pages apart from the Arabic ones', () => {
        let s = readTranslation(empty(), [3, 4], day);
        s = readTranslation(s, [3], day);
        expect(trCount(s, '2026-12-20')).toBe(3);
        expect(pagesCount(s, '2026-12-20')).toBe(0);
        s = unreadTranslation(s, 3, day);
        expect(trCount(s, '2026-12-20')).toBe(2);
        s = removeTranslation(s, [3, 4], day);
        expect(trCount(s, '2026-12-20')).toBe(0);
    });
    it('keeps the newer translation list when merging', () => {
        const a = { pages: {}, tr: { '2026-12-20': { at: 9, l: [2] } } };
        const b = { pages: {}, tr: { '2026-12-20': { at: 4, l: [2, 3] } } };
        expect(mergePractice(a, b).tr?.['2026-12-20'].l).toEqual([2]);
    });
});
