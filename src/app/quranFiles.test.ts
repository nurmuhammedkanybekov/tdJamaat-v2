import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { markOnly } from './tajweedPaint';

const read = <T>(f: string) => JSON.parse(readFileSync(`public/quran/${f}.json`, 'utf8')) as T;
const surahs = Array.from({ length: 114 }, (_, i) => i + 1);

describe('the Quran files as a whole', () => {
    it('hold 6236 verses on 604 pages, in order', () => {
        const pages = surahs.flatMap(n => read<Array<[string, number]>>(`${n}`).map(v => v[1]));
        expect(pages).toHaveLength(6236);
        expect(new Set(pages).size).toBe(604);
        expect(pages.every((p, i) => !i || (p >= pages[i - 1] && p - pages[i - 1] <= 1))).toBe(true);
    });
    it('have a meaning and a reading for every verse, with no leftover code in them', () => {
        for (const n of surahs) {
            const size = read<unknown[]>(`${n}`).length;
            for (const l of ['ky', 'ru', 'en', 'tr']) {
                const rows = read<Array<string | string[]>>(`${l}/${n}`).map(x => (typeof x === 'string' ? x : x[0]));
                expect(rows, `${l}/${n}`).toHaveLength(size);
                for (const r of rows) { expect(r.trim().length).toBeGreaterThan(1); expect(r).not.toMatch(/&[a-z#0-9]+;|<\/?[a-z]|\uFFFD|undefined/); }
            }
        }
    });
    it('have tajweed colours that stay inside the verse, never overlap and never cut a letter from its marks', () => {
        const vowel = /[\u064B-\u0655\u0657\u0656\u065E\u0670\u06E1]/;
        for (const n of surahs) {
            const verses = read<Array<[string]>>(`${n}`), taj = read<Array<Array<[number, number, string]>>>(`tajweed/${n}`);
            expect(taj).toHaveLength(verses.length);
            taj.forEach((ranges, i) => {
                const text = verses[i][0];
                let at = 0;
                for (const [from, to] of ranges) {
                    expect(from >= at && to > from && to <= text.length, `${n}:${i + 1}`).toBe(true);
                    if (vowel.test(text[from])) expect(markOnly(text, from, to), `${n}:${i + 1}`).not.toBeNull();
                    expect(to < text.length && vowel.test(text[to]), `${n}:${i + 1}`).toBe(false);
                    at = to;
                }
            });
        }
    });
    it('put the colour of a tanween on the tanween, never on the silent alif after it', () => {
        const tanween = /[\u064B-\u064D\u0656\u0657\u065E]/;
        for (const n of surahs) {
            const verses = read<Array<[string]>>(`${n}`);
            read<Array<Array<[number, number, string]>>>(`tajweed/${n}`).forEach((ranges, i) => {
                for (const [from, to, g] of ranges) {
                    const part = verses[i][0].slice(from, to), before = verses[i][0].slice(0, from);
                    if (g === 'id' && tanween.test(part)) expect(part, `${n}:${i + 1}`).toHaveLength(1);
                    if (g === 'id' || g === 'gh') expect(/^[اى]/.test(part) && tanween.test(before.slice(-1)), `${n}:${i + 1}`).toBe(false);
                }
            });
        }
    });
});
