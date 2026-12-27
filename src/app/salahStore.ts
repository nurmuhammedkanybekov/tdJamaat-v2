import { useCallback, useEffect, useState } from 'react';
import type { SalahStore } from '../utils/salah';
import { cleanSalah } from '../utils/salah';
import { loadZikr, saveZikr } from '../utils/zikr';

export const loadSalah = (): SalahStore => cleanSalah(loadZikr().salah);
export const useSalah = (): [SalahStore, (f: (s: SalahStore) => SalahStore) => void] => {
    const [s, setS] = useState<SalahStore>(loadSalah);
    useEffect(() => {
        const again = () => setS(loadSalah());
        const on = ['tdjamaat-zikr', 'tdjamaat-cloud', 'storage', 'focus'];
        on.forEach(e => window.addEventListener(e, again));
        return () => on.forEach(e => window.removeEventListener(e, again));
    }, []);
    const update = useCallback((f: (s: SalahStore) => SalahStore) => {
        const z = loadZikr(), next = f(cleanSalah(z.salah));
        saveZikr({ ...z, salah: next });
        setS(next);
        window.dispatchEvent(new Event('tdjamaat-zikr'));
    }, []);
    return [s, update];
};
