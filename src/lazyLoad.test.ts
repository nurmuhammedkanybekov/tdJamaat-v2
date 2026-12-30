import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PageNotLoaded, mayReload, withReload } from './lazyLoad';

describe('the code of a page that does not arrive', () => {
    let store: Map<string, string>;
    const reload = vi.fn(), never = () => Promise.reject(new Error('Failed to fetch dynamically imported module'));
    const settle = () => new Promise(r => setTimeout(r, 30));
    const net = (onLine: boolean) => vi.stubGlobal('navigator', { onLine });
    beforeEach(() => {
        store = new Map();
        vi.stubGlobal('sessionStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) });
        vi.stubGlobal('window', { location: { reload } });
        net(true);
        reload.mockClear();
    });
    afterEach(() => vi.unstubAllGlobals());

    it('a short hiccup is asked for again and nobody notices', async () => {
        let n = 0;
        await expect(withReload(() => (n++ ? Promise.resolve(42) : never()), 1)()).resolves.toBe(42);
        expect(reload).not.toHaveBeenCalled();
    });
    it('a file of an older version reloads the page once', async () => {
        void withReload(never, 1)();
        await settle();
        expect(reload).toHaveBeenCalledTimes(1);
    });
    it('a file that never comes is no loop, even when other files load in between', async () => {
        expect(mayReload()).toBe(true);
        await withReload(() => Promise.resolve(1), 1)();
        await expect(withReload(never, 1)()).rejects.toBeInstanceOf(PageNotLoaded);
        expect(reload).not.toHaveBeenCalled();
    });
    it('without internet the open page is not thrown away', async () => {
        net(false);
        await expect(withReload(never, 1)()).rejects.toBeInstanceOf(PageNotLoaded);
        expect(reload).not.toHaveBeenCalled();
    });
    it('a minute later it may try again', () => {
        expect(mayReload(1_000_000)).toBe(true);
        expect(mayReload(1_030_000)).toBe(false);
        expect(mayReload(1_061_000)).toBe(true);
    });
});
