import { describe, expect, it } from 'vitest';
import { parseQuickTask } from './fasting';

describe('parseQuickTask', () => {
    it('finds the prayer and keeps the words', () => {
        const r = parseQuickTask('Куран 20 бет бешимден кийин');
        expect(r.when).toBe('dhuhr');
        expect(r.text).toBe('Куран 20 бет бешимден кийин');
    });
    it('takes a clock time out of the text', () => {
        expect(parseQuickTask('Жолугушуу саат 14:30')).toMatchObject({ when: '14:30', text: 'Жолугушуу' });
        expect(parseQuickTask('Doctor 9.15')).toMatchObject({ when: '09:15', text: 'Doctor' });
    });
    it('reads importance, kind and repeats', () => {
        const r = parseQuickTask('Ата-энеге телефон ! #үй-бүлө ар жума');
        expect(r).toMatchObject({ prio: 1, tag: 'family', repeat: 'weekly', text: 'Ата-энеге телефон' });
        expect(parseQuickTask('Таң эртең спорт ар күнү #спорт')).toMatchObject({ when: 'fajr', repeat: 'daily', tag: 'health' });
    });
    it('leaves a plain line alone', () => {
        expect(parseQuickTask('Китеп окуу')).toEqual({ text: 'Китеп окуу', when: '', repeat: 'none', prio: 0 });
    });
});
