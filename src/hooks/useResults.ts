import { useCallback, useEffect, useRef, useState } from 'react';
import type { DataFile, House } from '../types';
import { fetchDataFile, fetchHouses, fetchResultsVersion } from '../services/dataService';
import { t } from '../i18n';
import { clearResults, readResults, writeResults } from '../utils/resultsCache';

const REFRESH_EVERY = 1_200_000;
const MIN_GAP = 300_000;
const FULL_EVERY = 6 * 3600_000;

export const useResults = (who: string | null, checked: boolean, paused: () => boolean) => {
    const enabled = !!who;
    const [data, setData] = useState<DataFile | null>(null);
    const [houses, setHouses] = useState<House[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
    const [stale, setStale] = useState(false);
    const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
    const whoRef = useRef(who);
    useEffect(() => { whoRef.current = who; }, [who]);
    const pausedRef = useRef(paused);
    useEffect(() => { pausedRef.current = paused; }, [paused]);

    const have = useRef<{ version: string | null; at: number }>({ version: null, at: 0 });
    const reload = useCallback(async (silent = false) => {
        try {
            if (!silent) setLoading(true);
            const version = await fetchResultsVersion().catch(() => null);
            if (silent && version && version === have.current.version && Date.now() - have.current.at < FULL_EVERY) {
                setStale(false);
                setUpdatedAt(new Date());
                return;
            }
            const [df, houseList] = await Promise.all([fetchDataFile(), fetchHouses()]);
            setData(df);
            setHouses(houseList);
            have.current = { version, at: Date.now() };
            if (whoRef.current) writeResults(whoRef.current, df, houseList, Date.now(), version);
            setError(null);
            setStale(false);
            setUpdatedAt(new Date());
        } catch (err) {
            if (silent) setStale(true);
            else setError(t('Маалымат жүктөлгөн жок. Интернетти текшерип, кайра аракет кылыңыз.'));
            console.error('Error loading data:', err);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (!checked) return;
        if (who) {
            const cached = readResults(who);
            if (cached) {
                setData(cached.data);
                setHouses(cached.houses);
                setUpdatedAt(new Date(cached.at));
                have.current = { version: cached.version ?? null, at: cached.at };
                setLoading(false);
                reload(true);
            } else {
                reload();
            }
            return;
        }
        clearResults();
        setData(null);
        setHouses([]);
        setUpdatedAt(null);
        setStale(false);
    }, [who, checked, reload]);

    useEffect(() => {
        let last = Date.now();
        const refresh = (force = false) => {
            if (!enabled || document.visibilityState !== 'visible' || pausedRef.current()) return;
            if (!force && Date.now() - last < MIN_GAP) return;
            last = Date.now();
            reload(true);
        };
        const onTick = () => refresh();
        const onOnline = () => { setOnline(true); refresh(true); };
        const onOffline = () => setOnline(false);
        const id = window.setInterval(onTick, REFRESH_EVERY);
        document.addEventListener('visibilitychange', onTick);
        window.addEventListener('focus', onTick);
        window.addEventListener('online', onOnline);
        window.addEventListener('offline', onOffline);
        return () => {
            window.clearInterval(id);
            document.removeEventListener('visibilitychange', onTick);
            window.removeEventListener('focus', onTick);
            window.removeEventListener('online', onOnline);
            window.removeEventListener('offline', onOffline);
        };
    }, [enabled, reload]);

    return { data, houses, loading, error, reload, updatedAt, stale: stale || !online, offline: !online };
};
