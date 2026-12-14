import { describe, expect, it } from 'vitest';
import type { MetricValues } from '../types';
import { appMore, appWeekOf, markOf, takeApp } from './appWeek';

const zero: MetricValues = { 'К-К': 0, 'СВТ': 0, 'КТП': 0, 'ТХЖ': 0, 'ДТА': 0, 'ИСТГ': 0, 'НФ': 0, 'ТСП': 0 };
const rows = [
    { day: '2026-12-10', salawat: 100, zikr: 33, tasbihat: 5, pages: 4 },
    { day: '2026-12-12', salawat: 240, zikr: 100, tasbihat: 3, pages: 8 },
    { day: '2026-12-17', salawat: 999, zikr: 999, tasbihat: 5, pages: 20 } // the next week
];

describe("the app's week next to the paper", () => {
    it('adds up the days of the week only', () => {
        expect(appWeekOf(rows, [], '2026-12-10', '2026-12-16', true)).toEqual({ 'К-К': 12, 'СВТ': 340, 'ИСТГ': 133, 'ТСП': 8 });
    });
    it('knows tahajjud only while a round covers the week', () => {
        const rounds = [{ start: '2026-11-20', nights: ['2026-12-09', '2026-12-10', '2026-12-14'] }];
        expect(appWeekOf([], rounds, '2026-12-10', '2026-12-16', false)).toEqual({ 'ТХЖ': 2 });
        expect(appWeekOf([], [], '2026-12-10', '2026-12-16', false)).toEqual({});
    });
    it('marks each number: the same, more in the app, more on paper', () => {
        expect(markOf(340, 340)).toBe('same');
        expect(markOf(300, 340)).toBe('app-more');
        expect(markOf(700, 340)).toBe('paper-more');
        expect(markOf(5, undefined)).toBeNull();
        expect(markOf(0, 0)).toBeNull();
    });
    it('takes the larger, never the sum, and never lowers a number', () => {
        const typed = { ...zero, 'СВТ': 700, 'К-К': 3, 'КТП': 30 };
        const { actual, changed } = takeApp(typed, { 'К-К': 12, 'СВТ': 340, 'ТСП': 8 });
        expect(actual).toEqual({ ...typed, 'К-К': 12, 'ТСП': 8 });
        expect(changed).toBe(2);
        expect(appMore(typed, { 'К-К': 12, 'СВТ': 340 })).toBe(1);
    });
});
