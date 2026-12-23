import { describe, expect, it } from 'vitest';
import { CITIES } from '../../utils/prayer';
import { TASBIHAT_ORDER, currentPrayer, linesOf, loadTasbihat, repeatOf, tasbihatDay } from './index';

describe('tasbihat', () => {
    it('reads how many times from a direction', () => {
        expect(repeatOf('(33 жолу),')).toBe(33);
        expect(repeatOf('(10 жолу окулуп, 10-нун аягында)')).toBe(10);
        expect(repeatOf('(33 жолу окулат. Каалагандар багымдат жана куптан намаздардан кийин 100 жолу окуса болот.)')).toBe(33);
        expect(repeatOf('(бул 3 жолу айтылат)')).toBe(3);
        expect(repeatOf('(1 жолу)')).toBeNull();
        expect(repeatOf('(3, 5 же 7 жолу окулат).')).toBeNull();
        expect(repeatOf('деп айтылат.')).toBeNull();
    });

    it('gives each line its own count; a direction alone counts for the line above', () => {
        const three = linesOf([[0, 'Субхааналлоох '], [1, '(33 жолу),'], [0, '\nАлхамду лиллаах '], [1, '(33 жолу),'], [0, '\nАллооху акбар '], [1, '(33 жолу),']]);
        expect(three.map(l => l.repeat)).toEqual([33, 33, 33]);
        const below = linesOf([[0, 'Лаа илааха иллаллоох'], [1, '\n(33 жолу окулат.)']]);
        expect(below.map(l => l.repeat)).toEqual([33, null]);
    });

    it('every prayer has its text, with headings, meanings and nothing empty', async () => {
        for (const id of [...TASBIHAT_ORDER, 'naaria']) {
            const data = await loadTasbihat(id);
            expect(data.id).toBe(id);
            expect(data.blocks.length).toBeGreaterThan(0);
            for (const b of data.blocks) {
                if (b.t === 'h') expect(b.v).toBeTruthy();
                else expect(b.parts!.map(p => p[1]).join('').trim()).not.toBe('');
            }
            expect(data.blocks.some(b => b.m?.length)).toBe(true);
        }
        const fajr = await loadTasbihat('fajr');
        expect(fajr.blocks.filter(b => b.t === 'h').length).toBeGreaterThan(5);
        expect(fajr.blocks.flatMap(b => (b.parts ? linesOf(b.parts) : [])).filter(l => l.repeat).length).toBeGreaterThan(5);
    });

    it('knows which prayer it is now', () => {
        const city = CITIES[0];
        const day = new Date('2026-11-12T12:00:00Z');
        const at = (h: number) => new Date(Date.UTC(2026, 10, 12, h, 0));
        expect(TASBIHAT_ORDER).toContain(currentPrayer(city, day));
        expect(currentPrayer(city, at(1))).toBe('isha');
        const noon = currentPrayer(city, at(12));
        expect(['dhuhr', 'asr']).toContain(noon);
    });
});

describe('Latin letters', () => {
    it('spells the common words as they are usually written', async () => {
        const { toLatin } = await import('./lang');
        expect(toLatin('Аллоохумма антас-саламу')).toBe('Allahumma antas-salamu');
        expect(toLatin('Лаа илааха иллаллооху')).toBe('La ilaha illallahu');
        expect(toLatin('Субхааналлоох')).toBe('Subhanallah');
        expect(toLatin('Аллоохуу акбар')).toBe('Allahu akbar');
        expect(toLatin('ва илайхил-масыйр')).toBe('va ilayhil-masir');
    });
});

import { zikrIdOf } from './index';
describe('zikrIdOf', () => {
    it('knows the counted dhikr of the tasbihat by their reading', () => {
        expect(zikrIdOf({ parts: [[0, 'Субхааналлоох '], [1, '(33 жолу),']], repeat: 33 })).toBe('subhanallah');
        expect(zikrIdOf({ parts: [[0, 'Алхамду лиллаах '], [1, '(33 жолу),']], repeat: 33 })).toBe('alhamdulillah');
        expect(zikrIdOf({ parts: [[0, 'Аллооху акбар '], [1, '(33 жолу),']], repeat: 33 })).toBe('allahuakbar');
        expect(zikrIdOf({ parts: [[0, 'Фа‘лам аннаху']], repeat: null })).toBe(null);
        expect(zikrIdOf({ parts: [[0, 'Лаа илаaхa иллаллoox']], repeat: 33 })).toBe('tahlil');
        expect(zikrIdOf({ parts: [[0, '«Лаа илааха иллаллооху вахдахуу лаа шарийка лах»']], repeat: 10 })).toBe(null);
    });
});

describe('the day of the tasbihat', () => {
    const city = CITIES.find(c => c.id === 'budapest')!;
    const at = (iso: string) => tasbihatDay(city, new Date(iso)).toDateString();
    it('stays the evening before until Fajr, then turns', () => {
        expect(at('2026-12-23T01:30:00+01:00')).toBe(new Date('2026-12-22T12:00:00+01:00').toDateString());
        expect(at('2026-12-23T06:30:00+01:00')).toBe(new Date('2026-12-23T12:00:00+01:00').toDateString());
        expect(at('2026-12-23T22:30:00+01:00')).toBe(new Date('2026-12-23T12:00:00+01:00').toDateString());
    });
});
