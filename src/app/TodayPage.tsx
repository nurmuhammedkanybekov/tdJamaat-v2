// Бүгүн: the reason to open the app every day. The prayer times where you
// are, the tasbihat whose time it is, an ayah of the day with its meaning,
// where you stopped in the Quran, today's zikr, your jamaat week — and, for
// a captain or the admin, how the houses stand.
import { useStanding } from './useStanding';
import { Skyline } from '../components/Skyline';
import React, { Suspense, lazy, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronRight, Clock3, Compass, MapPin, MoonStar, PenLine } from 'lucide-react';
import { Crown, Horn, Mark, Medallion, OrnamentDivider } from '../components/Ornament';
import { Arch } from '../components/Arch';
import type { Theme } from '../theme';
import { useNow } from '../hooks/useNow';
import { loadCity } from '../utils/city';
import type { City, PrayerKey } from '../utils/prayer';
import { PRAYER_NAMES, PRAYER_ORDER, clock, nextPrayer, prayerNow, prayerTimes, tahajjudFor } from '../utils/prayer';
import { formatHijri, isRamadan } from '../utils/hijri';
import { hijriOf, holyDaysOf, shift, sunnahFast } from '../utils/islamicCalendar';
import { loadCalendar } from './fasting';
import { useTahajjud, tonightKey } from './tahajjudStore';
import { CampInvite } from './CampInvite';
import { currentRound } from '../utils/tahajjud';
import { TodayPlans } from './TodayPlans';
import { FirstSteps } from './FirstSteps';
import { loadZikr, todayTotal } from '../utils/zikr';
import { calculateHouseRating } from '../utils/scoring';
import { weekComplete } from '../utils/insights';
import { formatWeekRange } from '../utils/weekDates';
import { DayChallenges } from './DayChallenges';
import { useMyMemberId } from './myPerson';
import { withReload } from '../lazyLoad';
import { t, dateLocale } from '../i18n';
import { AppFrame, Section } from './AppFrame';
import { AppContext } from './context';
import { dutyOf } from './duty';
import { useSelf } from './self';
import { go } from './route';
import { TASBIHAT_ORDER, currentPrayer } from './tasbihat';
import type { Ayah, Rendering, Surah } from './quranData';
import { ayahOfDay, loadIndex, loadSurah, loadTranslation, plainMeaning, translationLang } from './quranData';
import { loadLastRead, loadMarkedAt, loadMode } from './quranStore';
import { resumeOf } from '../utils/quranResume';
import { khatmOf } from '../utils/quranKhatm';
import { juzOf } from './quranPages';
import { loadPractice, pagesOn, tasbihatDone } from './practice';
import { WeekCard } from './MyWeek';
import { MemberSummary } from './MemberResults';
import { takeAuthError } from '../services/memberService';
import { useWeekTotals } from './useWeekTotals';
import { NewsTeaser } from './Community';
import { DayCalendar } from './DayCalendar';

const CitySheet = lazy(withReload(() => import('../components/CitySheet').then(m => ({ default: m.CitySheet }))));

const KY_DAYS = ['Жекшемби', 'Дүйшөмбү', 'Шейшемби', 'Шаршемби', 'Бейшемби', 'Жума', 'Ишемби'];
const KY_MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const weekday = (d: Date) => (dateLocale() ? d.toLocaleDateString(dateLocale()!, { weekday: 'long' }) : KY_DAYS[d.getDay()]);
const dayMonth = (d: Date) => (dateLocale() ? d.toLocaleDateString(dateLocale()!, { day: 'numeric', month: 'long' }) : `${d.getDate()}-${KY_MONTHS[d.getMonth()]}`);

/** Time left, in words so it can't be read as a clock: «1 саат 20 мүн», «44 мүн». */
/** "3 h 54 min" ("3 саат 54 мүн"). */
const dur = (ms: number) => { const m = Math.max(0, Math.ceil(ms / 60000)), h = Math.floor(m / 60); return `${h > 0 ? `${h} ${t('саат')} ` : ''}${m % 60} ${t('мүн')}`; };


const RowLink: React.FC<{ onClick: () => void; eyebrow?: string; title: React.ReactNode; sub?: React.ReactNode; mark?: React.ReactNode }> = ({ onClick, eyebrow, title, sub, mark }) => (
    <button onClick={onClick} className="row-link w-full text-left py-4 px-1 flex items-center gap-4" style={{ borderBottom: '1px solid var(--border)' }}>
        {mark}
        <span className="flex-1 min-w-0">
            {eyebrow && <span className="eyebrow block mb-1">{eyebrow}</span>}
            <span className="block font-display text-[1.35rem] leading-tight" style={{ color: 'var(--text-primary)' }}>{title}</span>
            {sub && <span className="block text-[0.85rem] mt-0.5" style={{ color: 'var(--text-muted)' }}>{sub}</span>}
        </span>
        <ChevronRight className="w-4 h-4 flex-shrink-0" style={{ color: 'var(--gold)' }} />
    </button>
);

/** The ayah of the day, with its meaning. */
const DailyAyah: React.FC<{ now: Date }> = ({ now }) => {
    const [state, setState] = useState<{ surah: Surah; ayah: number; text: Ayah; meaning: Rendering | null } | null>(null);
    const day = now.toDateString();
    useEffect(() => {
        let alive = true;
        (async () => {
            const index = await loadIndex();
            const at = ayahOfDay(new Date(day));
            const [rows, tr] = await Promise.all([loadSurah(at.surah), loadTranslation(at.surah).catch(() => null)]);
            if (alive) setState({ surah: index[at.surah - 1], ayah: at.ayah, text: rows[at.ayah - 1], meaning: tr?.[at.ayah - 1] ?? null });
        })().catch(() => undefined);
        return () => { alive = false; };
    }, [day]);
    if (!state) return <div className="py-10 flex justify-center"><div className="skeleton h-1 w-24" /></div>;
    return (
        <div className="ayah-page">
            <span className="ayah-medallion" aria-hidden="true"><Medallion size={380} /></span>
            <span className="ayah-corner" aria-hidden="true" /><span className="ayah-corner is-r" aria-hidden="true" />
            <p dir="rtl" lang="ar" className="quran-text text-center text-[1.75rem] sm:text-[2.05rem] leading-[2.1]" style={{ color: 'var(--text-primary)' }}>{state.text[0]}</p>
            {state.meaning && <p className="mt-4 text-[1rem] leading-relaxed text-center max-w-[36rem] mx-auto" lang={translationLang()} style={{ color: 'var(--text-secondary)' }}>{plainMeaning(state.meaning[0])}</p>}
            <div className="text-center mt-3">
                <button onClick={() => go(`#/quran/${state.surah.n}:${state.ayah}`)} className="hit text-[0.72rem] tracking-[0.18em] uppercase transition-colors hover:text-[var(--gold)]" style={{ color: 'var(--text-muted)' }}>
                    {state.surah.name} · {state.surah.n}:{state.ayah}
                </button>
            </div>
        </div>
    );
};

/** A captain's or the admin's week, the first thing under the sky: what is
 *  still to do, and one tap to do it (the entry form, or who is missing). */
const DutyLine: React.FC = () => {
    const { signedIn, data, houseId, houseName, role } = useContext(AppContext);
    const d = signedIn ? dutyOf(data, role, houseId) : null;
    if (!d) return null;
    const todo = !d.entered && !d.locked;
    // The heading names who and which week; the line says only the state.
    const who = [d.kind === 'captain' ? t('Капитан') : t('Админ'), d.kind === 'captain' ? houseName : null, t('{0}-апта', d.week)].filter(Boolean).join(' · ');
    const say = d.kind === 'captain'
        ? (d.entered ? t('Киргизилди') : d.locked ? t('Апта жабылды') : t('Киргизиле элек'))
        : (d.entered ? t('Баары киргизди') : t('{0} / {1} үй киргизди', d.done, d.total));
    const to = d.kind === 'captain' && todo ? '#/overview?do=enter' : '#/overview';
    const act = d.kind === 'captain' ? (todo ? t('Киргизүү') : t('Жыйынтыктар')) : (todo ? t('Карап чыгуу') : t('Жыйынтыктар'));
    return (
        <div className="duty" data-todo={todo || undefined}>
            <span className="duty-k eyebrow">{who}</span>
            <span className="duty-say">{!todo && <Check className="w-3.5 h-3.5" strokeWidth={2.2} aria-hidden="true" />}{say}</span>
            <button type="button" className={todo ? 'bar-act duty-go' : 'duty-link'} onClick={() => go(to)}>
                {todo && d.kind === 'captain' && <PenLine className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />}{act}{!todo && <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />}
            </button>
        </div>
    );
};

/** For a captain or the admin: the latest week of the jamaat. */
const Jamaat: React.FC = () => {
    const { signedIn, data, houseId, houseName, role, member } = useContext(AppContext);
    const week = data?.weeks[data.weeks.length - 1];
    const ranking = useMemo(() => {
        if (!week) return [];
        return week.teams.filter(tm => tm.submitted).map(tm => ({ id: tm.id, name: tm.name, rating: calculateHouseRating(tm) })).sort((a, b) => b.rating - a.rating);
    }, [week]);
    if (!signedIn) {
        if (member?.status === 'linked') {
            return (
                <div>
                    <div className="pt-4 flex items-baseline justify-between gap-3">
                        <span className="font-display text-[1.4rem]" style={{ color: 'var(--text-primary)' }}>{member.link.name} <span className="text-[1rem]" style={{ color: 'var(--text-muted)' }}>· {member.link.houseName}</span></span>
                    </div>
                    <MemberSummary link={member.link} />
                </div>
            );
        }
        if (member?.status === 'unlinked') {
            return (
                <RowLink onClick={() => go('#/account')} title={member.name} sub={t('Жеке аккаунт. Жамааттын мүчөсү болсоңуз, капитаныңызга {0} дарегин айтыңыз.', member.email)} />
            );
        }
        return null;
    }
    if (!week) return <RowLink onClick={() => go('#/overview')} title={t('Жыйынтыктар')} />;
    const mine = houseId ? ranking.findIndex(r => r.id === houseId) : -1;
    const filled = week.teams.filter(tm => tm.submitted).length;
    const dates = formatWeekRange(week.startDate ?? null, week.endDate ?? null);
    return (
        <div>
            <RowLink
                onClick={() => go('#/overview')}
                eyebrow={`${t('{0}-апта', week.weekNumber)}${dates ? ` · ${dates}` : ''}`}
                title={ranking[0] ? t('Алдыда: {0}', ranking[0].name) : t('Жыйынтыктар')}
                sub={weekComplete(week) ? t('Апта жабылды') : t('{0} / {1} үй толтурду', filled, week.teams.length)}
            />
            {role === 'leader' && houseName && (
                <RowLink
                    onClick={() => go('#/overview')}
                    title={mine >= 0 ? t('{0}: {1}-орун', houseName, mine + 1) : t('{0}: толтура элек', houseName)}
                    sub={mine >= 0 ? t('{0} упай', ranking[mine].rating.toFixed(1)) : t('Ушул аптанын маалыматын киргизиңиз')}
                />
            )}
        </div>
    );
};

/** The whole day as a ring: midnight below, noon above, the sky's colours
 *  around it (night, dawn, day, dusk), each prayer a diamond at its hour,
 *  the running prayer's time in gold, and the sun or the moon where we are. */
const DayDial: React.FC<{ times: Record<PrayerKey, Date>; now: Date; span: [Date, Date] | null; focus: PrayerKey; nextAt: Date; night: { from: Date; to: Date; midnight: Date; running: boolean }; nightLabel: string }> = ({ times, now, span, focus, night, nightLabel }) => {
    const R = 94;
    const mins = (d: Date) => d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
    // Turned with the sun: Dhuhr (the sun at its height) stands at the top
    // centre, sunrise and maghrib level on either side, the night below.
    const noon = mins(times.dhuhr);
    const ang = (d: Date) => ((((mins(d) - noon) / 1440) * 360) % 360 + 360) % 360;
    const pt = (a: number, r = R) => { const rad = (a - 90) * Math.PI / 180; return [100 + r * Math.cos(rad), 100 + r * Math.sin(rad)]; };
    const arc = (from: Date, to: Date, r = R) => {
        const a0 = ang(from); let a1 = ang(to); if (a1 <= a0) a1 += 360;
        const [x0, y0] = pt(a0, r), [x1, y1] = pt(a1, r);
        return `M${x0.toFixed(2)},${y0.toFixed(2)} A${r},${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(2)},${y1.toFixed(2)}`;
    };
    const day = mins(now) >= mins(times.sunrise) && mins(now) < mins(times.maghrib);
    const [sx, sy] = pt(ang(now));
    // The sky in one line, in gold only: the night as a row of fine dots (the
    // stars), dawn and dusk as a broken line, the daylight as a solid one.
    const bands: Array<[Date, Date, string]> = [
        [times.isha, times.fajr, 'is-night'], [times.fajr, times.sunrise, 'is-twilight'], [times.sunrise, times.maghrib, 'is-day'], [times.maghrib, times.isha, 'is-twilight']
    ];
    const rays = Array.from({ length: 8 }, (_, i) => i * 45);
    // Tahajjud on an inner track: the last third of the night as a fine line
    // set with small stars, its name written along it, glowing while it runs.
    const RN = 86;
    const n0 = ang(night.from); let n1 = ang(night.to); if (n1 <= n0) n1 += 360;
    const nStars = Math.max(2, Math.round((n1 - n0) / 7)) + 1;
    const stars = Array.from({ length: nStars }, (_, i) => n0 + ((n1 - n0) * i) / (nStars - 1));
    const star = (a: number, r: number, s: number) => { const [x, y] = pt(a, r); return `M${x},${y - s} L${x + s * .28},${y - s * .28} L${x + s},${y} L${x + s * .28},${y + s * .28} L${x},${y + s} L${x - s * .28},${y + s * .28} L${x - s},${y} L${x - s * .28},${y - s * .28} Z`; };
    const [mx, my] = pt(ang(night.midnight), RN);
    // The name along the arc, upright: in the lower half the path runs backwards.
    const mid = ((n0 + n1) / 2) % 360, low = mid > 90 && mid < 270, rt = RN - 4.2;
    const [tx0, ty0] = pt(low ? n1 : n0, low ? rt + 2.4 : rt), [tx1, ty1] = pt(low ? n0 : n1, low ? rt + 2.4 : rt);
    const namePath = `M${tx0.toFixed(2)},${ty0.toFixed(2)} A${low ? rt + 2.4 : rt},${low ? rt + 2.4 : rt} 0 ${n1 - n0 > 180 ? 1 : 0} ${low ? 0 : 1} ${tx1.toFixed(2)},${ty1.toFixed(2)}`;
    return (
        <svg viewBox="0 0 200 200" className="dial-ring day-dial" aria-hidden="true">
            <circle cx="100" cy="100" r={R + 5.5} className="dd-frame" />
            {bands.map(([f, to, c], i) => <path key={i} d={arc(f, to)} className={`dd-band ${c}`} />)}
            {Array.from({ length: 24 }, (_, h) => h % 6 === 0 ? null : <line key={h} x1="100" x2="100" y1={100 - R - 5.5} y2={100 - R - 3.6} transform={`rotate(${h * 15 - noon / 4} 100 100)`} className="dd-tick" />)}
            <g className={`dd-night ${night.running ? 'is-running' : ''}`}>
                <path id="dd-night-arc" d={arc(night.from, night.to, RN)} className="dd-night-line" />
                <path id="dd-night-text" d={namePath} fill="none" stroke="none" />
                <text className="dd-night-name"><textPath href="#dd-night-text" startOffset="50%" textAnchor="middle">{nightLabel}</textPath></text>
                {stars.map((a, i) => <path key={i} d={star(a, RN, i === 0 ? 2.1 : 1.1)} className={`dd-star ${i === 0 ? 'is-first' : ''}`} style={{ animationDelay: `${i * 0.35}s` }} />)}
                <g transform={`rotate(45 ${mx} ${my})`}><rect x={mx - 1.3} y={my - 1.3} width="2.6" height="2.6" className="dd-midnight" /></g>
            </g>
            {/* The sun's own road, and at night the moon's: drawn behind it as it
                goes — from sunrise (or from maghrib) to where it is now. Nothing
                is drawn ahead: the way still to go stays the sky's plain line. */}
            <path d={arc(day ? times.sunrise : times.maghrib, now, R)} className={`dd-trail ${day ? 'is-sun' : 'is-moon'}`} />
            {/* The prayer whose time it is, as a window on the ring: the part gone
                filled in gold, the part left an outline — how much time is left, at a glance. */}
            {span && span[1].getTime() > now.getTime() && <>
                <path d={arc(span[0], span[1], R)} className="dd-win" />
                {now.getTime() > span[0].getTime() && <path d={arc(span[0], now, R)} className="dd-win-done" />}
            </>}
            {PRAYER_ORDER.map(k => {
                const [x, y] = pt(ang(times[k])); const big = k === focus; const s2 = big ? 4.2 : 2.5;
                // Sunrise is not a prayer: a small sun, not a diamond.
                if (k === 'sunrise' && !big) return <g key={k} className={`dd-rise ${times[k].getTime() <= now.getTime() ? 'is-past' : ''}`}><circle cx={x} cy={y} r="1.9" />{[0, 60, 120, 180, 240, 300].map(r => <line key={r} x1={x} y1={y - 2.9} x2={x} y2={y - 3.9} transform={`rotate(${r} ${x} ${y})`} />)}</g>;
                return (
                    <g key={k} transform={`rotate(45 ${x} ${y})`} className={`dd-gem ${big ? 'is-focus' : ''} ${times[k].getTime() <= now.getTime() ? 'is-past' : ''}`}>
                        {big && <rect x={x - s2 - 2.2} y={y - s2 - 2.2} width={(s2 + 2.2) * 2} height={(s2 + 2.2) * 2} className="dd-gem-ring" />}
                        <rect x={x - s2} y={y - s2} width={s2 * 2} height={s2 * 2} />
                    </g>
                );
            })}
            <g className={`dd-body ${day ? 'is-sun' : 'is-moon'}`} transform={`translate(${sx.toFixed(2)} ${sy.toFixed(2)})`}>
                {day ? <>
                    {rays.map(r => <line key={r} x1="0" y1="-5.4" x2="0" y2="-7.6" transform={`rotate(${r})`} className="dd-ray" />)}
                    <circle r="3.6" className="dd-sun" />
                </> : <path d="M1.8,-4.6 A4.9,4.9 0 1 0 1.8,4.6 A3.7,3.7 0 1 1 1.8,-4.6 Z" className="dd-moon" />}
            </g>
        </svg>
    );
};

/** The day as a path: the six times on a line, the part already gone in gold,
 *  a light where we are now. */
const DayPath: React.FC<{ times: Record<PrayerKey, Date>; now: Date; tz: string; next: PrayerKey }> = ({ times, now, tz, next }) => {
    // Six stations at even steps, each diamond right above its name; the day
    // runs between them by the clock, so "now" sits where it truly is
    // between two prayers. The road gone is a fine gold line; ahead, a hairline.
    const keys = PRAYER_ORDER;
    const t0 = now.getTime();
    let pos = 0;
    for (let i = 0; i < keys.length - 1; i++) {
        const a = times[keys[i]].getTime(), b = times[keys[i + 1]].getTime();
        if (t0 >= b) pos = i + 1;
        else if (t0 >= a) { pos = i + (t0 - a) / (b - a); break; }
    }
    const between = t0 > times[keys[0]].getTime() && t0 < times[keys[keys.length - 1]].getTime();
    const pct = (pos / (keys.length - 1)) * 100;
    return (
        <div className="dp2" aria-label={t('Бүгүнкү намаз убактылары')}>
            <div className="dp2-track" aria-hidden="true">
                <span className="dp2-line"><i style={{ width: `${pct}%` }} /></span>
                {between && <span className="dp2-now" style={{ left: `${pct}%` }} />}
            </div>
            <ol className="dp2-stations">
                {keys.map(k => {
                    const past = times[k].getTime() <= t0;
                    const isNext = k === next;
                    return (
                        <li key={k} data-past={past || undefined} data-next={isNext || undefined} data-rise={k === 'sunrise' || undefined}>
                            <i className="dp2-gem" aria-hidden="true" />
                            <span className="dp2-name">{PRAYER_NAMES[k]}</span>
                            <span className="dp2-time font-display tabular">{clock(times[k], tz)}</span>
                        </li>
                    );
                })}
            </ol>
        </div>
    );
};

/* ── The close of the day: three gates ─────────────────────────────────── */
// Three engraved arches side by side, each a door with its own medallion and
// a line that is alive: my page (my initial, my house), the jamaat (where my
// house stands this week), the challenges (tonight's Tahajjud count).

const DayGates: React.FC<{ name: string | null; houseName: string | null; mine: boolean; foot: string }> = ({ name, houseName, mine, foot }) => {
    const { data, houseId, member } = useContext(AppContext);
    const [th] = useTahajjud();
    const round = currentRound(th, tonightKey(), loadCalendar().offset);
    const live = round && round.status !== 'over' ? round : null;
    // Among all houses (a member's own data holds only their house).
    const place = useStanding(data, houseId ?? (member?.status === 'linked' ? member.link.houseId : null))?.place ?? 0;
    const initial = (name ?? '').trim().charAt(0).toUpperCase();
    return (
        <nav className="dg" aria-label={t('Бөлүмдөр')}>
            <span className="dg-crown" aria-hidden="true"><i /><Horn size={26} strokeWidth={3.2} /><i /></span>
            <div className="dg-row">
                {(mine || name) && (
                    <button type="button" className="dg-gate" onClick={() => go('#/house/me')}>
                        <Arch />
                        <span className="dg-med"><b className="font-display">{initial || '·'}</b></span>
                        <b className="dg-name font-display"><span className="db-long">{t('Менин барагым')}</span><span className="db-short">{t('Барагым')}</span></b>
                        <small>{houseName ?? name}</small>
                    </button>
                )}
                <button type="button" className="dg-gate" onClick={() => go('#/jamaat')}>
                    <Arch />
                    <span className="dg-med"><Mark size={22} /></span>
                    <b className="dg-name font-display">{t('Жамаат')}</b>
                    <small className="tabular">{place ? t('{0}-орун', place) : t('үйлөрдүн жарышы')}</small>
                </button>
                <button type="button" className="dg-gate" onClick={() => go('#/challenges')}>
                    <Arch />
                    <span className="dg-med">{live ? <b className="font-display tabular">{live.count}</b> : <MoonStar className="w-4 h-4" strokeWidth={1.4} />}</span>
                    <b className="dg-name font-display">{t('Чакырыктар')}</b>
                    <small className="tabular">{live ? t('Тахажжуд · {0}/{1}', live.count, live.goal) : t('Тахажжуд, ай чакырыгы')}</small>
                </button>
            </div>
            <p className="dg-foot"><i />{foot}<i /></p>
        </nav>
    );
};

/** On phones the hero fills exactly the screen between the header and the tab
 *  bar, measured on the device itself, so the mosque rests just above the bar. */
const useFitHero = () => {
    const ref = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => {
        const el = ref.current;
        if (!el) return;
        // Measured once, and again only when the width changes (a turn of the
        // phone): the browser bar sliding or the keyboard opening must not make
        // the page jump while it is scrolled or typed in.
        let w = -1;
        const fit = () => {
            if (window.innerWidth === w) return;
            w = window.innerWidth;
            if (w >= 1024) { el.style.minHeight = ''; return; }
            const top = el.getBoundingClientRect().top + window.scrollY;
            const bar = document.querySelector<HTMLElement>('nav.tabbar');
            const barH = bar && bar.offsetHeight ? bar.offsetHeight : 0;
            el.style.minHeight = `${Math.max(0, Math.round(window.innerHeight - top - barH - 6))}px`;
        };
        fit();
        const late = window.setTimeout(() => { w = -1; fit(); }, 400);
        window.addEventListener('resize', fit);
        window.addEventListener('orientationchange', fit);
        return () => { window.clearTimeout(late); window.removeEventListener('resize', fit); window.removeEventListener('orientationchange', fit); };
    }, []);
    return ref;
};

export const TodayPage: React.FC<{ theme: Theme; onToggleTheme: () => void }> = ({ theme, onToggleTheme }) => {
    const heroRef = useFitHero();
    const now = useNow(30_000);
    const [city, setCity] = useState<City>(loadCity);
    const [sheet, setSheet] = useState(false);
    const [authError] = useState(takeAuthError);
    const times = useMemo(() => prayerTimes(city, now), [city, now]);
    const tahajjud = useMemo(() => tahajjudFor(city, now), [city, now]);
    const next = nextPrayer(city, now);
    // While a prayer's time is running, the page shows that prayer and when
    // its time ends; between sunrise and Dhuhr, the next one and how long.
    const hijri = hijriOf(now, loadCalendar().offset);
    // A holy night begins the evening before its date: it shows the day it falls on.
    const offset = loadCalendar().offset;
    const tomorrow = shift(now, 1);
    // After midnight and before Fajr the night that began last evening is still tonight.
    const tonight = (times.fajr && now.getTime() < times.fajr.getTime() ? holyDaysOf(hijri, now) : holyDaysOf(hijriOf(tomorrow, offset), tomorrow)).find(x => x.kind === 'night');
    const holy = holyDaysOf(hijri, now).find(x => x.kind !== 'night');
    // A sunnah fast is today's until maghrib; after it, tomorrow's is the one to name.
    const evening = !!times.maghrib && now.getTime() >= times.maghrib.getTime();
    const sunnah = evening ? null : sunnahFast(now, hijri);
    const sunnahNext = evening ? sunnahFast(tomorrow, hijriOf(tomorrow, offset)) : null;
    const ramadan = isRamadan(hijri);
    const hour = prayerNow(city, now);
    const shown = hour.active ?? null;
    // The next moment that matters: the end of the running prayer's time (the
    // next prayer, or sunrise after Fajr), or the next prayer if none runs.
    const goal = shown ? { key: shown.endsKey, at: shown.endsAt } : next;
    const focus = shown ?? next;
    const left = goal.at.getTime() - now.getTime();
    // The minutes left count only near the end: within two hours.
    const soon = left <= 2 * 3600000;
    const prayer = currentPrayer(city, now);
    const practice = loadPractice();
    const zikr = loadZikr();
    const last = loadLastRead();
    const resume = resumeOf({ opened: last, marked: loadMarkedAt(), read: khatmOf(practice.pages).round });
    const byMark = resume.from === 'marked';
    const totals = useWeekTotals();
    const { member, signedIn } = useContext(AppContext);
    const linked = member?.status === 'linked' ? member.link : null;
    const myMember = useMyMemberId();
    const { self } = useSelf();
    const zikrToday = todayTotal(zikr);
    const readToday = TASBIHAT_ORDER.filter(p => tasbihatDone(practice, p, now)).length;
    const doneNow = tasbihatDone(practice, prayer, now);

    const hero = (
        <div ref={heroRef} className="monument today-hero relative flex flex-col items-center text-center pt-14 sm:pt-10 pb-6 sm:pb-12">
            <Crown className="draw-in h-auto w-[min(12rem,52%)]" style={{ color: 'var(--gold)' }} />
            <div className="eyebrow mt-4 inline-flex items-center gap-2.5" style={{ color: 'var(--gold)' }}><span className="greet-horn" aria-hidden="true"><Horn size={18} strokeWidth={4} /></span>{linked ? t('Ассалому алейкум, {0}', linked.name) : `${weekday(now)} · ${dayMonth(now)}`}<span className="greet-horn" aria-hidden="true"><Horn size={18} strokeWidth={4} /></span></div>
            <div className="text-[0.85rem] italic mt-1.5" style={{ color: 'var(--text-muted)' }}>
                {linked && `${weekday(now)}, ${dayMonth(now)} · `}<button onClick={() => go('#/calendar')} className="hijri-link">{hijri ? formatHijri(hijri) : t('Календарь')}</button>{ramadan && <span style={{ color: 'var(--gold)' }}> · {t('Рамазан мубарак')}</span>}
                {!ramadan && (holy || tonight || sunnah || sunnahNext) && <button onClick={() => go('#/calendar')} className="hijri-link hijri-sep" style={{ color: 'var(--gold)' }}>{tonight && (!holy || now.getHours() >= 12) ? t('бүгүн кечинде: {0}', tonight.name()) : holy ? holy.name() : sunnah ? t('сүннөт орозо күнү') : t('эртең сүннөт орозо')}</button>}
            </div>
            {/* The hour as a dial: the шырдак medallion turning behind it, a gold
                ring that fills as the prayer's time passes, the prayer inside. */}
            <div className="dial mt-5" role="timer" data-sky-cover>
                <span className="dial-medallion" aria-hidden="true"><Medallion size={430} className="spin-slow" /></span>
                <span className="hero-glow" aria-hidden="true" />
                <DayDial times={times} now={now} span={shown ? [shown.at, shown.endsAt] : null} focus={focus.key} nextAt={next.at} night={tahajjud} nightLabel={`${t('Тахажжуд')} ${clock(tahajjud.from, city.tz)}`} />
                <div className="dial-in">
                    {/* One thing, said plainly: the prayer whose time it is (or
                        the next one), its time, and the minutes left only
                        when they are few enough to matter. */}
                    <div className="eyebrow" style={{ color: 'var(--gold)' }}>{shown ? t('Азыр') : t('Кийинки намаз')}</div>
                    <h1 key={focus.key} className="font-display leading-[1] text-[3.55rem] sm:text-[4.9rem] dial-name">{PRAYER_NAMES[focus.key]}</h1>
                    {/* Below the name: its hours and what comes next, so the name itself stands at the ring's centre. */}
                    <div className="dial-below">
                    <div className="font-display tabular text-[1.25rem] sm:text-[1.5rem]" style={{ color: 'var(--text-primary)' }}>
                        {shown ? <>{clock(shown.at, city.tz)}<span style={{ color: 'var(--text-muted)' }}> – </span>{clock(shown.endsAt, city.tz)}</> : clock(next.at, city.tz)}
                    </div>
                    {/* What comes next, always: in gold when it is near. */}
                    {left > 0 && <div className="mt-2 text-[0.88rem] sm:text-[0.95rem] dial-left is-one" data-soon={soon || undefined}>{!shown ? t('{0} калды', dur(left)) : goal.key === 'sunrise' ? t('Күн чыкканга {0} калды', dur(left)) : ramadan && goal.key === 'maghrib' ? t('Ифтарга {0} калды', dur(left)) : t('{0} намазына {1}', PRAYER_NAMES[goal.key], dur(left))}</div>}
                    </div>
                </div>
            </div>
            <DayPath times={times} now={now} tz={city.tz} next={shown ? shown.key : next.key} />
            {/* The almanac line: the day's times, the Qibla, the city, as one
                engraved row rather than a pair of generic buttons. */}
            <nav className="almanac mt-7" aria-label={t('Намаз')}>
                <button onClick={() => go('#/namaz')}><Clock3 className="w-[1.05rem] h-[1.05rem]" strokeWidth={1.4} /><span>{t('Намаз убактылары')}</span></button>
                <button onClick={() => go('#/qibla')}><Compass className="w-[1.05rem] h-[1.05rem]" strokeWidth={1.4} /><span>{t('Кыбла')}</span></button>
                <button onClick={() => setSheet(true)} title={t('шаарды алмаштыруу')}><MapPin className="w-[1.05rem] h-[1.05rem]" strokeWidth={1.4} /><span>{city.name}</span></button>
            </nav>
            {/* The horizon: the sky of the day above, the day's work below. */}
            <Skyline />
        </div>
    );

    return (
        <AppFrame page="today" title={t('Менин күнүм')} hero={hero} theme={theme} onToggleTheme={onToggleTheme}>
            <div className="max-w-[46rem] mx-auto">
                <DutyLine />
                {/* The camp's invitation, once: until one registers or says no. */}
                <CampInvite />
                {authError && (
                    <div role="alert" className="mt-6 px-4 py-3 text-[0.92rem]" style={{ borderLeft: '2px solid var(--danger)', color: 'var(--text-secondary)' }}>
                        {authError.text}
                        <div className="text-[0.75rem] mt-1" style={{ color: 'var(--text-muted)' }}>{authError.detail}</div>
                        <button onClick={() => go('#/kiruu')} className="text-[0.72rem] tracking-[0.16em] uppercase mt-2" style={{ color: 'var(--gold)' }}>{t('Кирүүнү текшерүү')} →</button>
                    </div>
                )}

                {/* What the hour asks for, as three columns: this prayer's tasbihat
                    (a diamond that fills once read), the 33 · 33 · 34, the Quran. */}
                <Section eyebrow={t('Азыр · {0}', PRAYER_NAMES[prayer])}>
                    <div className="now3">
                        <button onClick={() => go(`#/tasbihat/${prayer}`)} className="now3-col">
                            <span className={`now3-gem ${doneNow ? 'is-done' : ''}`} aria-hidden="true">{doneNow && <Check className="w-4 h-4" strokeWidth={2} />}</span>
                            <span className="now3-t font-display">{t('Тасбихат')}</span>
                            <span className="now3-s">{doneNow ? t('Окулду · {0} / 5', readToday) : t('Бүгүн {0} / 5', readToday)}</span>
                        </button>
                        <button onClick={() => go('#/zikr/namaz')} className="now3-col">
                            <span className="now3-n font-display tabular" aria-hidden="true">33</span>
                            <span className="now3-t font-display">{t('Тасбих')}</span>
                            <span className="now3-s tabular">33 · 33 · 34</span>
                        </button>
                        {/* Where the reading goes on: after the pages marked read, or the place last opened (as on the Quran page). */}
                        <button onClick={() => go(byMark ? `#/quran/p/${resume.page}` : last ? (last.page && loadMode() !== 'surah' ? `#/quran/p/${last.page}` : `#/quran/${last.surah}:${last.ayah}`) : '#/quran')} className="now3-col">
                            <span className="now3-ar quran-text" aria-hidden="true">ق</span>
                            <span className="now3-t font-display">{byMark ? t('{0}-бет', resume.page) : last ? last.name : t('Куран')}</span>
                            <span className="now3-s">{byMark ? t('{0}-пара · бүгүн {1} бет', juzOf(resume.page), pagesOn(practice)) : last ? t('{0}-аят · бүгүн {1} бет', last.ayah, pagesOn(practice)) : t('Окуп баштоо')}</span>
                        </button>
                    </div>
                </Section>

                {/* The challenges, one quiet row: each a reminder that opens its page. */}
                <Section eyebrow={t('Чакырыктар')} action={<button type="button" className="eyebrow hit" style={{ color: 'var(--gold)' }} onClick={() => go('#/challenges')}>{t('Баары')}</button>}>
                    <DayChallenges memberId={myMember} tahajjudFrom={clock(tahajjud.from, city.tz)} tahajjudRunning={tahajjud.running} />
                </Section>

                {/* A newcomer's first steps (not for the staff logins). */}
                {!signedIn && <FirstSteps onCity={() => setSheet(true)} hasAccount={member?.status === 'linked' || member?.status === 'unlinked'} />}

                {/* Today's fast and tasks, from the calendar. */}
                <Section eyebrow={t('Бүгүнкү пландар')}>
                    <TodayPlans now={now} />
                </Section>

                {(linked || signedIn) && (
                    <Section eyebrow={t('Жамааттан кабар')}>
                        <NewsTeaser />
                    </Section>
                )}

                <OrnamentDivider className="mt-12 mb-2" />
                <Section eyebrow={t('Күндүн аяты')}>
                    <DailyAyah now={now} />
                </Section>

                {/* The jamaat week, in the captain's terms, as four large numbers. */}
                <Section eyebrow={t('Менин аптам')} action={<span className="text-[0.72rem]" style={{ color: 'var(--text-muted)' }}>{formatWeekRange(totals.start, totals.end)}</span>}>
                    <WeekCard totals={totals} synced={!!self} zikrToday={zikrToday} />
                </Section>

                <Section eyebrow={t('Акыркы төрт аптам')}>
                    <DayCalendar now={now} />
                </Section>

                {(linked || signedIn || member?.status === 'unlinked') && (
                    <Section eyebrow={linked ? t('Менин үйүм') : member?.status === 'unlinked' ? t('Аккаунт') : t('Жамаат')}>
                        <Jamaat />
                    </Section>
                )}

                {/* The page closes with the places one goes from here, in one line. */}
                
                {(linked || signedIn) && (
                    <DayGates name={linked?.name ?? self?.name ?? null} houseName={linked?.houseName ?? self?.houseName ?? null} mine={!!linked} foot={`${hijri ? formatHijri(hijri) : ''}${hijri ? ' · ' : ''}${city.name}`} />
                )}
            </div>
            {sheet && <Suspense fallback={null}><CitySheet onClose={() => setSheet(false)} onCityChange={c => setCity(c)} onTimetable={() => { setSheet(false); go('#/namaz'); }} /></Suspense>}
        </AppFrame>
    );
};
