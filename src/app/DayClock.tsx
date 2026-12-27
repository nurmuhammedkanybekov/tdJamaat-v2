import React, { useEffect, useId, useMemo, useState } from 'react';
import { Check, X } from 'lucide-react';
import { t } from '../i18n';
import { Medallion } from '../components/Ornament';
import type { City, PrayerKey } from '../utils/prayer';
import { PRAYER_NAMES, clock } from '../utils/prayer';
import type { Mark, SalahPrayer } from '../utils/salah';
import { FIVE, begun, currentSalah, markOn, salahDay, setMark } from '../utils/salah';
import { withWitr } from '../utils/qada';
import { loadQada } from './qadaStore';
import { useSalah } from './salahStore';

type Five = Exclude<SalahPrayer, 'witr'>;
const C = 120, BAND = 93, W = 14;
const pt = (r: number, a: number): [number, number] => { const x = ((a - 90) * Math.PI) / 180; return [C + r * Math.cos(x), C + r * Math.sin(x)]; };
const P = (r: number, a: number) => pt(r, a).map(n => n.toFixed(2)).join(' ');
const arc = (r: number, a: number, b: number) => `M${P(r, a)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${P(r, b)}`;
const hex = (s: string) => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
const blend = (a: string, b: string, k: number) => { const x = hex(a), y = hex(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(' ')})`; };
const NIGHT = '#141d38', DEEP = '#1b2747', DUSK = '#4d4a78', ROSE = '#b9737c', AMBER = '#e2a45c', MORNING = '#d9d3bd', DAY = '#a9c6d3', NOON = '#bcd6dd', WARM = '#dcc48f';

interface Props {
    times: Record<PrayerKey, Date>; now: Date; city: City; focus: PrayerKey; label: string; range: string; soon: boolean; hijriDay: number | null;
    night: { from: Date; to: Date; running: boolean };
}

/** The clock of the day: noon on top, midnight below. The enamel ring is the sky as it is at each hour, the prayers are set in it as stones, and a stone is filled when the prayer is done. */
export const DayClock: React.FC<Props> = ({ times, now, city, focus, label, range, soon, hijriDay, night }) => {
    const id = useId().replace(/:/g, '');
    const [store, update] = useSalah();
    const [picked, setPicked] = useState<Five | null>(null);
    useEffect(() => { if (!picked) return; const x = window.setTimeout(() => setPicked(null), 12000); return () => window.clearTimeout(x); }, [picked, store]);

    const minute = Math.floor(now.getTime() / 60000);
    const g = useMemo(() => {
        const mins = (d: Date) => { const [h, m] = clock(d, city.tz).split(':').map(Number); return h * 60 + m; };
        const noon = mins(times.dhuhr), ang = (d: Date) => ((((mins(d) - noon) / 1440) * 360) + 360) % 360;
        const at = (k: PrayerKey) => ang(times[k]), rise = at('sunrise'), fajr = at('fajr'), asr = at('asr'), set = at('maghrib'), isha = at('isha');
        // the colours of the sky at their hours, going round from noon
        const stops: Array<[number, string]> = [[0, NOON], [asr * 0.6, DAY], [asr, WARM], [set - 7, AMBER], [set + 1, ROSE], [(set + isha) / 2, DUSK], [isha, DEEP], [(isha + fajr) / 2, NIGHT], [fajr, DEEP], [(fajr + rise) / 2, DUSK], [rise - 2, ROSE], [rise + 6, AMBER], [rise + 20, MORNING], [rise + 45, DAY], [360, NOON]];
        const list = stops.sort((a, b) => a[0] - b[0]);
        const colour = (a: number) => { const i = Math.max(1, list.findIndex(s => s[0] >= a)), [x, cx] = list[i - 1], [y, cy] = list[i]; return blend(cx, cy, y > x ? Math.min(1, Math.max(0, (a - x) / (y - x))) : 0); };
        const sky = Array.from({ length: 144 }, (_, i) => ({ d: arc(BAND, i * 2.5, i * 2.5 + 2.9), c: colour(i * 2.5 + 1.25) }));
        const stars = Array.from({ length: 26 }, (_, i) => { const a = isha + ((fajr - isha) * (i + 0.5 + Math.sin(i * 7.3) * 0.35)) / 26, r = BAND + Math.sin(i * 12.9) * 4.6; const [x, y] = pt(r, a); return { x, y, s: 0.28 + (Math.abs(Math.sin(i * 4.1)) * 0.42) }; });
        const hour = (h: number) => (((h * 60 - noon) / 1440) * 360 + 720) % 360;
        return { ang, sky, stars, hour, at: { fajr, sunrise: rise, dhuhr: 0, asr, maghrib: set, isha } as Record<PrayerKey, number>, n0: ang(night.from), n1: ang(night.to), here: ang(new Date(minute * 60000)) };
    }, [times, city, night.from, night.to, minute]);  

    const day = salahDay(city, now), of = (p: SalahPrayer) => markOn(store, day, p), can = (p: SalahPrayer) => begun(city, day, p, now);
    const cur = currentSalah(city, now) as Five;
    const p: Five = picked ?? cur, mark = of(p), done = mark === 'j' || mark === 'a';
    const other = picked !== null && picked !== focus;
    const put = (q: SalahPrayer, m: Mark) => { update(s => setMark(s, day, q, m)); if (q !== 'witr') setPicked(q as Five); };
    const isDay = now >= times.sunrise && now < times.maghrib;
    const [bx, by] = pt(BAND, g.here), span = (g.n1 - g.n0 + 360) % 360;
    const low = (a: number) => a > 100 && a < 260;
    const curve = (r: number, a: number) => (low(a) ? `M${P(r, a + 32)}A${r} ${r} 0 0 0 ${P(r, a - 32)}` : `M${P(r, a - 32)}A${r} ${r} 0 0 1 ${P(r, a + 32)}`);
    const phase = Math.min(0.94, Math.max(0.06, hijriDay ? (hijriDay - 1) / 29.5 : 0.1)), shade = (phase < 0.5 ? -1 : 1) * (phase < 0.5 ? phase : 1 - phase) * 4 * 5;
    const title = PRAYER_NAMES[other ? p : focus];
    return (
        <div className="dc" data-sky-cover>
            <span className="dc-tunduk" aria-hidden="true"><Medallion size={300} /></span>
            <svg viewBox="0 0 240 240" className="dc-face" role="group" aria-label={t('Намаз')}>
                <defs>
                    <radialGradient id={`${id}b`}><stop offset=".84" stopColor="#000" stopOpacity="0" /><stop offset=".865" stopColor="#fff" stopOpacity=".34" /><stop offset=".93" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".3" /></radialGradient>
                    <radialGradient id={`${id}s`} cx=".4" cy=".35"><stop offset="0" stopColor="#fff6d8" /><stop offset=".55" stopColor="#f3c65f" /><stop offset="1" stopColor="#c98a2b" /></radialGradient>
                    <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f0d898" /><stop offset=".45" stopColor="#b98d3e" /><stop offset=".6" stopColor="#dcbc72" /><stop offset="1" stopColor="#8a6424" /></linearGradient>
                    <clipPath id={`${id}m`}><circle r="5" /></clipPath>
                    {FIVE.map(k => <path key={k} id={`${id}${k}`} d={curve(low(g.at[k as Five]) ? 80.5 : 75.5, g.at[k as Five])} fill="none" />)}
                    {FIVE.map(k => <path key={k} id={`${id}t${k}`} d={curve(low(g.at[k as Five]) ? 71.6 : 67.4, g.at[k as Five])} fill="none" />)}
                </defs>

                <g aria-hidden="true">
                    <circle cx={C} cy={C} r="117.4" fill="none" stroke={`url(#${id}g)`} strokeWidth="1.5" />
                    <circle cx={C} cy={C} r="102.4" fill="none" stroke={`url(#${id}g)`} strokeWidth="1.2" />
                    {Array.from({ length: 144 }, (_, i) => { const a = g.hour(i / 6), whole = i % 6 === 0; return i % 18 === 0 ? null : <path key={i} d={`M${P(104.6, a)}L${P(whole ? 109 : 106.4, a)}`} className={whole ? 'dc-h' : 'dc-m'} />; })}
                    {[0, 3, 6, 9, 12, 15, 18, 21].map(h => { const a = g.hour(h), [x, y] = pt(109.8, a); return Math.abs(((a - g.here + 540) % 360) - 180) < 6 ? null : <text key={h} x={x} y={y} transform={`rotate(${low(a) ? a + 180 : a} ${x} ${y})`} className="dc-num">{h || 24}</text>; })}
                    {g.sky.map((s, i) => <path key={i} d={s.d} stroke={s.c} strokeWidth={W} fill="none" />)}
                    {g.stars.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.s} fill="#f7ecd0" />)}
                    <circle cx={C} cy={C} r="100" fill={`url(#${id}b)`} className="dc-gloss" />
                    <circle cx={C} cy={C} r="85.4" fill="none" stroke={`url(#${id}g)`} strokeWidth="1.2" />
                    <path d={arc(83, g.n0, g.n0 + span)} className="dc-last" data-on={night.running || undefined} />
                    <circle cx={C} cy={C} r="62" className="dc-inner" />
                    <path d={`M${P(116.6, g.here - 1.5)}L${P(102.2, g.here)}L${P(116.6, g.here + 1.5)}Z`} className="dc-hand" fill={`url(#${id}g)`} />
                </g>

                <g aria-hidden="true" transform={`translate(${g.at.sunrise ? P(BAND, g.at.sunrise).replace(' ', ',') : '0,0'})`} className="dc-rise">
                    <circle r="2" />{[0, 45, 90, 135, 180, 225, 270, 315].map(r => <path key={r} d="M0 -3V-4.6" transform={`rotate(${r})`} />)}
                </g>

                <g aria-hidden="true" transform={`translate(${bx.toFixed(2)} ${by.toFixed(2)})`} className="dc-body">
                    {isDay ? <><circle r="13" className="dc-halo" />{Array.from({ length: 12 }, (_, i) => <path key={i} d={i % 2 ? 'M0 -7.2V-8.9' : 'M0 -7.2V-10.4'} transform={`rotate(${i * 30})`} className="dc-ray" />)}<circle r="5.6" fill={`url(#${id}s)`} stroke="#fff7df" strokeWidth=".6" /></>
                        : <><circle r="11" className="dc-halo is-moon" /><g clipPath={`url(#${id}m)`}><circle r="5" fill="#f6ecd2" /><circle r="5.2" cx={shade} fill="#2a355a" /></g><circle r="5" fill="none" stroke="#f6ecd2" strokeWidth=".55" /></>}
                </g>

                {FIVE.map(k => {
                    const q = k as Five, a = g.at[q], [x, y] = pt(BAND, a), m = of(q), ok = can(q), lit = m === 'j' || m === 'a';
                    // the sun stands on the stone at the minute of the prayer, so the stone steps in front only when it is chosen
                    return (
                        <g key={k} className="dc-stone" role="button" tabIndex={ok ? 0 : -1} aria-pressed={lit} aria-disabled={!ok || undefined} aria-label={`${PRAYER_NAMES[q]}, ${clock(times[q], city.tz)}${lit ? `, ${t('окулду')}` : ''}`} data-on={q === p || undefined} data-lit={lit || undefined} data-m={m || undefined} data-off={!ok || undefined}
                            onClick={() => ok && setPicked(q)} onKeyDown={e => { if (ok && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setPicked(q); } }}>
                            <path d={arc(82, a - 12, a + 12)} className="dc-hit" />
                            <g transform={`translate(${x.toFixed(2)} ${y.toFixed(2)})`}>
                                {q === p && <circle r="8.4" className="dc-ring" />}
                                {m === 'j' && <circle r="7.2" className="dc-ring is-j" />}
                                <circle r="5.4" className="dc-set" stroke={`url(#${id}g)`} />
                                {lit && <path d="M-2.3 .2L-.6 1.9L2.5 -1.7" className="dc-tick" />}
                                {m === 'q' && <path d="M-1.7 -1.7L1.7 1.7M1.7 -1.7L-1.7 1.7" className="dc-miss" />}
                            </g>
                            <text className="dc-name"><textPath href={`#${id}${k}`} startOffset="50%">{PRAYER_NAMES[q]}</textPath></text>
                            <text className="dc-time"><textPath href={`#${id}t${k}`} startOffset="50%">{clock(times[q], city.tz)}</textPath></text>
                        </g>
                    );
                })}
            </svg>

            <div className="dc-mid" role="timer">
                <h1 key={title} className="font-display" style={{ fontSize: `${Math.min(13.4, 74 / title.length).toFixed(1)}cqi` }}>{title}</h1>
                <p className="dc-range font-display tabular">{other ? clock(times[p], city.tz) : range}</p>
                {!other && <p className="dc-left" data-soon={soon || undefined}>{label}</p>}
            </div>
            <div className="dc-do" key={`${p}${mark}`}>
                {!mark ? (<>
                    <button type="button" className="is-main" onClick={() => put(p, 'a')}><Check strokeWidth={2} />{t('{0} окудум', PRAYER_NAMES[p])}</button>
                    {p !== cur && <button type="button" onClick={() => put(p, 'q')}>{t('Каза болду')}</button>}
                </>) : (<>
                    <span className="dc-said" data-q={mark === 'q' || undefined}>{done ? <><Check strokeWidth={2} />{t('{0} окулду', PRAYER_NAMES[p])}</> : mark === 'q' ? t('{0} каза болду', PRAYER_NAMES[p]) : t('намаз окулбаган күн')}</span>
                    {done && <button type="button" role="switch" aria-checked={mark === 'j'} data-on={mark === 'j' || undefined} onClick={() => put(p, mark === 'j' ? 'a' : 'j')}>{t('жамаат менен')}</button>}
                    {done && p === 'isha' && withWitr(loadQada()) && <button type="button" role="switch" aria-checked={of('witr') === 'a'} data-on={of('witr') === 'a' || undefined} onClick={() => put('witr', of('witr') === 'a' ? '' : 'a')}>{t('витир')}</button>}
                    <button type="button" className="is-x" onClick={() => put(p, '')} aria-label={t('Белгини алуу')}><X /></button>
                </>)}
            </div>
        </div>
    );
};
