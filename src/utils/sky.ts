import type { City } from './prayer';
import { prayerTimes } from './prayer';

export type SkyPhase = 'dawn' | 'morning' | 'noon' | 'afternoon' | 'sunset' | 'night';

export interface Sky {
    phase: SkyPhase;
    body: 'sun' | 'moon';
    progress: number;
}

const DAY = 24 * 3600_000;
const clamp = (x: number) => Math.min(1, Math.max(0, x));

export const skyAt = (city: City, now: Date): Sky => {
    const today = prayerTimes(city, now);
    const t = now.getTime();
    const phase: SkyPhase =
        t < today.fajr.getTime() ? 'night'
            : t < today.sunrise.getTime() ? 'dawn'
                : t < today.dhuhr.getTime() ? 'morning'
                    : t < today.asr.getTime() ? 'noon'
                        : t < today.maghrib.getTime() ? 'afternoon'
                            : t < today.isha.getTime() ? 'sunset'
                                : 'night';
    if (t >= today.sunrise.getTime() && t < today.maghrib.getTime()) {
        return { phase, body: 'sun', progress: clamp((t - today.sunrise.getTime()) / (today.maghrib.getTime() - today.sunrise.getTime())) };
    }
    const before = t < today.sunrise.getTime();
    const other = prayerTimes(city, new Date(t + (before ? -DAY : DAY)));
    const start = (before ? other.maghrib : today.maghrib).getTime();
    const end = (before ? today.sunrise : other.sunrise).getTime();
    return { phase, body: 'moon', progress: clamp((t - start) / (end - start)) };
};
