import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { searchKey } from './quranStore';

const finds = (typed: string, name: string) => searchKey(name).includes(searchKey(typed));

describe('surah search', () => {
    it('finds a surah typed in Kyrgyz letters', () => {
        expect(finds('бакара', 'Al-Baqarah')).toBe(true);
        expect(finds('фатиха', 'Al-Fatihah')).toBe(true);
        expect(finds('ясин', 'Ya-Sin')).toBe(true);
        expect(finds('ихлас', 'Al-Ikhlas')).toBe(true);
        expect(finds('рахман', 'Ar-Rahman')).toBe(true);
        expect(finds('мүлк', 'Al-Mulk')).toBe(true);
        expect(finds('кахф', 'Al-Kahf')).toBe(true);
        expect(finds('юсуф', 'Yusuf')).toBe(true);
    });
    it('finds a surah typed loosely in Latin', () => {
        expect(finds('baqara', 'Al-Baqarah')).toBe(true);
        expect(finds('yasin', 'Ya-Sin')).toBe(true);
        expect(finds('ikhlas', 'Al-Ikhlas')).toBe(true);
    });
    it('does not match everything', () => {
        expect(finds('бакара', 'Yusuf')).toBe(false);
        expect(searchKey('123')).toBe('');
    });
});

describe('parseRef', () => {
    it('reads a place in the Quran', async () => {
        const { parseRef } = await import('./quranStore');
        expect(parseRef('2:255')).toEqual({ surah: 2, ayah: 255 });
        expect(parseRef(' 36 ')).toEqual({ surah: 36, ayah: null });
        expect(parseRef('115')).toBeNull();
        expect(parseRef('Бакара')).toBeNull();
    });
});

const mem = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, String(v)); }, removeItem: (k: string) => { m.delete(k); }, clear: () => m.clear() };
};
const g = globalThis as unknown as { localStorage?: unknown; window?: unknown };
beforeEach(() => { g.localStorage = mem(); g.window = { dispatchEvent: () => true, innerWidth: 390 }; });
afterEach(() => { delete g.localStorage; delete g.window; });

describe('reading mode', () => {
    it('opens the older choices in their new names', async () => {
        const { loadMode, saveMode } = await import('./quranStore');
        const KEY = 'tdjamaat-quran-v1';
        localStorage.setItem(KEY, JSON.stringify({ mode: 'translation' }));
        expect(loadMode()).toBe('surah');
        localStorage.setItem(KEY, JSON.stringify({ mode: 'pages' }));
        expect(loadMode()).toBe('mushaf');
        localStorage.removeItem(KEY);
        expect(loadMode()).toBe('surah');
        saveMode('page');
        expect(loadMode()).toBe('page');
    });
});
