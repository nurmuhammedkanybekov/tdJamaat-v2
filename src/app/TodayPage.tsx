import { skyAt } from '../utils/sky';
import { Skyline } from '../components/Skyline';
import { useStatsShown } from '../utils/statsPref';
import React, { Suspense, lazy, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Home as HomeIcon, Trophy, UserRound, Users, Check, ChevronRight, Clock3, Compass, MapPin, MoonStar, PenLine } from 'lucide-react';
import { Crown, Horn, Medallion } from '../components/Ornament';
import type { Theme } from '../theme';
import { useNow } from '../hooks/useNow';
import { loadCity } from '../utils/city';
import type { City, PrayerKey } from '../utils/prayer';
import { PRAYER_NAMES, PRAYER_ORDER, clock, nextPrayer, prayerNow, prayerTimes, tahajjudFor } from '../utils/prayer';
import { formatHijri, isRamadan } from '../utils/hijri';
import { hijriOf, holyDaysOf, shift, sunnahFast } from '../utils/islamicCalendar';
import { loadCalendar } from './fasting';
import { CampInvite } from './CampInvite';
import { DayToday } from './DayToday';
import { Line, Part } from './DayParts';
import { useStanding } from './useStanding';
import { useMemberData } from './memberData';
import { FirstSteps } from './FirstSteps';
import { loadZikr, todayTotal } from '../utils/zikr';
import { calculateHouseRating, calculateMemberScore } from '../utils/scoring';
import { formatWeekRange } from '../utils/weekDates';
import { DayChallenges } from './DayChallenges';
import { useMyMemberId } from './myPerson';
import { withReload } from '../lazyLoad';
import { t, dateLocale } from '../i18n';
import { AppFrame } from './AppFrame';
import { CalendarIcon, DhikrIcon, PrayerIcon, QuranIcon } from '../components/TabIcons';
import { AppContext } from './context';
import { dutyOf } from './duty';
import { useSelf } from './self';
import { go, toAccount } from './route';
import type { Ayah, Rendering, Surah } from './quranData';
import { ayahOfDay, loadIndex, loadSurah, loadTranslation, plainMeaning, translationLang } from './quranData';
import { loadPractice } from './practice';
import { loadLastRead } from './quranStore';
import { useSalah } from './salahStore';
import { WeekCard } from './MyWeek';
import { takeAuthError } from '../services/memberService';
import { useWeekTotals } from './useWeekTotals';
import { NewsTeaser } from './Community';
import { DayCalendar } from './DayCalendar';

const CitySheet = lazy(withReload(() => import('../components/CitySheet').then(m => ({ default: m.CitySheet }))));

const KY_DAYS = ['Жекшемби', 'Дүйшөмбү', 'Шейшемби', 'Шаршемби', 'Бейшемби', 'Жума', 'Ишемби'];
const KY_MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const weekday = (d: Date) => (dateLocale() ? d.toLocaleDateString(dateLocale()!, { weekday: 'long' }) : KY_DAYS[d.getDay()]);
const dayMonth = (d: Date) => (dateLocale() ? d.toLocaleDateString(dateLocale()!, { day: 'numeric', month: 'long' }) : `${d.getDate()}-${KY_MONTHS[d.getMonth()]}`);

const dur = (ms: number) => { const m = Math.max(0, Math.ceil(ms / 60000)), h = Math.floor(m / 60); return `${h > 0 ? `${h} ${t('саат')} ` : ''}${m % 60} ${t('мүн')}`.replace(/ /g, '\u00a0'); };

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
            <h2 className="ayah-day">{t('Күндүн аяты')}</h2>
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

const DutyLine: React.FC = () => {
    const { signedIn, data, houseId, houseName, role } = useContext(AppContext);
    const d = signedIn ? dutyOf(data, role, houseId) : null;
    if (!d) return null;
    const todo = !d.entered && !d.locked;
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

/** The doors to my page, my house and the jamaat. Numbers come from the last week that was filled in. */
const Jamaat: React.FC = () => {
    const { signedIn, data, houseId, houseName, role, member } = useContext(AppContext);
    const link = !signedIn && member?.status === 'linked' ? member.link : null;
    const { data: own } = useMemberData(!!link);
    const place = useStanding(data, houseId ?? link?.houseId ?? null);
    const mine = useMemo(() => {
        if (!link || !own) return null;
        for (let i = own.weeks.length - 1; i >= 0; i--) {
            const team = own.weeks[i].teams.find(x => x.id === link.houseId), me = team?.members.find(m => m.id === link.memberId);
            if (team?.submitted && me) return { week: own.weeks[i].weekNumber, me: me.excused ? null : calculateMemberScore(me), house: calculateHouseRating(team) };
        }
        return null;
    }, [own, link]);
    if (!signedIn && member?.status === 'unlinked') return <RowLink onClick={() => go('#/account')} title={member.name} sub={t('Жеке аккаунт. Жамааттын мүчөсү болсоңуз, капитаныңызга {0} дарегин айтыңыз.', member.email)} />;
    const week = signedIn ? data?.weeks[data.weeks.length - 1] : undefined, filled = week?.teams.filter(x => x.submitted) ?? [];
    const first = [...filled].map(x => ({ name: x.name, v: calculateHouseRating(x) })).sort((a, b) => b.v - a.v)[0];
    const open = (to: string) => () => go(to);
    return (
        <ul className="als">
            {(link || role === 'leader') && <Line icon={UserRound} name={t('Барагым')} note={mine?.me != null ? t('{0}-апта', mine.week) : link?.houseName ?? houseName ?? undefined} fig={mine?.me != null ? mine.me.toFixed(1) : undefined} onClick={open('#/house/me')} />}
            {link && <Line icon={HomeIcon} name={link.houseName} note={t('Үйүмдүн адамдары')} fig={mine ? mine.house.toFixed(1) : undefined} onClick={open('#/house')} />}
            {week && <Line icon={Trophy} name={t('Жыйынтык')} note={t('{0}-апта', week.weekNumber)} fig={<>{filled.length}<small>/{week.teams.length}</small></>} dim={!filled.length} onClick={open('#/overview')} />}
            <Line icon={Users} name={t('Жамаат')} note={place ? t('үйүңүз {0}-орунда', place.place) : first ? t('алдыда {0}', first.name) : t('үйлөрдүн жарышы')} fig={place ? place.place : first ? first.v.toFixed(1) : undefined} onClick={open('#/jamaat')} />
        </ul>
    );
};

const DayDial: React.FC<{ times: Record<PrayerKey, Date>; now: Date; span: [Date, Date] | null; focus: PrayerKey; nextAt: Date; night: { from: Date; to: Date; midnight: Date; running: boolean }; nightLabel: string }> = ({ times, now, span, focus, night, nightLabel }) => {
    const R = 94;
    const mins = (d: Date) => d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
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
    const bands: Array<[Date, Date, string]> = [
        [times.isha, times.fajr, 'is-night'], [times.fajr, times.sunrise, 'is-twilight'], [times.sunrise, times.maghrib, 'is-day'], [times.maghrib, times.isha, 'is-twilight']
    ];
    // 96 quarters of an hour, longer on the hour and longest on every sixth, as on the edge of a watch
    const marks = (k: number, a: number, b: number) => Array.from({ length: 96 }, (_, q) => q).filter(q => (q % 24 === 0 ? 2 : q % 4 === 0 ? 1 : 0) === k).map(q => { const [x0, y0] = pt(q * 3.75 - noon / 4, a), [x1, y1] = pt(q * 3.75 - noon / 4, b); return `M${x0.toFixed(2)} ${y0.toFixed(2)}L${x1.toFixed(2)} ${y1.toFixed(2)}`; }).join('');
    const RN = 86;
    const n0 = ang(night.from); let n1 = ang(night.to); if (n1 <= n0) n1 += 360;
    const nStars = Math.max(2, Math.round((n1 - n0) / 7)) + 1;
    const stars = Array.from({ length: nStars }, (_, i) => n0 + ((n1 - n0) * i) / (nStars - 1));
    const star = (a: number, r: number, s: number) => { const [x, y] = pt(a, r); return `M${x},${y - s} L${x + s * .28},${y - s * .28} L${x + s},${y} L${x + s * .28},${y + s * .28} L${x},${y + s} L${x - s * .28},${y + s * .28} L${x - s},${y} L${x - s * .28},${y - s * .28} Z`; };
    const [mx, my] = pt(ang(night.midnight), RN);
    const mid = ((n0 + n1) / 2) % 360, low = mid > 90 && mid < 270, rt = RN - 4.2;
    const [tx0, ty0] = pt(low ? n1 : n0, low ? rt + 2.4 : rt), [tx1, ty1] = pt(low ? n0 : n1, low ? rt + 2.4 : rt);
    const namePath = `M${tx0.toFixed(2)},${ty0.toFixed(2)} A${low ? rt + 2.4 : rt},${low ? rt + 2.4 : rt} 0 ${n1 - n0 > 180 ? 1 : 0} ${low ? 0 : 1} ${tx1.toFixed(2)},${ty1.toFixed(2)}`;
    return (
        <svg viewBox="0 0 200 200" className="dial-ring day-dial" aria-hidden="true">
            <defs>
                <radialGradient id="dd-orb"><stop className="dd-orb-in" /><stop offset=".55" className="dd-orb-mid" /><stop offset="1" className="dd-orb-out" /></radialGradient>
                <radialGradient id="dd-halo"><stop className="dd-orb-mid" stopOpacity=".55" /><stop offset="1" className="dd-orb-mid" stopOpacity="0" /></radialGradient>
            </defs>
            {bands.map(([f, to, c], i) => <path key={`e${i}`} d={arc(f, to)} className={`dd-enamel ${c} ${i === 3 ? 'is-dusk' : ''}`} />)}
            <circle cx="100" cy="100" r={R + 4} className="dd-frame" /><circle cx="100" cy="100" r={R - 4} className="dd-frame" />
            <path d={marks(0, R + 5.6, R + 6.8)} className="dd-tick is-quarter" /><path d={marks(1, R + 5.6, R + 8)} className="dd-tick" /><path d={marks(2, R + 5.6, R + 9.6)} className="dd-tick is-long" />
            {bands.map(([f, to, c], i) => <path key={i} d={arc(f, to)} className={`dd-band ${c}`} />)}
            <g className={`dd-night ${night.running ? 'is-running' : ''}`}>
                <path id="dd-night-arc" d={arc(night.from, night.to, RN)} className="dd-night-line" />
                <path id="dd-night-text" d={namePath} fill="none" stroke="none" />
                <text className="dd-night-name"><textPath href="#dd-night-text" startOffset="50%" textAnchor="middle">{nightLabel}</textPath></text>
                {stars.map((a, i) => <path key={i} d={star(a, RN, i === 0 ? 2.1 : 1.1)} className={`dd-star ${i === 0 ? 'is-first' : ''}`} style={{ animationDelay: `${i * 0.35}s` }} />)}
                <g transform={`rotate(45 ${mx} ${my})`}><rect x={mx - 1.3} y={my - 1.3} width="2.6" height="2.6" className="dd-midnight" /></g>
            </g>
            <path d={arc(day ? times.sunrise : times.maghrib, now, R)} className={`dd-trail ${day ? 'is-sun' : 'is-moon'}`} />
            {span && span[1].getTime() > now.getTime() && <>
                <path d={arc(span[0], span[1], R)} className={`dd-win ${focus === 'isha' ? 'is-night' : ''}`} />
                {now.getTime() > span[0].getTime() && <path d={arc(span[0], now, R)} className="dd-win-done" />}
            </>}
            {PRAYER_ORDER.map(k => {
                const [x, y] = pt(ang(times[k])); const big = k === focus; const s2 = big ? 4.2 : 2.5;
                if (k === 'sunrise' && !big) return <g key={k} className={`dd-rise ${times[k].getTime() <= now.getTime() ? 'is-past' : ''}`}><circle cx={x} cy={y} r="2" /></g>;
                return (
                    <g key={k} transform={`rotate(45 ${x} ${y})`} className={`dd-gem ${big ? 'is-focus' : ''} ${times[k].getTime() <= now.getTime() ? 'is-past' : ''}`}>
                        {big && <rect x={x - s2 - 2.2} y={y - s2 - 2.2} width={(s2 + 2.2) * 2} height={(s2 + 2.2) * 2} className="dd-gem-ring" />}
                        <rect x={x - s2} y={y - s2} width={s2 * 2} height={s2 * 2} />
                    </g>
                );
            })}
            <g className={`dd-body ${day ? 'is-sun' : 'is-moon'}`} transform={`translate(${sx.toFixed(2)} ${sy.toFixed(2)})`}>
                {day ? <><circle r="11" fill="url(#dd-halo)" /><circle r="4.4" className="dd-orb" /></> : <path d="M1.8,-4.6 A4.9,4.9 0 1 0 1.8,4.6 A3.7,3.7 0 1 1 1.8,-4.6 Z" className="dd-moon" />}
            </g>
        </svg>
    );
};

const DayPath: React.FC<{ times: Record<PrayerKey, Date>; now: Date; tz: string; next: PrayerKey }> = ({ times, now, tz, next }) => {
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

/** What a newcomer can find here, in plain words. */
const Here: React.FC = () => (
    <Part title={t('Бул жерде эмне бар')}>
        <div className="here">
            <RowLink mark={<PrayerIcon />} title={t('Намаз')} sub={t('күндөр, каза, убакыттар жана кыбла')} onClick={() => go('#/salah')} />
            <RowLink mark={<QuranIcon />} title={t('Куран')} sub={t('окуу, котормо жана тажвид')} onClick={() => go('#/quran')} />
            <RowLink mark={<DhikrIcon />} title={t('Зикир')} sub={t('тасбихат, санагыч, Жевшен жана дубалар')} onClick={() => go('#/tasbihat')} />
            <RowLink mark={<CalendarIcon />} title={t('Календарь')} sub={t('күндүн планы, орозо жана жазмалар')} onClick={() => go('#/calendar')} />
            <RowLink mark={<MoonStar strokeWidth={1.3} />} title={t('Чакырыктар')} sub={t('бир айга өзүңүзгө максат коюңуз')} onClick={() => go('#/challenges')} />
        </div>
    </Part>
);

/** What a person is building over time: the challenges and the week. */
const MyPath: React.FC<{ now: Date; synced: boolean; zikrToday: number; memberId: string; numbers: boolean }> = ({ now, synced, zikrToday, memberId, numbers }) => {
    const totals = useWeekTotals();
    const [view, setView] = useState<'week' | 'month'>('week');
    return (
        <>
            <div className="dg-a is-path"><Part title={t('Менин жолум')} more={t('Баары')} onMore={() => go('#/challenges')}><DayChallenges memberId={memberId} /></Part></div>
            {numbers && <div className="dg-w"><Part title={view === 'week' ? t('Ушул апта, {0}', formatWeekRange(totals.start, totals.end)) : t('Төрт апта')} more={view === 'week' ? t('Төрт апта') : t('Ушул апта')} onMore={() => setView(v => (v === 'week' ? 'month' : 'week'))}>
                {view === 'week' ? <WeekCard totals={totals} synced={synced} zikrToday={zikrToday} /> : <DayCalendar now={now} />}
            </Part></div>}
        </>
    );
};

const useFitHero = () => {
    const ref = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => {
        const el = ref.current;
        if (!el) return;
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
    const hijri = hijriOf(now, loadCalendar().offset);
    const offset = loadCalendar().offset;
    const tomorrow = shift(now, 1);
    const tonight = (times.fajr && now.getTime() < times.fajr.getTime() ? holyDaysOf(hijri, now) : holyDaysOf(hijriOf(tomorrow, offset), tomorrow)).find(x => x.kind === 'night');
    const holy = holyDaysOf(hijri, now).find(x => x.kind !== 'night');
    const evening = !!times.maghrib && now.getTime() >= times.maghrib.getTime();
    const sunnah = evening ? null : sunnahFast(now, hijri);
    const sunnahNext = evening ? sunnahFast(tomorrow, hijriOf(tomorrow, offset)) : null;
    const ramadan = isRamadan(hijri);
    const hour = prayerNow(city, now);
    const shown = hour.active ?? null;
    const goal = shown ? { key: shown.endsKey, at: shown.endsAt } : next;
    const focus = shown ?? next;
    const left = goal.at.getTime() - now.getTime();
    const soon = left <= 2 * 3600000;
    const practice = loadPractice();
    const zikr = loadZikr();
    const { member, signedIn } = useContext(AppContext);
    const linked = member?.status === 'linked' ? member.link : null;
    const myMember = useMyMemberId();
    const { self } = useSelf();
    const zikrToday = todayTotal(zikr);
    const stats = useStatsShown('day');
    const [salah] = useSalah();
    // four zeros tell a newcomer nothing, so the numbers wait for the first mark
    const began = zikrToday > 0 || [zikr.days, practice.tasbihat, practice.pages].some(x => Object.keys(x ?? {}).length > 0);

    const calendar = loadCalendar();
    // someone who has not marked anything yet sees the short page
    const fresh = !signedIn && !linked && !began && !loadLastRead() && !Object.keys(salah).length && !Object.keys(calendar.tasks).length && !Object.keys(calendar.fasts).length;
    const account = member?.status === 'linked' || member?.status === 'unlinked';
    const steps = <FirstSteps onCity={() => setSheet(true)} hasAccount={account} />;
    const hero = (
        <div ref={heroRef} className="monument today-hero relative flex flex-col items-center text-center pt-14 sm:pt-10 pb-6 sm:pb-12">
            <Crown className="draw-in h-auto w-[min(12rem,52%)]" style={{ color: 'var(--gold)' }} />
            <div className="eyebrow mt-4 inline-flex items-center gap-2.5" style={{ color: 'var(--gold)' }}><span className="greet-horn" aria-hidden="true"><Horn size={18} strokeWidth={4} /></span>{linked ? t('Ассалому алейкум, {0}', linked.name) : `${weekday(now)} · ${dayMonth(now)}`}<span className="greet-horn" aria-hidden="true"><Horn size={18} strokeWidth={4} /></span></div>
            <div className="text-[0.85rem] italic mt-1.5" style={{ color: 'var(--text-muted)' }}>
                {linked && `${weekday(now)}, ${dayMonth(now)} · `}<button onClick={() => go('#/calendar')} className="hijri-link">{hijri ? formatHijri(hijri) : t('Календарь')}</button>{ramadan && <span style={{ color: 'var(--gold)' }}> · {t('Рамазан мубарак')}</span>}
                {!ramadan && (holy || tonight || sunnah || sunnahNext) && <button onClick={() => go('#/calendar')} className="hijri-link hijri-sep" style={{ color: 'var(--gold)' }}>{tonight && (!holy || now.getHours() >= 12) ? t('бүгүн кечинде: {0}', tonight.name()) : holy ? holy.name() : sunnah ? t('сүннөт орозо күнү') : t('эртең сүннөт орозо')}</button>}
            </div>
            <div className="dial mt-5" role="timer" data-sky-cover>
                <span className="dial-medallion" aria-hidden="true"><Medallion size={430} className="spin-slow" /></span>
                <span className="hero-glow" aria-hidden="true" />
                <DayDial times={times} now={now} span={shown ? [shown.at, shown.endsAt] : null} focus={focus.key} nextAt={next.at} night={tahajjud} nightLabel={`${t('Тахажжуд')} ${clock(tahajjud.from, city.tz)}`} />
                <div className="dial-in">
                    <div className="eyebrow" style={{ color: 'var(--gold)' }}>{shown ? t('Азыр') : t('Кийинки намаз')}</div>
                    <h1 key={focus.key} className="font-display leading-[1] text-[3.2rem] sm:text-[4.4rem] dial-name">{PRAYER_NAMES[focus.key]}</h1>
                    <div className="dial-below">
                    <div className="font-display tabular text-[1.2rem] sm:text-[1.45rem]" style={{ color: 'var(--text-primary)' }}>
                        {shown ? <>{clock(shown.at, city.tz)}<span style={{ color: 'var(--text-muted)' }}> – </span>{clock(shown.endsAt, city.tz)}</> : clock(next.at, city.tz)}
                    </div>
                    {left > 0 && <div className="mt-2 text-[0.88rem] sm:text-[0.95rem] dial-left is-one" data-soon={soon || undefined}>{!shown ? t('{0} калды', dur(left)) : goal.key === 'sunrise' ? t('Күн чыкканга {0} калды', dur(left)) : ramadan && goal.key === 'maghrib' ? t('Ифтарга {0} калды', dur(left)) : t('{0} намазына {1}', PRAYER_NAMES[goal.key], dur(left))}</div>}
                    </div>
                </div>
            </div>
            <DayPath times={times} now={now} tz={city.tz} next={shown ? shown.key : next.key} />
            <nav className="almanac mt-7" aria-label={t('Намаз')}>
                <button onClick={() => go('#/namaz')}><Clock3 className="w-[1.05rem] h-[1.05rem]" strokeWidth={1.4} /><span>{t('Намаз убактылары')}</span></button>
                <button onClick={() => go('#/qibla')}><Compass className="w-[1.05rem] h-[1.05rem]" strokeWidth={1.4} /><span>{t('Кыбла')}</span></button>
                <button onClick={() => setSheet(true)} title={t('шаарды алмаштыруу')}><MapPin className="w-[1.05rem] h-[1.05rem]" strokeWidth={1.4} /><span>{city.name}</span></button>
            </nav>
            <Skyline phase={skyAt(city, now).phase} />
        </div>
    );

    return (
        <AppFrame page="today" title={t('Менин күнүм')} hero={hero} theme={theme} onToggleTheme={onToggleTheme}>
            <div className="day-low">
                <DutyLine />
                <CampInvite />
                {authError && (
                    <div role="alert" className="mt-6 px-4 py-3 text-[0.92rem]" style={{ borderLeft: '2px solid var(--danger)', color: 'var(--text-secondary)' }}>
                        {authError.text}
                        <div className="text-[0.75rem] mt-1" style={{ color: 'var(--text-muted)' }}>{authError.detail}</div>
                        <button onClick={() => go('#/kiruu')} className="text-[0.72rem] tracking-[0.16em] uppercase mt-2" style={{ color: 'var(--gold)' }}>{t('Кирүүнү текшерүү')} →</button>
                    </div>
                )}

                {fresh && <p className="here-say">{t('Намаз, Куран, зикир жана күндүн планы бир жерде.')}</p>}
                <DayToday now={now} city={city} tahajjudFrom={tahajjud.from} fresh={fresh} />

                {fresh && <Here />}

                <DailyAyah now={now} />

                {!signedIn && !account && (fresh ? (
                    <Part title={t('Белгилериңиз сакталсын')} hint={t('Аккаунт ачсаңыз, белгилегениңиз телефон алмашса да жоголбойт.')}>
                        <button type="button" className="t-now-go" onClick={toAccount}>{t('Аккаунт ачуу')}</button>
                    </Part>
                ) : steps)}

                {!fresh && <MyPath now={now} synced={!!self} zikrToday={zikrToday} memberId={myMember} numbers={stats && began} />}

                {(linked || signedIn || member?.status === 'unlinked') && (
                    <div className="dg-b is-jamaat"><Part title={member?.status === 'unlinked' ? t('Аккаунт') : t('Жамаат')}>
                        {(linked || signedIn) && <NewsTeaser />}
                        <Jamaat />
                    </Part></div>
                )}
                {!signedIn && account && steps}
                <footer className="day-end"><Horn size={30} strokeWidth={2.8} /><p>{hijri ? formatHijri(hijri) : `${weekday(now)}, ${dayMonth(now)}`}<br />{city.name}</p></footer>
            </div>
            {sheet && <Suspense fallback={null}><CitySheet onClose={() => setSheet(false)} onCityChange={c => setCity(c)} onTimetable={() => { setSheet(false); go('#/namaz'); }} /></Suspense>}
        </AppFrame>
    );
};
