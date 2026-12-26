import { useCallback, useEffect, useState } from 'react';
import type { QadaStore } from '../utils/qada';
import { cleanQada } from '../utils/qada';
import { loadZikr, saveZikr } from '../utils/zikr';

export const loadQada = (): QadaStore => cleanQada(loadZikr().qada);

export const useQada = (): [QadaStore, (f: (s: QadaStore) => QadaStore) => void] => {
    const [s, setS] = useState<QadaStore>(loadQada);
    useEffect(() => {
        const again = () => setS(loadQada());
        const on = ['tdjamaat-zikr', 'tdjamaat-cloud', 'storage', 'focus'];
        on.forEach(e => window.addEventListener(e, again));
        return () => on.forEach(e => window.removeEventListener(e, again));
    }, []);
    const update = useCallback((f: (s: QadaStore) => QadaStore) => {
        const z = loadZikr(), next = f(cleanQada(z.qada));
        saveZikr({ ...z, qada: next });
        setS(next);
        window.dispatchEvent(new Event('tdjamaat-zikr'));
    }, []);
    return [s, update];
};
