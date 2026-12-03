import { describe, expect, it, afterEach } from 'vitest';
import { baikeName, latinName, personName } from './personName';
import { __setLangForTests } from '../i18n';

describe('latinName', () => {
    it('writes Kyrgyz names in Latin letters', () => {
        expect(latinName('Улук')).toBe('Uluk');
        expect(latinName('Нур')).toBe('Nur');
        expect(latinName('Бахтиер')).toBe('Bakhtier');
        expect(latinName('Бахтиёр')).toBe('Bakhtiyor');
        expect(latinName('Дөөлөт')).toBe('Doolot');
        expect(latinName('Майрамбек')).toBe('Mairambek');
        expect(latinName('Жыргал')).toBe('Jyrgal');
        expect(latinName('Үмүт')).toBe('Umut');
    });
    it('knows the usual spelling of Arabic names', () => {
        expect(latinName('Нур Мухаммед')).toBe('Nur Muhammed');
        expect(latinName('Ахмед')).toBe('Ahmed');
    });
    it('keeps Latin names and everything else as written', () => {
        expect(latinName('Daniel')).toBe('Daniel');
        expect(latinName('Азат (Капитан)')).toBe('Azat (Kapitan)');
        expect(latinName('Эрбол-ага')).toBe('Erbol-aga');
    });
});

describe('personName', () => {
    afterEach(() => __setLangForTests('ky'));
    it('changes only in English', () => {
        expect(personName('Улук')).toBe('Улук');
        __setLangForTests('ru');
        expect(personName('Улук')).toBe('Улук');
        __setLangForTests('en');
        expect(personName('Улук')).toBe('Uluk');
        expect(personName(null)).toBe(null);
    });
});

describe('baikeName', () => {
    it('first name and the title, no surname', () => {
        expect(baikeName('Daniel Kimsanaliev', 'Байке')).toBe('Daniel Байке');
        expect(baikeName('Daniel', 'Baike')).toBe('Daniel Baike');
    });
    it('only the title when there is no own name', () => {
        expect(baikeName(null, 'Байке')).toBe('Байке');
        expect(baikeName('Байке', 'Байке')).toBe('Байке');
        expect(baikeName('Админ', 'Байке')).toBe('Байке');
    });
});
