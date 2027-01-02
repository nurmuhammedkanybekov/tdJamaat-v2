import { describe, expect, it } from 'vitest';
import { contrast, DAY_KEYS, hourOf, lookAt, moonAt, skyPlace } from './hour';
import { CITIES, prayerTimes } from './prayer';
import { toHijri } from './hijri';

const city = CITIES[0];
describe('the light of the hour', () => {
    it('lays every day of the year over one day, prayer on prayer', () => {
        for (const day of ['2027-01-02', '2026-06-21', '2026-09-23']) {
            const times = prayerTimes(city, new Date(`${day}T12:00:00Z`));
            for (const k of Object.keys(DAY_KEYS) as (keyof typeof DAY_KEYS)[]) expect(hourOf(times[k].getTime(), times)).toBeCloseTo(DAY_KEYS[k], 3);
            let last = -1;
            for (let t = times.fajr.getTime(); t < times.isha.getTime(); t += 600000) { const m = hourOf(t, times); expect(m).toBeGreaterThan(last); last = m; }
        }
    });
    it('keeps the words readable on the wall at every minute, in all three lights', () => {
        for (const mode of ['hour', 'light', 'dark'] as const) for (let m = 0; m < 1440; m += 5) {
            const c = lookAt(m, mode);
            for (const wall of [c.w, c.mid, c.s]) { expect(contrast(c.ink, wall)).toBeGreaterThan(5.5); expect(contrast(c.soft, wall)).toBeGreaterThan(4.4); expect(contrast(c.muted, wall)).toBeGreaterThan(4.4); expect(contrast(c.accent, wall)).toBeGreaterThan(4.4); }
        }
    });
    it('has the sun up between sunrise and Maghrib only', () => {
        expect(lookAt(600).day).toBe(true); expect(lookAt(709).sun[0]).toBeGreaterThan(15); expect(lookAt(1200).day).toBe(false); expect(lookAt(200).day).toBe(false);
    });
    it('knows the moon: thin near the new month, full in the middle', () => {
        let full = 0, thin = 0;
        for (let i = 0; i < 90; i++) {
            const t = Date.UTC(2026, 9, 1 + i, 18), h = toHijri(new Date(t)), lit = moonAt(t, city).lit;
            if (h && (h.day === 14 || h.day === 15)) { full++; expect(lit).toBeGreaterThan(0.9); }
            if (h && h.day === 1) { thin++; expect(lit).toBeLessThan(0.12); }
        }
        expect(full).toBeGreaterThan(3); expect(thin).toBeGreaterThan(1);
    });
    it('finds Orion in the south on a winter night', () => {
        // Betelgeuse stands high in the south late on a winter evening
        const [alt, az] = skyPlace(Date.UTC(2027, 0, 2, 22), city)(88.79, 7.41);
        expect(alt).toBeGreaterThan(40); expect(Math.abs(az)).toBeLessThan(25);
    });
});
