import React from 'react';
import type { PrayerKey } from '../utils/prayer';
import { PRAYER_NAMES, PRAYER_ORDER } from '../utils/prayer';
import { t } from '../i18n';

/** The mosque of the day. It is built of the prayers: every time of the day is one arch, and the time is written in it. In the arch of now a lamp is lit;
    the arches behind it keep a little of its light, the ones ahead wait. Along the ground goes the light of this very hour.
    It is drawn in one fine line, like the clock. 600 wide, the ground at 240. */
const G = 240, BAY = 90, EDGE = 30, CORNICE = G - 110;
const mid = (i: number) => EDGE + BAY * (i + 0.5);
const both = (f: (x: (v: number) => number, d: 1 | -1) => string) => f(v => 300 + v, 1) + f(v => 300 - v, -1);
const arch = (cx: number, w: number, top: number, spring: number) => `M${cx - w} ${G}V${spring}C${cx - w} ${spring - 19} ${cx - w * 0.36} ${top + 13} ${cx} ${top}C${cx + w * 0.36} ${top + 13} ${cx + w} ${spring - 19} ${cx + w} ${spring}V${G}`;
const dome = (cx: number, y: number, r: number, k = 0.86) => `M${cx - r} ${y}C${cx - r} ${y - r * k * 0.62} ${cx - r * 0.56} ${y - r * k * 0.98} ${cx} ${y - r * k}C${cx + r * 0.56} ${y - r * k * 0.98} ${cx + r} ${y - r * k * 0.62} ${cx + r} ${y}`;
const MINARET = (x: number) => `M${x - 6} ${G}V${CORNICE + 4}L${x - 4.2} ${CORNICE - 6}V${CORNICE - 40}H${x - 6.4}V${CORNICE - 43.5}H${x - 3.9}V${CORNICE - 72}H${x - 5.8}V${CORNICE - 75}H${x - 3.5}V${CORNICE - 92}L${x} ${CORNICE - 122}L${x + 3.5} ${CORNICE - 92}V${CORNICE - 75}H${x + 5.8}V${CORNICE - 72}H${x + 3.9}V${CORNICE - 43.5}H${x + 6.4}V${CORNICE - 40}H${x + 4.2}V${CORNICE - 6}L${x + 6} ${CORNICE + 4}V${G}`;
/** From the front to the back, each in its own fill, so the near covers the far. */
const GREAT = `${dome(300, CORNICE - 38, 58)}Z`, DRUM = `M240 ${CORNICE - 26}V${CORNICE - 38}H360V${CORNICE - 26}Z`;
const SIDES = both(x => `${dome(x(70), CORNICE - 10, 36, 0.8)}Z`), HALL = `M176 ${CORNICE}V${CORNICE - 10}H424V${CORNICE}ZM228 ${CORNICE - 10}V${CORNICE - 26}H372V${CORNICE - 10}Z`;
const SMALL = [0, 1, 4, 5].map(i => `${dome(mid(i), CORNICE, 21, 0.72)}Z`).join('');
const WALL = `M${EDGE - 6} ${G}V${CORNICE}H${600 - EDGE + 6}V${G}Z`;
const WINDOWS = Array.from({ length: 9 }, (_, i) => 264 + i * 9).map(x => `M${x - 1.5} ${CORNICE - 28}v-4.6q0-1.6 1.5-2.6q1.5 1 1.5 2.6v4.6z`).join('').replace(/\.(\d)00/g, '.$1');
const CRESCENT = `M297.9 ${CORNICE - 100.6}a3 3 0 1 0 4.2 0 2.45 2.45 0 1 1-4.2 0Z`;

export const DayMosque: React.FC<{ times: Record<PrayerKey, Date>; now: Date; lit: PrayerKey; clock: (d: Date) => string; children?: React.ReactNode }> = ({ times, now, lit, clock, children }) => {
    const keys = PRAYER_ORDER, at = keys.map(k => times[k].getTime()), t0 = now.getTime(), DAY = 86400000;
    const stops = [at[5] - DAY, ...at, at[0] + DAY], i = Math.max(0, stops.findIndex((x, n) => n < 7 && t0 >= x && t0 < stops[n + 1]));
    const part = Math.min(1, Math.max(0, (t0 - stops[i]) / (stops[i + 1] - stops[i])));
    // the day goes from arch to arch; the night comes in at one end and goes out at the other
    const x = (n: number) => (n === 0 ? 0 : n === 7 ? 600 : mid(n - 1));
    const here = x(i) + (x(i + 1) - x(i)) * part, on = keys.indexOf(lit);
    return (
        <a href="#/namaz" className="dm" aria-label={t('Намаз убактылары')}>
            <div className="dm-stage">
                {children}
                <svg viewBox="0 0 600 240" aria-hidden="true">
                    <defs>
                        <linearGradient id="dm-wall" x1="0" x2="0" y1="0" y2="1"><stop className="dm-in" /><stop offset="1" className="dm-in" stopOpacity=".94" /></linearGradient>
                        <radialGradient id="dm-light" gradientUnits="userSpaceOnUse" cx={mid(on)} cy={G - 74} r="86"><stop className="dm-lamp" stopOpacity=".62" /><stop offset=".4" className="dm-lamp" stopOpacity=".24" /><stop offset="1" className="dm-lamp" stopOpacity=".03" /></radialGradient>
                        <linearGradient id="dm-ground" gradientUnits="userSpaceOnUse" x1="-300" x2="900" y1="0" y2="0"><stop className="dm-gold" stopOpacity="0" /><stop offset=".25" className="dm-gold" stopOpacity=".5" /><stop offset=".75" className="dm-gold" stopOpacity=".5" /><stop offset="1" className="dm-gold" stopOpacity="0" /></linearGradient>
                    </defs>
                    {[GREAT, DRUM, SIDES, HALL, SMALL].map((d, n) => <path key={n} d={d} className="dm-stone" data-far={n < 2 || undefined} />)}
                    <path d={WINDOWS} className="dm-window" />
                    <path d={`M300 ${CORNICE - 87.8}v-8`} className="dm-pin" /><path d={CRESCENT} className="dm-moon" />
                    <path d={MINARET(13) + MINARET(587)} className="dm-stone" />
                    <path d={WALL} className="dm-stone is-wall" />
                    <path d={`M${EDGE - 6} ${CORNICE + 5}H${606 - EDGE}`} className="dm-line" />
                    {keys.map((k, n) => <g key={k} className="dm-bay" data-past={at[n] <= t0 || undefined} data-on={n === on || undefined}>
                        <path d={arch(mid(n), 36, G - 97, G - 60)} className="dm-arch" fill={n === on ? 'url(#dm-light)' : undefined} />
                        {n === on && <><path d={`M${mid(n)} ${G - 97}v6M${mid(n)} ${G - 91}l-3 6M${mid(n)} ${G - 91}l3 6`} className="dm-chain" /><path d={`M${mid(n) - 3.6} ${G - 85}h7.2l-2 4.2c3 1 4.2 2.9 4.2 5c0 2.3-1.7 3.9-3.9 4.6l1.1 2.2h-6l1.1-2.2c-2.2-.7-3.9-2.3-3.9-4.6c0-2.1 1.2-4 4.2-5z`} className="dm-qandil" /></>}
                    </g>)}
                    <path d={`M-300 ${G}H900`} stroke="url(#dm-ground)" className="dm-base" /><path d={`M0 ${G}H${here.toFixed(1)}`} className="dm-gone" />
                    <circle cx={here} cy={G} r="2.6" className="dm-now" />
                </svg>
                <ol className="dm-times">{keys.map((k, n) => <li key={k} data-past={at[n] <= t0 || undefined} data-on={n === on || undefined} className="font-display tabular">{clock(times[k])}</li>)}</ol>
            </div>
            <ol className="dm-names">{keys.map((k, n) => <li key={k} data-on={n === on || undefined}>{PRAYER_NAMES[k]}</li>)}</ol>
        </a>
    );
};
