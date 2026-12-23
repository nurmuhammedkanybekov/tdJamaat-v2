import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { searchKey } from './cevsen';

const read = (f: string) => JSON.parse(readFileSync(`public/cevsen/${f}`, 'utf8'));
const all = read('cevsen.json') as Array<{ ar: string[] }>;
const cyr = read('cevsen-cyr.json') as string[][];

describe('the Jawshan reading in Cyrillic letters', () => {
    it('has a line for every Arabic line, in Cyrillic only', () => {
        expect(cyr.map(s => s.length)).toEqual(all.map(s => s.ar.length));
        for (const l of cyr.flat()) expect(l).toMatch(/^[А-Я‘][а-яА-Я‘\-* ]+$/);
    });
    it('joins the article, keeps long vowels and stops at the end of a line', () => {
        expect(cyr[1][0]).toBe('Йаа саййидас-саадаат');
        expect(cyr[41][0]).toBe('Йаа ман хува фил-барри вал-бахри сабиилух');
        expect(cyr[0][11]).toBe('Субхаанака йаа лаа илааха иллаа антал-амаанал-амаана холлиснаа минан-наар');
    });
    it('finds a name however it is spelled', () => {
        for (const q of ['рахим', 'Рахим', 'РАХИИМ']) expect(searchKey(cyr[0][3])).toContain(searchKey(q));
        expect(searchKey('Йаа кариим')).toContain(searchKey('керим'));
        expect(searchKey('Ya Rahîm')).toContain(searchKey('rahim'));
    });
});
