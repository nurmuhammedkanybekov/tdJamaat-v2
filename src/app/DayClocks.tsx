// Other ways to draw My Day's clock, to choose from (the ring is in
// TodayPage). Each says the same three things: which prayer it is, its time,
// and how long until the next moment that matters.
//   horizon — the sky's arc: the sun (or the moon) travelling over a horizon
//   numbers — the time left, large, and the day's line under it
//   list    — the day's timetable, the running prayer's row filling in gold
import React from 'react';
import { CLOCK_STYLES, useClockStyle } from './clockStyle';
import { t } from '../i18n';
import type { PrayerKey } from '../utils/prayer';
import { PRAYER_NAMES, PRAYER_ORDER, clock } from '../utils/prayer';

export interface ClockProps {
    times: Record<PrayerKey, Date>;
    now: Date;
    tz: string;
    /** The prayer whose time is running, if one is. */
    shown: { key: PrayerKey; at: Date; endsAt: Date } | null;
    next: { key: PrayerKey; at: Date };
    goalLabel: string;
    left: number;
    soon: boolean;
    night: { from: Date; to: Date; midnight: Date; running: boolean };
}

const Left: React.FC<{ ms: number }> = ({ ms }) => {
    const m = Math.max(0, Math.ceil(ms / 60000)), h = Math.floor(m / 60);
    return <span className="tabular">{h > 0 ? `${h} ${t('саат')} ` : ''}{m % 60} {t('мүн')}</span>;
};

/** The prayer, its time, the time left: the words every clock shares. */
const Words: React.FC<ClockProps & { big?: boolean }> = ({ shown, next, tz, goalLabel, left, soon, big }) => {
    const focus = shown ?? next;
    return (
        <div className="ck-words">
            <div className="eyebrow" style={{ color: 'var(--gold)' }}>{shown ? t('Азыр') : t('Кийинки намаз')}</div>
            <div key={focus.key} className={`font-display ck-name ${big ? 'is-big' : ''}`}>{PRAYER_NAMES[focus.key]}</div>
            <div className="font-display tabular ck-span">{shown ? <>{clock(shown.at, tz)}<span> – </span>{clock(shown.endsAt, tz)}</> : clock(next.at, tz)}</div>
            {left > 0 && <div className="dial-left" data-soon={soon || undefined}><span>{goalLabel}</span><b><Left ms={left} /></b></div>}
        </div>
    );
};

// ---------------------------------------------------------------------------
// The horizon: by day the sun's arc from sunrise to maghrib, Dhuhr and Asr on
// it; by night the moon's, from maghrib to Fajr, with Isha, the middle of the
// night and the last third. The part already travelled is gold.
// ---------------------------------------------------------------------------
export const HorizonClock: React.FC<ClockProps> = props => {
    const { times, now, tz, night } = props;
    const DAY = 864e5;
    const t0 = now.getTime();
    const isDay = t0 >= times.sunrise.getTime() && t0 < times.maghrib.getTime();
    // The night that is running: from last evening's maghrib, or tonight's.
    const from = isDay ? times.sunrise.getTime() : t0 < times.fajr.getTime() ? times.maghrib.getTime() - DAY : times.maghrib.getTime();
    const to = isDay ? times.maghrib.getTime() : t0 < times.fajr.getTime() ? times.fajr.getTime() : times.fajr.getTime() + DAY;
    const W = 340, cx = 170, base = 150, rx = 118, ry = 112;
    const at = (ms: number) => {
        const f = Math.min(1, Math.max(0, (ms - from) / (to - from)));
        const th = Math.PI * (1 - f);
        return { f, x: cx + rx * Math.cos(th), y: base - ry * Math.sin(th) };
    };
    const me = at(t0);
    const arcTo = (p: { x: number; y: number }) => `M${cx - rx},${base} A${rx},${ry} 0 0 1 ${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    const shift = (d: Date) => { let v = d.getTime(); while (v < from) v += DAY; while (v > to + 1) v -= DAY; return v; };
    const marks: Array<{ key: string; label: string; time: Date }> = isDay
        ? [{ key: 'dhuhr', label: PRAYER_NAMES.dhuhr, time: times.dhuhr }, { key: 'asr', label: PRAYER_NAMES.asr, time: times.asr }]
        : [{ key: 'isha', label: PRAYER_NAMES.isha, time: times.isha }, { key: 'mid', label: t('Түн ортосу'), time: night.midnight }, { key: 'tah', label: t('Тахажжуд'), time: night.from }];
    const ends = isDay ? [[PRAYER_NAMES.sunrise, times.sunrise], [PRAYER_NAMES.maghrib, times.maghrib]] as const : [[PRAYER_NAMES.maghrib, times.maghrib], [PRAYER_NAMES.fajr, times.fajr]] as const;
    return (
        <div className="ck-horizon" data-night={!isDay || undefined}>
            <svg viewBox={`0 0 ${W} 172`} aria-hidden="true">
                <defs>
                    <radialGradient id="ckGlow" cx="50%" cy="100%" r="75%">
                        <stop offset="0%" stopColor="var(--gold)" stopOpacity={isDay ? 0.16 : 0.08} />
                        <stop offset="100%" stopColor="var(--gold)" stopOpacity="0" />
                    </radialGradient>
                </defs>
                <path d={`M${cx - rx},${base} A${rx},${ry} 0 0 1 ${cx + rx},${base} Z`} fill="url(#ckGlow)" />
                <path d={`M${cx - rx},${base} A${rx},${ry} 0 0 1 ${cx + rx},${base}`} className="ck-arc" />
                <path d={arcTo(me)} className="ck-arc-gone" />
                <line x1="8" x2={W - 8} y1={base} y2={base} className="ck-ground" />
                {marks.map(m => {
                    const p = at(shift(m.time));
                    // The name outside the arc, the time inside it: neither under the sun.
                    const th = Math.PI * (1 - p.f), c = Math.cos(th), sn = Math.sin(th);
                    const anchor = c > 0.35 ? 'start' : c < -0.35 ? 'end' : 'middle';
                    const inAnchor = c > 0.35 ? 'end' : c < -0.35 ? 'start' : 'middle';
                    return (
                        <g key={m.key} className={`ck-mark ${shift(m.time) <= t0 ? 'is-past' : ''}`}>
                            <circle cx={p.x} cy={p.y} r="3" />
                            {Math.hypot(p.x - me.x, p.y - me.y) < 26 ? (
                                // The sun or the moon stands on the mark: both words go inside.
                                <>
                                    <text x={p.x - 16 * c} y={p.y + 18 * sn + 2} textAnchor={inAnchor} className="ck-mark-n">{m.label}</text>
                                    <text x={p.x - 16 * c} y={p.y + 18 * sn + 16} textAnchor={inAnchor} className="ck-mark-t">{clock(m.time, tz)}</text>
                                </>
                            ) : (
                                <>
                                    <text x={p.x + 12 * c} y={p.y - 12 * sn + 3} textAnchor={anchor} className="ck-mark-n">{m.label}</text>
                                    <text x={p.x - 14 * c} y={p.y + 16 * sn + 4} textAnchor={inAnchor} className="ck-mark-t">{clock(m.time, tz)}</text>
                                </>
                            )}
                        </g>
                    );
                })}
                {ends.map(([name, time], i) => (
                    <g key={name} className="ck-end">
                        <text x={i ? W - 10 : 10} y={base + 15} textAnchor={i ? 'end' : 'start'} className="ck-mark-n">{name}</text>
                        <text x={i ? W - 10 : 10} y={base + 29} textAnchor={i ? 'end' : 'start'} className="ck-mark-t">{clock(time, tz)}</text>
                    </g>
                ))}
                {isDay ? (
                    <g className="ck-sun">
                        <circle cx={me.x} cy={me.y} r="16" className="ck-sun-halo" />
                        <circle cx={me.x} cy={me.y} r="8" className="ck-sun-core" />
                    </g>
                ) : (
                    <g className="ck-moon">
                        <circle cx={me.x} cy={me.y} r="9" className="ck-moon-lit" />
                        <circle cx={me.x + 4} cy={me.y - 3} r="8" className="ck-moon-dark" />
                    </g>
                )}
            </svg>
            <Words {...props} big />
        </div>
    );
};

// ---------------------------------------------------------------------------
// The numbers: what one checks the clock for — how long is left — set large.
// ---------------------------------------------------------------------------
export const NumbersClock: React.FC<ClockProps> = ({ shown, next, tz, goalLabel, left, soon }) => {
    const m = Math.max(0, Math.ceil(left / 60000)), h = Math.floor(m / 60), mm = m % 60;
    const focus = shown ?? next;
    return (
        <div className="ck-numbers" data-soon={soon || undefined}>
            <div className="eyebrow" style={{ color: 'var(--gold)' }}>{goalLabel}</div>
            <div className="ck-big font-display tabular" aria-label={t('{0} саат {1} мүн', h, mm)}>
                {h > 0 && <><span>{h}</span><small>{t('саат')}</small></>}
                <span>{String(mm).padStart(h > 0 ? 2 : 1, '0')}</span><small>{t('мүн')}</small>
            </div>
            <div className="ck-numbers-now">
                <span className="eyebrow">{shown ? t('Азыр') : t('Кийинки намаз')}</span>
                <b className="font-display">{PRAYER_NAMES[focus.key]}</b>
                <span className="tabular">{shown ? `${clock(shown.at, tz)} – ${clock(shown.endsAt, tz)}` : clock(next.at, tz)}</span>
            </div>
        </div>
    );
};

// ---------------------------------------------------------------------------
// The timetable: the six times as rows; the running prayer's row fills with
// gold as its time passes and says how long is left; the next is marked.
// ---------------------------------------------------------------------------
export const ListClock: React.FC<ClockProps> = ({ times, now, tz, shown, next, left, soon }) => {
    const t0 = now.getTime();
    const runKey = shown?.key ?? null;
    const pct = shown ? Math.min(100, Math.max(0, ((t0 - shown.at.getTime()) / (shown.endsAt.getTime() - shown.at.getTime())) * 100)) : 0;
    return (
        <ol className="ck-list" aria-label={t('Бүгүнкү намаз убактылары')}>
            {PRAYER_ORDER.map(k => {
                const running = k === runKey;
                const isNext = !running && k === next.key;
                const past = !running && times[k].getTime() <= t0 && !(runKey === 'isha' && k !== 'isha' && t0 < times.fajr.getTime());
                return (
                    <li key={k} data-running={running || undefined} data-next={isNext || undefined} data-past={past || undefined} data-rise={k === 'sunrise' || undefined}>
                        {running && <span className="ck-list-fill" style={{ width: `${pct}%` }} aria-hidden="true" />}
                        <span className="ck-list-name font-display">{PRAYER_NAMES[k]}</span>
                        <span className="ck-list-note">
                            {running ? <><em>{t('азыр')}</em> · <span data-soon={soon || undefined}><Left ms={left} /></span></> : isNext ? <em>{t('кийинки')}</em> : null}
                        </span>
                        <span className="ck-list-time font-display tabular">{clock(times[k], tz)}</span>
                    </li>
                );
            })}
        </ol>
    );
};

/** The four, side by side for choosing: one tap changes the clock. */
export const ClockChooser: React.FC = () => {
    const [style, setStyle] = useClockStyle();
    return (
        <div className="ck-choose" role="radiogroup" aria-label={t('Сааттын түрү')}>
            <span className="eyebrow">{t('Сааттын түрү')}</span>
            {CLOCK_STYLES.map(s => (
                <button key={s.id} type="button" role="radio" aria-checked={style === s.id} data-on={style === s.id || undefined} onClick={() => setStyle(s.id)}>{s.name()}</button>
            ))}
        </div>
    );
};
