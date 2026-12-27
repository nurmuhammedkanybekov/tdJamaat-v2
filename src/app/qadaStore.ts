import { useCallback, useEffect, useState } from 'react';
import type { QadaStore } from '../utils/qada';
import { cleanQada } from '../utils/qada';
import { cleanSalah, missedIn } from '../utils/salah';
import type { ZikrStore } from '../utils/zikr';
import { loadZikr, saveZikr } from '../utils/zikr';

const full = (z: ZikrStore): QadaStore => ({ ...cleanQada(z.qada), auto: missedIn(cleanSalah(z.salah)) });
export const loadQada = (): QadaStore => full(loadZikr());

export const useQada = (): [QadaStore, (f: (s: QadaStore) => QadaStore) => void] => {
    const [s, setS] = useState<QadaStore>(loadQada);
    useEffect(() => {
        const again = () => setS(loadQada());
        const on = ['tdjamaat-zikr', 'tdjamaat-cloud', 'storage', 'focus'];
        on.forEach(e => window.addEventListener(e, again));
        return () => on.forEach(e => window.removeEventListener(e, again));
    }, []);
    const update = useCallback((f: (s: QadaStore) => QadaStore) => {
        const z = loadZikr(), next = f(full(z)), { auto: _auto, ...kept } = next; void _auto;
        saveZikr({ ...z, qada: kept });
        setS(next);
        window.dispatchEvent(new Event('tdjamaat-zikr'));
    }, []);
    return [s, update];
};
