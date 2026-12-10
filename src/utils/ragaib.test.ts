import { describe, expect, it } from 'vitest';
import { hijriOf, holyDaysOf, upcoming } from './islamicCalendar';

const keys = (d: Date) => holyDaysOf(hijriOf(d), d).map(x => x.key);

describe('the three months', () => {
    it('Rajab 1 opens the three months', () => {
        expect(keys(new Date(2026, 11, 10, 12))).toContain('rajab');
    });
    it('Ragaib is the night before the first Friday of Rajab, once', () => {
        expect(keys(new Date(2026, 11, 11, 12))).toContain('ragaib');
        expect(keys(new Date(2026, 11, 18, 12))).not.toContain('ragaib');
        const year = upcoming(new Date(2026, 11, 1, 12), 0, 40).filter(x => x.day.key === 'ragaib');
        expect(year.map(x => x.date.getDate())).toEqual([11, ...year.slice(1).map(x => x.date.getDate())]);
        expect(year.filter(x => x.date.getFullYear() === 2026)).toHaveLength(1);
    });
});
