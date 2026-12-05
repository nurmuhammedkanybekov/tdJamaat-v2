import { afterEach, describe, expect, it } from 'vitest';
import { __setLangForTests } from '../i18n';
import { EN } from '../i18n/en';
import { tazName } from './tazName';

describe('tazName', () => {
    afterEach(() => __setLangForTests('ky'));
    it('shows a typed room name in the reader’s language', () => {
        __setLangForTests('en', EN);
        expect(tazName('Зал')).toBe('Living room');
        expect(tazName(' зал ')).toBe('Living room');
        expect(tazName('Ашкана')).toBe('Kitchen');
    });
    it('keeps a name it does not know as typed', () => {
        __setLangForTests('en', EN);
        expect(tazName('Чатыр')).toBe('Чатыр');
        __setLangForTests('ky');
        expect(tazName('Зал')).toBe('Зал');
    });
});
