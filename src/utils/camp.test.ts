import { describe, expect, it } from 'vitest';
import { DEFAULT_POINTS, dayOf, kindLeaders, normalizePoints, phaseOf, rank, scoreOf, type Camp } from './camp';

const camp = (o: Partial<Camp> = {}): Camp => ({ id: 'c', name: 'Camp', firstDay: '2026-12-19', lastDay: '2026-12-23', startsAt: '2026-12-19T10:40:00Z', closedAt: null, points: DEFAULT_POINTS, ...o });

describe('camp points', () => {
    it('turns each kind into points as agreed', () => {
        expect(scoreOf({ quran: 3 }, DEFAULT_POINTS)).toBe(15);
        expect(scoreOf({ cevsen: 20 }, DEFAULT_POINTS)).toBe(20);
        expect(scoreOf({ book: 10 }, DEFAULT_POINTS)).toBe(20);
        expect(scoreOf({ quran_ru: 10 }, DEFAULT_POINTS)).toBe(20); // the Quran in Russian: 2 a page
        expect(scoreOf({ salawat: 300 }, DEFAULT_POINTS)).toBe(2);
        expect(scoreOf({ qada: 5 }, DEFAULT_POINTS)).toBe(20); // a whole day of qada
        expect(scoreOf({ qada: 1 }, DEFAULT_POINTS)).toBe(4); // one prayer of the five
        expect(scoreOf({ salawat: 149 }, DEFAULT_POINTS)).toBe(0); // whole points, rounded down
        expect(scoreOf({ salawat: 449 }, DEFAULT_POINTS)).toBe(2);
    });

    it('never counts below zero', () => {
        expect(scoreOf({ quran: -5, book: 2 }, DEFAULT_POINTS)).toBe(4);
    });

    it('takes points from the database, falling back on bad values', () => {
        const p = normalizePoints({ quran: [8, 1], salawat: [1, 0], book: 'x' });
        expect(p.quran).toEqual([8, 1]);
        expect(p.salawat).toEqual(DEFAULT_POINTS.salawat);
        expect(p.book).toEqual(DEFAULT_POINTS.book);
    });
});

describe('camp board', () => {
    const rows = [
        { userId: 'a', name: 'A', house: null, guest: false, totals: { quran: 2 }, lastAt: '2026-12-19T12:00:00Z' },
        { userId: 'b', name: 'B', house: null, guest: false, totals: { quran: 5 }, lastAt: '2026-12-19T13:00:00Z' },
        { userId: 'c', name: 'C', house: null, guest: true, totals: { book: 4, quran_ru: 8 }, lastAt: '2026-12-19T11:00:00Z' },
        { userId: 'd', name: 'D', house: null, guest: false, totals: {}, lastAt: null }
    ];

    it('ranks best first; a book and the Quran in Russian at 2 a page', () => {
        const r = rank(rows, DEFAULT_POINTS);
        expect(r.map(x => [x.userId, x.score, x.place])).toEqual([['b', 25, 1], ['c', 24, 2], ['a', 10, 3], ['d', 0, 4]]);
    });

    it('equal scores share a place, the earlier one listed first', () => {
        // C: 4 book pages (8) and 2 Jawshan sections (2) = 10, as A; C was there first.
        const r = rank([rows[0], { ...rows[2], totals: { book: 4, cevsen: 2 } }], DEFAULT_POINTS);
        expect(r.map(x => [x.userId, x.score, x.place])).toEqual([['c', 10, 1], ['a', 10, 1]]);
    });

    it('names the leader of each kind', () => {
        const l = kindLeaders(rows);
        expect(l.quran).toEqual({ name: 'B', amount: 5 });
        expect(l.book).toEqual({ name: 'C', amount: 4 });
        expect(l.salawat).toBeUndefined();
    });
});

describe('camp time', () => {
    it('is soon before counting begins, on during, over after the last day or when ended', () => {
        expect(phaseOf(camp(), new Date('2026-12-19T09:00:00Z'))).toBe('soon');
        expect(phaseOf(camp(), new Date('2026-12-21T09:00:00Z'))).toBe('on');
        expect(phaseOf(camp(), new Date('2026-12-23T22:59:00Z'))).toBe('on');
        expect(phaseOf(camp(), new Date('2026-12-23T23:01:00Z'))).toBe('over');
        expect(phaseOf(camp({ closedAt: '2026-12-23T11:00:00Z' }), new Date('2026-12-23T12:00:00Z'))).toBe('over');
        // an end set ahead of time: on until then
        expect(phaseOf(camp({ closedAt: '2026-12-23T13:00:00Z' }), new Date('2026-12-23T12:00:00Z'))).toBe('on');
    });

    it('says which day of the camp it is', () => {
        expect(dayOf(camp(), '2026-12-19')).toEqual({ day: 1, of: 5 });
        expect(dayOf(camp(), '2026-12-23')).toEqual({ day: 5, of: 5 });
        expect(dayOf(camp(), '2026-12-25')).toEqual({ day: 5, of: 5 });
    });
});

import { campName } from './personName';
import { __setLangForTests as setLang } from '../i18n';
describe('campName', () => {
    it('shows the place in Cyrillic in Kyrgyz and Russian, as written in English', () => {
        setLang('ky'); expect(campName('Balaton Camp')).toBe('Балатон');
        setLang('ru'); expect(campName('Issyk-Kul Camp')).toBe('Иссык-Кул');
        setLang('en'); expect(campName('Balaton Camp')).toBe('Balaton Camp');
        setLang('ky'); expect(campName('Ысык-Көл')).toBe('Ысык-Көл');
    });
});
