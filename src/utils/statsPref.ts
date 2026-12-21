import { useEffect, useState } from 'react';
import { loadPref, savePref } from './prefs';
import { LOCAL_EVENT } from './localEvent';

export const STAT_SPOTS = ['day', 'zikr', 'tasbihat'] as const;
export type StatSpot = typeof STAT_SPOTS[number];

const read = (): StatSpot[] => {
    const v = loadPref<unknown>('hideStats');
    return Array.isArray(v) ? v.filter((x): x is StatSpot => (STAT_SPOTS as readonly string[]).includes(x as string)) : [];
};

export const hiddenStats = (): Set<StatSpot> => new Set(read());

export const setStatHidden = (spot: StatSpot, hide: boolean) => {
    const l = new Set(read());
    if (hide) l.add(spot); else l.delete(spot);
    savePref('hideStats', STAT_SPOTS.filter(s => l.has(s)));
};

export const useStatsShown = (spot: StatSpot): boolean => {
    const [shown, setShown] = useState(() => !hiddenStats().has(spot));
    useEffect(() => {
        const on = () => setShown(!hiddenStats().has(spot));
        window.addEventListener(LOCAL_EVENT, on);
        window.addEventListener('tdjamaat-cloud', on);
        return () => { window.removeEventListener(LOCAL_EVENT, on); window.removeEventListener('tdjamaat-cloud', on); };
    }, [spot]);
    return shown;
};
