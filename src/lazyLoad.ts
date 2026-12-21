const FLAG = 'tdjamaat-chunk-reload';

export const withReload = <T,>(load: () => Promise<T>) => (): Promise<T> =>
    load().then(
        mod => { try { sessionStorage.removeItem(FLAG); } catch {} return mod; },
        err => {
            let reloaded = false;
            try { reloaded = sessionStorage.getItem(FLAG) === '1'; sessionStorage.setItem(FLAG, '1'); } catch {}
            if (!reloaded) { window.location.reload(); return new Promise<T>(() => undefined); }
            throw err;
        }
    );

export const prefetch = (...loads: Array<() => Promise<unknown>>) => { loads.forEach(load => { load().catch(() => undefined); }); };
