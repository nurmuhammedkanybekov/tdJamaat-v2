import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useNow } from '../hooks/useNow';
import { getMode } from '../theme';
import { loadCity } from '../utils/city';
import { hourOf, lookAt } from '../utils/hour';
import { prayerTimes } from '../utils/prayer';
import { fade, windowView } from './windowView';

/** Ala-Too in the light of this minute, as wide and high as the place it stands in. Below it goes over into the wall. */
export const HourView: React.FC<{ className?: string; ground?: number; mx?: number }> = ({ className = '', ground = 0.84, mx = 0.56 }) => {
    const box = useRef<HTMLDivElement>(null), now = useNow(), [[W, H], setSize] = useState<[number, number]>([0, 0]);
    useLayoutEffect(() => {
        const el = box.current;
        if (!el) return;
        const ro = new ResizeObserver(() => setSize([el.clientWidth, el.clientHeight]));
        setSize([el.clientWidth, el.clientHeight]);
        ro.observe(el);
        return () => ro.disconnect();
    }, []);
    const minute = Math.floor(now.getTime() / 60000), mode = getMode();
    const inside = useMemo(() => {
        if (!W || !H) return null;
        const t0 = minute * 60000, city = loadCity(), look = lookAt(hourOf(t0, prayerTimes(city, new Date(t0))), mode), wide = W >= 640, apart = look.dark === look.day;
        const hz = H * ground, room = hz * (wide ? 0.5 : 0.52), iw = Math.max(W * (wide ? 1.34 : 1.5), Math.min(W * 2.1, room / 0.29)), sy = Math.min(1, room / (iw * 0.29));
        return {
            view: windowView(look, t0, city, { id: 'hv', w: W, h: H, hz, mx, iw, sy, sunTop: Math.min(70, H * 0.14), wide, stars: 1.1 }), apart,
            mist: fade(look.c, (hz - 90) / H * 100, (hz + 50) / H * 100), wall: fade(look.mid, (apart ? hz - room * 0.6 : hz - room * 0.34) / H * 100, Math.min(100, (hz + 20) / H * 100)), veil: look.dark ? 'rgba(14,16,44,.2)' : 'rgba(255,240,222,.1)'
        };
    }, [W, H, minute, mode, ground, mx]);
    return (
        <div ref={box} className={`hv ${className}`} aria-hidden="true">
            {inside && <>
                <div className="sw-in" dangerouslySetInnerHTML={{ __html: inside.view }} />
                {inside.apart && <div className="sw-in" style={{ background: inside.veil }} />}
                <div className="sw-in" style={{ background: inside.mist, opacity: inside.apart ? 0.25 : 0.6 }} /><div className="sw-in" style={{ background: inside.wall }} />
            </>}
        </div>
    );
};
