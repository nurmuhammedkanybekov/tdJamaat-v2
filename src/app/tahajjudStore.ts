// The Tahajjud log and rounds on this device (kept in the zikr store, so the
// account carries them to every device), as a hook every screen shares.
import { useCallback, useEffect, useState } from 'react';
import type { TahajjudStore } from '../utils/tahajjud';
import { cleanTahajjud, nightOf } from '../utils/tahajjud';
import { loadZikr, saveZikr } from '../utils/zikr';
import { loadCity } from '../utils/city';
import { prayerTimes } from '../utils/prayer';

export const loadTahajjud = (): TahajjudStore => cleanTahajjud(loadZikr().tahajjud);

/** The night a mark made now is for (before Isha: last night). */
export const tonightKey = (now = new Date()) => nightOf(now, prayerTimes(loadCity(), now).isha);

export const useTahajjud = (): [TahajjudStore, (f: (s: TahajjudStore) => TahajjudStore) => void] => {
    const [s, setS] = useState<TahajjudStore>(loadTahajjud);
    useEffect(() => {
        const again = () => setS(loadTahajjud());
        window.addEventListener('tdjamaat-zikr', again);
        window.addEventListener('tdjamaat-cloud', again);
        window.addEventListener('focus', again);
        return () => { window.removeEventListener('tdjamaat-zikr', again); window.removeEventListener('tdjamaat-cloud', again); window.removeEventListener('focus', again); };
    }, []);
    const update = useCallback((f: (s: TahajjudStore) => TahajjudStore) => {
        const z = loadZikr();
        const next = f(cleanTahajjud(z.tahajjud));
        saveZikr({ ...z, tahajjud: next });
        setS(next);
        window.dispatchEvent(new Event('tdjamaat-zikr'));
    }, []);
    return [s, update];
};
