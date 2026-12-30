const KEY = 'tdjamaat-chunk-reload', AGAIN = 60_000;

/** The code of a page did not arrive: no internet, a file of an older version, or the server refused it for a moment. */
export class PageNotLoaded extends Error {
    constructor(cause: unknown) { super(cause instanceof Error ? cause.message : String(cause)); this.name = 'PageNotLoaded'; }
}

const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
const online = () => typeof navigator === 'undefined' || navigator.onLine !== false;

/** Reload at most once a minute, whatever else has loaded in between, so a file that never comes cannot turn into a loop. */
export const mayReload = (now = Date.now()) => {
    try {
        const last = Number(sessionStorage.getItem(KEY)) || 0;
        if (now - last < AGAIN) return false;
        sessionStorage.setItem(KEY, String(now));
        return true;
    } catch { return false; }
};

export const withReload = <T,>(load: () => Promise<T>, pause = 700) => async (): Promise<T> => {
    try { return await load(); } catch {
        await wait(pause);
        try { return await load(); } catch (err) {
            // offline a reload would only lose the page that is still open
            if (online() && mayReload()) { window.location.reload(); return new Promise<T>(() => undefined); }
            throw new PageNotLoaded(err);
        }
    }
};

export const prefetch = (...loads: Array<() => Promise<unknown>>) => { loads.forEach(load => { load().catch(() => undefined); }); };
