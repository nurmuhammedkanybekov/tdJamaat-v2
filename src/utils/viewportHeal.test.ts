import { describe, expect, it } from 'vitest';
import { looksStuck } from './viewportHeal';

describe('a screen that stayed short after the keyboard', () => {
    it('is found when nobody is typing', () => expect(looksStuck(298, 932, false)).toBe(true));
    it('is left alone while typing, and on a normal screen', () => {
        expect(looksStuck(298, 932, true)).toBe(false);
        expect(looksStuck(932, 932, false)).toBe(false);
        expect(looksStuck(745, 932, false)).toBe(false);
    });
});
