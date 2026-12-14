import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadView, saveView } from './quranView';

const mem = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, String(v)); }, removeItem: (k: string) => { m.delete(k); }, clear: () => m.clear() };
};
const g = globalThis as unknown as { localStorage?: unknown; window?: unknown };
beforeEach(() => { g.localStorage = mem(); g.window = { dispatchEvent: () => true, innerWidth: 390 }; });
afterEach(() => { delete g.localStorage; delete g.window; });

describe('what a verse shows', () => {
    it('never leaves nothing to read', () => {
        localStorage.removeItem('tdjamaat-quran-view');
        expect(loadView()).toMatchObject({ ar: true, tr: true, fit: true, tone: 'app' });
        saveView({ tr: false });
        saveView({ ar: false });
        expect(loadView()).toMatchObject({ ar: false, tr: true });
        saveView({ tr: false });
        expect(loadView()).toMatchObject({ ar: true, tr: false });
    });
});
