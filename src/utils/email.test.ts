import { describe, expect, it } from 'vitest';
import { checkEmail, cleanEmail, sameMailbox } from './email';

describe('email as people type it', () => {
    it('cleans spaces, capitals, mailto and a trailing dot', () => {
        expect(cleanEmail('  Aibek.Nur @Gmail.com. ')).toBe('aibek.nur@gmail.com');
        expect(cleanEmail('mailto:x@y.kg')).toBe('x@y.kg');
    });
    it('accepts a normal address', () => {
        expect(checkEmail('Aibek@gmail.com')).toEqual({ ok: true, email: 'aibek@gmail.com' });
        expect(checkEmail('a.b@mail.ru')).toEqual({ ok: true, email: 'a.b@mail.ru' });
    });
    it('catches Cyrillic letters that look Latin and offers the Latin address', () => {
        expect(checkEmail('аibek@gmail.com')).toEqual({ ok: false, reason: 'letters', fix: 'aibek@gmail.com' });
        expect(checkEmail('айбек@gmail.com')).toMatchObject({ ok: false, reason: 'letters', fix: undefined });
    });
    it('offers gmail.com for common typos', () => {
        expect(checkEmail('aibek@gmail.con')).toEqual({ ok: false, reason: 'typo', fix: 'aibek@gmail.com' });
        expect(checkEmail('aibek@gmial.com')).toEqual({ ok: false, reason: 'typo', fix: 'aibek@gmail.com' });
        expect(checkEmail('aibek@gmail')).toEqual({ ok: false, reason: 'typo', fix: 'aibek@gmail.com' });
    });
    it('rejects what is not an address', () => {
        expect(checkEmail('')).toMatchObject({ ok: false, reason: 'empty' });
        expect(checkEmail('aibek')).toMatchObject({ ok: false, reason: 'shape' });
        expect(checkEmail('a@b@c.com')).toMatchObject({ ok: false, reason: 'shape' });
    });
    it('treats Gmail dots, +tags and case as the same mailbox', () => {
        expect(sameMailbox('Ai.Bek@gmail.com', 'aibek+x@googlemail.com')).toBe(true);
        expect(sameMailbox('ai.bek@mail.ru', 'aibek@mail.ru')).toBe(false);
    });
});
