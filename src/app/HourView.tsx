import React, { useMemo } from 'react';
import { useNow } from '../hooks/useNow';
import { getMode } from '../theme';
import { loadCity } from '../utils/city';
import { hourOf, lookAt } from '../utils/hour';
import { prayerTimes } from '../utils/prayer';
import { WorldView } from './WorldView';
import { useSize } from '../hooks/useSize';

/** Ala-Too and its lake in the light of this minute, as wide and high as the place it stands in. */
export const HourView: React.FC<{ className?: string; shore?: number; mx?: number }> = ({ className = '', shore = 0.7, mx = 0.56 }) => {
    const now = useNow(), [box, w, h] = useSize(), minute = Math.floor(now.getTime() / 60000), mode = getMode();
    const scene = useMemo(() => {
        if (!w || !h) return null;
        const t = minute * 60000, city = loadCity(), look = lookAt(hourOf(t, prayerTimes(city, new Date(t))), mode), wide = w >= 640;
        const hz = h * shore, room = hz * (wide ? 0.56 : 0.5), iw = Math.max(w * (wide ? 1.34 : 1.5), Math.min(w * 2.1, room / 0.29));
        return { hz, mx, iw, sy: Math.min(1, room / (iw * 0.29)), sunTop: Math.min(70, h * 0.14), look, t, city, apart: look.dark === look.day, keep: [w * 0.2, 0, w * 0.8, hz * 0.45] as [number, number, number, number] };
    }, [w, h, minute, mode, shore, mx]);
    return <div ref={box} className={`hv ${className}`} aria-hidden="true">{scene && <WorldView scene={scene} w={w} h={h} />}</div>;
};
