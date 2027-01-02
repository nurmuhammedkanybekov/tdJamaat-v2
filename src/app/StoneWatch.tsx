import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { City, PrayerKey } from '../utils/prayer';
import { clock, PRAYER_NAMES, PRAYER_ORDER } from '../utils/prayer';
import { contrast, css, hourOf, INK_DARK, INK_LIGHT, keysAt, lookAt, mix, type Mode } from '../utils/hour';
import { getMode } from '../theme';
import { fade, windowView } from './windowView';
import { t } from '../i18n';

const at = (cx: number, cy: number, r: number, a: number): [number, number] => [cx + r * Math.sin(a * Math.PI / 180), cy - r * Math.cos(a * Math.PI / 180)];
const P = ([x, y]: [number, number]) => `${x.toFixed(1)} ${y.toFixed(1)}`;
const MIN = 60000;

/** The first screen: a ring cut in stone, and under it Ala-Too in the light of this minute.
    The ring turns with the day under a ray that stands still; it carries the colours of its own hours. The prayers are the dots on its edge.
    Below, in the mist at the foot of the mountain, stand the six times. There is no edge between the sky and the wall: one goes over into the other. */
export const StoneWatch: React.FC<{ times: Record<PrayerKey, Date>; now: Date; city: City; focus: PrayerKey; say: React.ReactNode; note?: React.ReactNode; date?: React.ReactNode; mode?: Mode }> = ({ times, now, city, focus, say, note, date, mode = getMode() }) => {
    const box = useRef<HTMLDivElement>(null);
    const [[W, H], setSize] = useState<[number, number]>(() => [window.innerWidth, window.innerHeight]);
    useLayoutEffect(() => {
        const el = box.current;
        if (!el) return;
        const read = () => setSize(s => { const n: [number, number] = [el.clientWidth, el.clientHeight]; return s[0] === n[0] && s[1] === n[1] ? s : n; });
        read();
        const ro = new ResizeObserver(read);
        ro.observe(el);
        return () => ro.disconnect();
    }, []);
    const t0 = now.getTime(), wide = W >= 768, look = lookAt(hourOf(t0, times), mode);
    const name = PRAYER_NAMES[focus], cx = W / 2;
    const safe = useMemo(() => { const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-top')); return Number.isFinite(v) ? v : 0; }, []);
    const top = (wide ? Math.max(104, H * 0.115) : Math.max(92, H * 0.118)) + safe, R = wide ? Math.max(W * 0.62, 560) : W * 0.8, b = wide ? Math.max(48, Math.min(64, H * 0.066)) : 42, cy = top + R, ri = R - b, vy = top + b, vh = H - vy;
    const foot = wide ? 178 : Math.min(274, H * 0.325), hz = H - foot - vy + (wide ? 34 : 8), head = wide ? Math.min(176, vh * 0.26) : Math.min(146, vh * 0.25);
    const least = W * (wide ? 1.34 : 1.5), want = W * (wide ? 1.42 : 2.15), room = Math.max(120, hz - head), iw = Math.max(least, Math.min(want, room / 0.29)), sy = Math.min(1, room / (iw * 0.29));
    const q = wide ? 0.17 : 0.27, hour = (m: number) => hourOf(t0 + m * MIN, times);
    const col = (m: number) => { const k = keysAt(hour(m)); return mix(k[0], k[1], 0.25); };
    const ring = useMemo(() => {
        const span = Math.min(88, Math.asin(Math.min(1, (cx + 20) / ri)) * 180 / Math.PI + 4), stops: string[] = [], marks: React.ReactNode[] = [];
        for (let a = -span; a <= span; a += span / 24) stops.push(`${css(col(a / q))} ${(a + 180).toFixed(2)}deg`);
        const [hh, mm] = clock(now, city.tz).split(':').map(Number), m0 = hh * 60 + mm, ink = (m: number) => { const c = col(m); return css(contrast(c, INK_LIGHT) > contrast(c, INK_DARK) ? INK_LIGHT : INK_DARK); };
        for (let m = Math.ceil((m0 - span / q) / 15) * 15; m <= m0 + span / q; m += 15) {
            const a = (m - m0) * q, full = ((m % 60) + 60) % 60 === 0, c = ink(m - m0);
            marks.push(<path key={m} d={`M${P(at(cx, cy, R - 1, a))}L${P(at(cx, cy, R - (full ? (wide ? 15 : 10) : wide ? 8 : 5), a))}`} stroke={c} strokeWidth={full ? 1.6 : 0.9} opacity={full ? 1 : 0.55} strokeLinecap="round" />);
            if (full && Math.abs(a) > (wide ? 1.5 : 2.6)) { const [x, y] = at(cx, cy, R - b * 0.62, a); marks.push(<text key={`h${m}`} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a.toFixed(2)})`} fill={c}>{((m / 60) % 24 + 24) % 24}</text>); }
        }
        return { back: `conic-gradient(from 180deg,${css(col(-span / q))} ${(180 - span).toFixed(2)}deg,${stops.join(',')})`, marks };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [Math.floor(t0 / MIN), times, W, H, city.tz, mode]);
    const view = useMemo(() => windowView(look, t0, city, { id: 'sw', w: W, h: vh, hz, mx: wide ? 0.64 : 0.56, iw, sy, sunTop: wide ? 34 : 30, wide, stars: wide ? 1.3 : 1.1 }),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [Math.floor(t0 / MIN), times, W, H, city, mode]);
    const dots = PRAYER_ORDER.flatMap(k => [-1, 0, 1].map(d => ({ k, a: ((times[k].getTime() - t0) / MIN + d * 1440) * q }))).filter(x => Math.abs(x.a) < Math.asin(Math.min(1, (cx - 8) / R)) * 180 / Math.PI);
    const clip = `path('M${(cx - ri).toFixed(1)} ${ri.toFixed(1)}A${ri.toFixed(1)} ${ri.toFixed(1)} 0 0 1 ${(cx + ri).toFixed(1)} ${ri.toFixed(1)}V${(vh + 9).toFixed(1)}H${(cx - ri).toFixed(1)}Z')`;
    const apart = look.dark === look.day; // the wall is of the night while it is day outside, or the other way round
    const px = Math.min(wide ? Math.min(92, H * 0.1) : 46, (wide ? 620 : W * 0.68) / (name.length * 0.735));
    return (
        <div ref={box} className="sw" data-wide={wide || undefined}>
            <div className="sw-stone" aria-hidden="true">
                <div className="sw-ring" style={{ left: cx - R, top: cy - R, width: 2 * R, height: 2 * R, background: ring.back }} />
            </div>
            <svg className="sw-marks" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
                <path d={`M${P(at(cx, cy, R - 0.5, -90))}A${R - 0.5} ${R - 0.5} 0 0 1 ${P(at(cx, cy, R - 0.5, 90))}`} className="sw-edge" />
                <g fontSize={wide ? 21 : 17}>{ring.marks}</g>
                {dots.map(({ k, a }, i) => <g key={i}><circle cx={at(cx, cy, R + 8, a)[0]} cy={at(cx, cy, R + 8, a)[1]} r={k === focus ? 3.8 : 2.4} className="sw-dot" />
                    {wide && !(date && at(cx, cy, R + 28, a)[0] < Math.max(42, cx - 736) + 190 && at(cx, cy, R + 28, a)[1] < 205 + safe) && <text transform={`translate(${P(at(cx, cy, R + 28, a)).replace(' ', ',')}) rotate(${a.toFixed(2)})`} className="sw-dot-n" data-on={k === focus || undefined}>{PRAYER_NAMES[k]}</text>}</g>)}
            </svg>
            <div className="sw-view" data-apart={apart || undefined} style={{ top: vy, height: vh, clipPath: clip, WebkitClipPath: clip }} aria-hidden="true">
                <div className="sw-in" dangerouslySetInnerHTML={{ __html: view }} />
                {apart && <div className="sw-in" style={{ background: look.dark ? 'rgba(14,16,44,.2)' : 'rgba(255,240,222,.1)' }} />}
                <div className="sw-in" style={{ background: fade(look.c, (hz - 90) / vh * 100, (hz + 60) / vh * 100), opacity: apart ? 0.25 : 0.6 }} />
                <div className="sw-in" style={{ background: fade(look.mid, (apart ? hz - room * 0.62 : hz - room * 0.3) / vh * 100, (hz + (wide ? 30 : 24)) / vh * 100) }} />
            </div>
            <svg className="sw-marks" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
                <defs>
                    <linearGradient id="sw-ray" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={top - 46} y2={vy + 16}><stop stopColor={css(look.l)} stopOpacity="0" /><stop offset=".6" stopColor={css(look.l)} stopOpacity=".8" /><stop offset="1" stopColor={css(look.l)} stopOpacity="0" /></linearGradient>
                    <filter id="sw-soft" x="-2" y="-.1" width="5" height="1.2"><feGaussianBlur stdDeviation="2.5" /></filter>
                </defs>
                <path d={`M${cx - 9} ${top - 46}H${cx + 9}L${cx + 3} ${vy + 16}H${cx - 3}Z`} fill="url(#sw-ray)" filter="url(#sw-soft)" /><path d={`M${cx} ${top - 3}V${vy + 1}`} className="sw-hand" />
            </svg>
            {date && <div className="sw-date">{date}</div>}
            <div className="sw-word" style={{ top: vy + (wide ? Math.min(56, vh * 0.07) : vh * 0.082) }} role="timer">
                <h1 key={focus} style={{ fontSize: px }}>{name}</h1>
                <p>{say}</p>
                {note && <div className="sw-note">{note}</div>}
            </div>
            <a href="#/namaz" className="sw-times" aria-label={t('Намаз убактылары')}>
                {PRAYER_ORDER.map(k => <span key={k} data-on={k === focus || undefined}><i>{PRAYER_NAMES[k]}</i><b>{clock(times[k], city.tz)}</b></span>)}
            </a>
        </div>
    );
};
