import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronRight, Pencil } from 'lucide-react';
import type { City, PrayerKey } from '../utils/prayer';
import { clock, PRAYER_NAMES, PRAYER_ORDER, prayerNow, prayerTimes } from '../utils/prayer';
import { contrast, css, hourOf, INK_DARK, INK_LIGHT, keysAt, lookAt, mix, type Mode } from '../utils/hour';
import type { Mark, SalahPrayer } from '../utils/salah';
import { begun, currentSalah, FIVE, markOn, salahDay, setMark } from '../utils/salah';
import { dayKey } from '../utils/zikr';
import { getMode } from '../theme';
import { t } from '../i18n';
import { go } from './route';
import { useSalah } from './salahStore';
import { loadPractice, tasbihatDone } from './practice';
import { tasbihatDay } from './tasbihat';
import { WorldView } from './WorldView';
import { useSize } from '../hooks/useSize';

type Five = Exclude<SalahPrayer, 'witr'>;
const at = (cx: number, cy: number, r: number, a: number): [number, number] => [cx + r * Math.sin(a * Math.PI / 180), cy - r * Math.cos(a * Math.PI / 180)];
const P = ([x, y]: [number, number]) => `${x.toFixed(1)} ${y.toFixed(1)}`;
const MIN = 60000, FAR = 900;
const still = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
/** The ring winds itself up once, when the app is opened. */
let wound = false;

/** The question of the hour. It stands under the times, for the prayer that is chosen in them, and when it is answered it leads on to the tasbihat. */
const Ask: React.FC<{ now: Date; city: City; p: Five; m: Mark; open: boolean; onEdit: (v: boolean) => void; put: (m: Mark) => void }> = ({ now, city, p, m, open, onEdit, put }) => {
    const cur = currentSalah(city, now), over = p !== cur || (p === 'fajr' && now >= prayerTimes(city, salahDay(city, now)).sunrise);
    const said = tasbihatDone(loadPractice(), p, tasbihatDay(city, now));
    if (!m || open) return (
        <div className="dw-ask" key={`${p}?`}>
            <p>{t('{0} окудуңузбу?', PRAYER_NAMES[p])}</p>
            <div className="dw-acts gls" role="group" aria-label={t('{0} окудуңузбу?', PRAYER_NAMES[p])}>
                <button type="button" aria-pressed={m === 'j'} onClick={() => put('j')}>{t('Жамаат менен')}</button>
                <button type="button" aria-pressed={m === 'a'} onClick={() => put('a')}>{t('Өзүм')}</button>
                {over && <button type="button" aria-pressed={m === 'q'} onClick={() => put('q')}>{t('Каза болду')}</button>}
                {m && <button type="button" className="is-quiet" onClick={() => put('')}>{t('Белгини алуу')}</button>}
            </div>
        </div>
    );
    return (
        <div className="dw-ask is-done" key={`${p}${m}`}>
            <button type="button" className="dw-said" onClick={() => onEdit(true)}>{PRAYER_NAMES[p]}: {m === 'j' ? t('жамаат менен') : m === 'a' ? t('өзүм окудум') : m === 'q' ? t('каза болду') : t('намаз окулбаган күн')}<Pencil aria-label={t('Оңдоо')} /></button>
            {(m === 'j' || m === 'a') && <button type="button" className="dw-next gls" onClick={() => go(`#/tasbihat/${p}`)}>{said && <Check aria-hidden="true" />}{t('Тасбихат')}{!said && <ChevronRight aria-hidden="true" />}</button>}
        </div>
    );
};

/** The first screen is one picture on paper. A ring turns with the day under a ray that stands still and carries the colours of its own hours; the prayers are the dots on its edge.
    Inside it stands Ala-Too over its lake, and on the water the six times. They are also where a prayer is marked, so nothing is named twice.
    The ring can be turned with the finger: the sky, the light and the name go with it, and come back to now. */
export const DayWatch: React.FC<{ times: Record<PrayerKey, Date>; now: Date; city: City; focus: PrayerKey; say: React.ReactNode; note?: React.ReactNode; date?: React.ReactNode; night?: Date; mode?: Mode }> = ({ times, now, city, focus, say, note, date, night, mode = getMode() }) => {
    const [box, W, H] = useSize([window.innerWidth, window.innerHeight]);
    const [off, setOff] = useState(0), [wind, setWind] = useState(() => (wound || still() ? 0 : -150)), [held, setHeld] = useState(false);
    const hold = useRef<{ id: number; x: number; off: number; moved: boolean } | null>(null), back = useRef(0);
    const real = now.getTime(), t0 = real + off * MIN, away = Math.abs(off) > 1, wide = W >= 768;
    useEffect(() => {
        if (!wind) return;
        wound = true;
        let raf = 0; const from = performance.now() + 250;
        const step = (ms: number) => { const q = Math.max(0, Math.min(1, (ms - from) / 1500)); setWind(q >= 1 ? 0 : -150 * (1 - q) ** 4); if (q < 1) raf = requestAnimationFrame(step); };
        raf = requestAnimationFrame(step);
        return () => cancelAnimationFrame(raf);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    useEffect(() => () => cancelAnimationFrame(back.current), []);

    const day = useMemo(() => (away ? prayerTimes(city, new Date(t0)) : times), [away, city, t0, times]);
    const look = useMemo(() => lookAt(hourOf(t0, day), mode), [t0, day, mode]), home = useMemo(() => lookAt(hourOf(real, times), mode), [real, times, mode]);
    const there = away ? prayerNow(city, new Date(t0)) : null, key = there ? there.active?.key ?? 'sunrise' : focus, name = PRAYER_NAMES[key];

    // the prayers of this day and what is marked in them
    const [store, update] = useSalah(), sDay = salahDay(city, now), cur = currentSalah(city, now);
    const of = (x: Five) => markOn(store, sDay, x), can = (x: Five) => begun(city, sDay, x, now);
    const [picked, setPicked] = useState<Five | null>(null), [edit, setEdit] = useState(false);
    const last = [...FIVE].reverse().find(x => can(x as Five)) as Five | undefined;
    const p: Five = picked ?? (cur && cur !== 'witr' ? cur as Five : last ?? 'isha');
    const put = (m: Mark) => { update(s => setMark(s, sDay, p, m)); setEdit(false); };

    const safe = useMemo(() => { const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-top')); return Number.isFinite(v) ? v : 0; }, []);
    const low = H < 700 && !wide, top = (wide ? Math.max(100, H * 0.108) : low ? 84 : Math.max(88, H * 0.112)) + safe, R = wide ? Math.max(W * 0.62, 560) : W * 0.8, b = wide ? Math.max(46, Math.min(62, H * 0.064)) : 40, cx = W / 2, cy = top + R, ri = R - b, vy = top + b, vh = H - vy;
    const foot = wide ? 252 + Math.min(40, H * 0.03) : low ? 264 : 338, hz = vh - foot, head = wide ? Math.min(168, vh * 0.25) : low ? 104 : Math.min(146, vh * 0.25);
    const room = Math.max(90, hz - head), iw = Math.max(W * (wide ? 1.34 : 1.5), Math.min(W * (wide ? 1.46 : 2.2), room / 0.29)), sy = Math.min(1, room / (iw * 0.29));
    const q = wide ? 0.17 : 0.27, r0 = t0 + wind * MIN, hour = (m: number) => hourOf(r0 + m * MIN, times);
    const col = (m: number) => { const k = keysAt(hour(m)); return mix(k[0], k[1], 0.25); };
    const turn = Math.round(r0 / MIN * 4) / 4;
    const ring = useMemo(() => {
        const span = Math.min(88, Math.asin(Math.min(1, (cx + 20) / ri)) * 180 / Math.PI + 4), stops: string[] = [], marks: React.ReactNode[] = [];
        for (let a = -span; a <= span; a += span / 24) stops.push(`${css(col(a / q))} ${(a + 180).toFixed(2)}deg`);
        const [hh, mm] = clock(new Date(r0), city.tz).split(':').map(Number), m0 = hh * 60 + mm + (r0 / MIN) % 1, ink = (m: number) => { const c = col(m); return css(contrast(c, INK_LIGHT) > contrast(c, INK_DARK) ? INK_LIGHT : INK_DARK); };
        for (let m = Math.ceil((m0 - span / q) / 15) * 15; m <= m0 + span / q; m += 15) {
            const a = (m - m0) * q, full = ((m % 60) + 60) % 60 === 0, c = ink(m - m0);
            marks.push(<path key={m} d={`M${P(at(cx, cy, R - 1, a))}L${P(at(cx, cy, R - (full ? (wide ? 14 : 9) : wide ? 7 : 5), a))}`} stroke={c} strokeWidth={full ? 1.6 : 0.9} opacity={full ? 1 : 0.5} strokeLinecap="round" />);
            if (full && Math.abs(a) > (wide ? 1.5 : 2.6)) { const [x, y] = at(cx, cy, R - b * 0.62, a); marks.push(<text key={`h${m}`} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a.toFixed(2)})`} fill={c}>{((m / 60) % 24 + 24) % 24}</text>); }
        }
        return { back: `conic-gradient(from 180deg,${css(col(-span / q))} ${(180 - span).toFixed(2)}deg,${stops.join(',')})`, marks };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [turn, times, W, H, city.tz]);
    const px = Math.min(wide ? Math.min(90, H * 0.098) : low ? 38 : 46, (wide ? 620 : W * 0.68) / (name.length * 0.735)), wordTop = wide ? Math.min(52, vh * 0.066) : low ? 20 : vh * 0.078;
    const minute = Math.round(t0 / MIN);
    const scene = useMemo(() => ({ hz, mx: wide ? 0.64 : 0.56, iw, sy, sunTop: wide ? 32 : 28, look: { ...look, mid: home.mid, hi: home.hi, dark: home.dark }, t: minute * MIN, city, apart: home.dark === look.day, keep: [cx - px * name.length * 0.44, wordTop - 6, cx + px * name.length * 0.44, wordTop + px + 66] as [number, number, number, number] }),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [minute, times, W, H, city, mode, home.dark]);
    const reach = Math.asin(Math.min(1, (cx - 8) / R)) * 180 / Math.PI, angle = (x: number) => (x - r0) / MIN * q, mday = dayKey(sDay) === dayKey(now) ? 0 : -1;
    const dots = PRAYER_ORDER.flatMap(k => [-1, 0, 1].map(d => ({ k, d, a: angle(times[k].getTime() + d * 1440 * MIN) }))).filter(x => Math.abs(x.a) < reach);
    const clip = `path('M${(cx - ri).toFixed(1)} ${ri.toFixed(1)}A${ri.toFixed(1)} ${ri.toFixed(1)} 0 0 1 ${(cx + ri).toFixed(1)} ${ri.toFixed(1)}V${(vh + 9).toFixed(1)}H${(cx - ri).toFixed(1)}Z')`;
    const arc = (a0: number, a1: number, r: number) => `M${P(at(cx, cy, r, a0))}A${r} ${r} 0 0 1 ${P(at(cx, cy, r, a1))}`;
    const third = night ? [-1, 0, 1].map(d => { const a1 = angle(times.fajr.getTime() + d * 1440 * MIN), len = ((times.fajr.getTime() - night.getTime()) / MIN % 1440 + 1440) % 1440 * q; return [Math.max(-reach, a1 - len), Math.min(reach, a1)]; }).filter(([x, y]) => y - x > 0.5) : [];

    const drag = {
        onPointerDown: (e: React.PointerEvent) => { if (!e.isPrimary || e.button) return; cancelAnimationFrame(back.current); hold.current = { id: e.pointerId, x: e.clientX, off, moved: false }; },
        onPointerMove: (e: React.PointerEvent) => {
            const h = hold.current;
            if (!h || h.id !== e.pointerId) return;
            if (!h.moved) { if (Math.abs(e.clientX - h.x) < 6) return; h.moved = true; setHeld(true); try { e.currentTarget.setPointerCapture(h.id); } catch { /* the pointer is gone already */ } }
            setOff(Math.max(-FAR, Math.min(FAR, h.off - (e.clientX - h.x) / R * 180 / Math.PI / q)));
        },
        onPointerUp: (e: React.PointerEvent) => letGo(e), onPointerCancel: (e: React.PointerEvent) => letGo(e)
    };
    const home_ = (from: number, wait: number) => { const t1 = performance.now() + wait, long = still() ? 1 : 900; const step = (ms: number) => { const k = Math.max(0, Math.min(1, (ms - t1) / long)); setOff(from * (1 - k) ** 3); if (k < 1) back.current = requestAnimationFrame(step); else setOff(0); }; back.current = requestAnimationFrame(step); };
    const letGo = (e: React.PointerEvent) => { const h = hold.current; if (!h || h.id !== e.pointerId) return; hold.current = null; setHeld(false); if (h.moved) home_(off, 1100); };

    return (
        <div ref={box} className="dw" data-wide={wide || undefined} data-low={low || undefined} data-held={held || undefined}>
            <div className="dw-paper" aria-hidden="true">
                <div className="dw-ring" style={{ left: cx - R, top: cy - R, width: 2 * R, height: 2 * R, background: ring.back }} />
            </div>
            <svg className="dw-marks" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
                <path d={arc(-90, 90, R - 0.5)} className="dw-edge" />
                <g fontSize={wide ? 20 : 16.5}>{ring.marks}</g>
                {third.map(([x, y], i) => <path key={i} d={arc(x, y, R + (wide ? 9 : 8))} className="dw-third" />)}
                {dots.map(({ k, d, a }) => {
                    const [x, y] = at(cx, cy, R + (wide ? 9 : 8), a), [tx, ty] = at(cx, cy, R + 28, a), m = d === mday && k !== 'sunrise' ? of(k as Five) : '';
                    return <g key={`${k}${d}`}>{k === 'sunrise' ? <circle cx={x} cy={y} r="1.8" className="dw-dot" /> : <circle cx={x} cy={y} r={k === key ? 4.4 : 3.4} className="dw-dot" data-m={m || undefined} data-open={(!m && d === mday && !can(k as Five)) || d > mday || undefined} />}
                        {wide && !(date && tx < Math.max(42, cx - 736) + 190 && ty < 205 + safe) && <text transform={`translate(${tx.toFixed(1)},${ty.toFixed(1)}) rotate(${a.toFixed(2)})`} className="dw-dot-n" data-on={k === key || undefined}>{PRAYER_NAMES[k]}</text>}</g>;
                })}
            </svg>
            <div className="dw-view" style={{ top: vy, height: vh, clipPath: clip, WebkitClipPath: clip }}>
                <WorldView scene={scene} w={W} h={Math.round(vh)} />
            </div>
            <svg className="dw-marks" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
                <defs>
                    <linearGradient id="dw-ray" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={top - 42} y2={vy + 14}><stop stopColor={css(home.l)} stopOpacity="0" /><stop offset=".6" stopColor={css(home.l)} stopOpacity=".75" /><stop offset="1" stopColor={css(home.l)} stopOpacity="0" /></linearGradient>
                    <filter id="dw-soft" x="-2" y="-.1" width="5" height="1.2"><feGaussianBlur stdDeviation="2.5" /></filter>
                </defs>
                <path d={`M${cx - 8} ${top - 42}H${cx + 8}L${cx + 3} ${vy + 14}H${cx - 3}Z`} fill="url(#dw-ray)" filter="url(#dw-soft)" /><path d={`M${cx} ${top - 3}V${vy + 1}`} className="dw-hand" />
            </svg>
            {/* the ring is turned by its band and by the sky above the mountain */}
            <div className="dw-grip" style={{ top: top - 14, height: b + Math.max(60, hz * 0.62) }} title={t('Шакекти буруңуз: күндүн башка сааты көрүнөт')} {...drag} />
            {date && <div className="dw-date">{date}</div>}
            <div className="dw-word" style={{ top: vy + wordTop }} role="timer">
                <h1 key={key} style={{ fontSize: px }}>{name}</h1>
                <p>{away ? <span className="tabular">{clock(new Date(t0), city.tz)}</span> : say}</p>
                {note && !away && <div className="dw-note">{note}</div>}
            </div>
            <div className="dw-low">
                <ul className="dw-times" aria-label={t('Намаз убактылары')}>
                    {PRAYER_ORDER.map(k => {
                        const five = k !== 'sunrise' ? k as Five : null, m = five ? of(five) : '', ok = !!five && can(five);
                        const inside = <><i>{PRAYER_NAMES[k]}</i><b>{clock(day[k], city.tz)}</b><em data-m={m || undefined} aria-hidden="true" /></>;
                        return <li key={k} data-on={k === key || undefined} data-pick={(five && five === p && picked) || undefined}>{ok
                            ? <button type="button" aria-label={[PRAYER_NAMES[k], clock(day[k], city.tz), m === 'j' ? t('жамаат менен') : m === 'a' ? t('өзүм окудум') : m === 'q' ? t('каза болду') : t('белгиленген жок')].join(', ')} onClick={() => { setEdit(picked === five && !!m ? !edit : false); setPicked(five); }}>{inside}</button>
                            : <span>{inside}</span>}</li>;
                    })}
                </ul>
                <Ask now={now} city={city} p={p} m={of(p)} open={edit} onEdit={setEdit} put={put} />
            </div>
        </div>
    );
};
