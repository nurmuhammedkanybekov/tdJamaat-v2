import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { heavyRanges } from './tafkhim';

// Verses from our own mushaf files (never typed here).
const verse = (s: number, a: number): string => (JSON.parse(readFileSync(`public/quran/${s}.json`, 'utf8')) as Array<[string]>)[a - 1][0];
const heavy = (text: string) => heavyRanges(text).map(([a, b]) => text.slice(a, b)[0]);

describe('heavy letters (tafkhim)', () => {
    it('al-Fatiha 7: ص ر ط, غ (and the ra of غَيۡرِ light), غ ض, ض', () => {
        expect(heavy(verse(1, 7)).join('')).toBe('صرطغغضض');
    });
    it('al-Fatiha 2: Allah after a kasra (لِلَّهِ) is light, the ra of رَبِّ (fatha) heavy', () => {
        expect(heavy(verse(1, 2))).toEqual(['ر']);
    });
    it('the basmala: Allah after a kasra is light, ar-Rahman (ra with fatha) heavy', () => {
        expect(heavy(verse(1, 1))).toEqual(['ر', 'ر']);
    });
    it('al-Ikhlas: Allah heavy at the start and after a damma, light after a tanween', () => {
        // قُلۡ هُوَ ٱللَّهُ أَحَدٌ — after a fatha (هُوَ): heavy
        expect(heavy(verse(112, 1))).toEqual(['ق', 'ل']);
        // ٱللَّهُ ٱلصَّمَدُ — at the start: heavy; ص always
        expect(heavy(verse(112, 2))).toEqual(['ل', 'ص']);
    });
    it('a ra with sukun after a fatha is heavy (وَٱنۡحَرۡ), after a kasra light (فِرۡعَوۡنَ)', () => {
        expect(heavy(verse(108, 2))).toContain('ر');
        const f = verse(73, 15); // …إِلَىٰ فِرۡعَوۡنَ رَسُولٗا
        const i = f.indexOf('فِر') + 2;
        expect(heavyRanges(f).some(([a]) => a === i)).toBe(false);
    });
    it('a ra with sukun before a heavy letter is heavy (قِرۡطَاسٖ, 6:7)', () => {
        const v = verse(6, 7), i = v.indexOf('قِرۡ') + 2;
        expect(heavyRanges(v).some(([a]) => a === i)).toBe(true);
    });
    it('al-lahab (77:31, the sixth word) is not the name Allah', () => {
        const v = verse(77, 31);
        const words = v.split(' ');
        const i = words.slice(0, 5).join(' ').length + 1, end = i + words[5].length;
        expect(heavyRanges(v).filter(([a]) => a >= i && a < end)).toEqual([]);
    });
});
