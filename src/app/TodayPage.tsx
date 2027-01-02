import { Coordinates, Qibla } from 'adhan';
import { Counting } from '../components/Counting';
import { skyAt } from '../utils/sky';
import { Skyline } from '../components/Skyline';
import { useStatsShown } from '../utils/statsPref';
import React, { Suspense, lazy, useContext, useEffect, useMemo, useState } from 'react';
import { Home as HomeIcon, Trophy, UserRound, Users, Check, ChevronRight, MoonStar, PenLine } from 'lucide-react';
import { Horn } from '../components/Ornament';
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
    if (!state) return <div className="py-10 flex justify-center"><Counting /></div>;
    return (
        <div className="ayah-page">
            <h2 className="ayah-day">{t('Күндүн аяты')}</h2>
            <p dir="rtl" lang="ar" className="quran-text text-center text-[1.75rem] sm:text-[2.05rem] leading-[2.1]" style={{ color: 'var(--text-primary)' }}>{state.text[0]}</p>
            {state.meaning && <p className="mt-4 text-[1rem] leading-relaxed text-center max-w-[36rem] mx-auto" lang={translationLang()} style={{ color: 'var(--text-secondary)' }}>{plainMeaning(state.meaning[0])}</p>}
            <div className="text-center mt-3">
                <button onClick={() => go(`#/quran/${state.surah.n}:${state.ayah}`)} className="hit text-[0.94rem] transition-colors hover:text-[var(--gold)]" style={{ color: 'var(--text-muted)' }}>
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

/** The day as one fine gold line, noon at the top. What has passed of the day is a whole line, what is still to come is a row of dots; the prayer line under the clock
    says it the same way. The prayers are small diamonds, the time of this prayer is a band of light that fills, and the sun or the moon stands at the hour itself. */
const DayDial: React.FC<{ times: Record<PrayerKey, Date>; now: Date; span: [Date, Date] | null; focus: PrayerKey; night: { from: Date; to: Date; running: boolean } }> = ({ times, now, span, focus, night }) => {
    const R = 91, N = 84.5;
    const mins = (d: Date) => d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
    const noon = mins(times.dhuhr), m = mins(now);
    const ang = (d: Date) => ((((mins(d) - noon) / 4) % 360) + 360) % 360;
    const pt = (a: number, r = R) => { const rad = ((a - 90) * Math.PI) / 180; return [100 + r * Math.cos(rad), 100 + r * Math.sin(rad)]; };
    const arc = (a0: number, a1: number, r = R) => {
        const end = a1 <= a0 ? a1 + 360 : a1, [x0, y0] = pt(a0, r), [x1, y1] = pt(end, r);
        return `M${x0.toFixed(2)},${y0.toFixed(2)} A${r},${r} 0 ${end - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(2)},${y1.toFixed(2)}`;
    };
    const day = m >= mins(times.sunrise) && m < mins(times.maghrib), early = m < mins(times.fajr);
    const here = ang(now), [sx, sy] = pt(here), start = early ? ang(times.maghrib) : ang(times.fajr);
    const gone = (here - start + 360) % 360;
    const past = (k: PrayerKey) => (early ? k === 'maghrib' || k === 'isha' : times[k].getTime() <= now.getTime());
    const dots = Array.from({ length: 180 }, (_, i) => i * 2).filter(a => (a - start + 360) % 360 > gone + 1).map(a => { const [x, y] = pt(a); return `M${x.toFixed(2)} ${y.toFixed(2)}h0`; }).join('');
    const n0 = ang(night.from), n1 = ang(night.to), [nx, ny] = pt(n0, N);
    const dia = (x: number, y: number, r: number) => `M${x.toFixed(2)} ${(y - r).toFixed(2)}l${r} ${r}l${-r} ${r}l${-r} ${-r}Z`;
    return (
        <svg viewBox="0 0 200 200" className="day-dial" aria-hidden="true">
            <defs><radialGradient id="dd-halo"><stop className="dd-glow" stopOpacity=".55" /><stop offset=".35" className="dd-glow" stopOpacity=".16" /><stop offset="1" className="dd-glow" stopOpacity="0" /></radialGradient></defs>
            <path d={Array.from({ length: 96 }, (_, i) => { const a = i * 3.75 - noon / 4, [x0, y0] = pt(a, R + 4.5), [x1, y1] = pt(a, R + (i % 24 === 0 ? 8.5 : i % 4 === 0 ? 7 : 5.6)); return `M${x0.toFixed(2)} ${y0.toFixed(2)}L${x1.toFixed(2)} ${y1.toFixed(2)}`; }).join('')} className="dd-scale" />
            <path d={dots} className="dd-dots" />
            <path d={arc(start, here)} className="dd-gone" />
            {span && <><path d={arc(ang(span[0]), ang(span[1]))} className="dd-span" />{Array.from({ length: 24 }, (_, i) => { const a0 = ang(span[0]), d = (here - a0 + 360) % 360; return d < 0.5 ? null : <path key={i} d={arc((a0 + (d * i) / 24) % 360, (a0 + (d * (i + 1.04)) / 24) % 360)} className="dd-now" style={{ opacity: 0.12 + 0.88 * ((i + 1) / 24) ** 1.6 }} />; })}</>}
            <g className={`dd-night ${night.running ? 'is-running' : ''}`}><path d={arc(n0, n1, N)} /><path d={`M${nx} ${ny - 2}L${nx + 0.5} ${ny - 0.5}L${nx + 2} ${ny}L${nx + 0.5} ${ny + 0.5}L${nx} ${ny + 2}L${nx - 0.5} ${ny + 0.5}L${nx - 2} ${ny}L${nx - 0.5} ${ny - 0.5}Z`} className="dd-star" /></g>
            {PRAYER_ORDER.map(k => {
                const a = ang(times[k]), [x, y] = pt(a), big = k === focus;
                if (k === 'sunrise') return <circle key={k} cx={x} cy={y} r="1.5" className="dd-gem" data-past={past(k) || undefined} />;
                return <g key={k}>{big && <path d={dia(x, y, 6.2)} className="dd-gem is-ring" />}<path d={dia(x, y, big ? 3.5 : 2.7)} className="dd-gem" data-past={past(k) || big || undefined} /></g>;
            })}
            <g className="dd-body" transform={`translate(${sx.toFixed(2)} ${sy.toFixed(2)})`}>
                <circle r="15" fill="url(#dd-halo)" />
                {day ? <><path d={Array.from({ length: 12 }, (_, i) => { const t = (i * Math.PI) / 6; return `M${(5 * Math.cos(t)).toFixed(2)} ${(5 * Math.sin(t)).toFixed(2)}L${(6.6 * Math.cos(t)).toFixed(2)} ${(6.6 * Math.sin(t)).toFixed(2)}`; }).join('')} className="dd-rays" /><circle r="3.3" className="dd-sun" /></>
                    : <><circle r="5.6" className="dd-bed" /><path d="M1.3-4.2A4.4 4.4 0 1 0 1.3 4.2A4.9 4.9 0 0 1 1.3-4.2Z" className="dd-sun" /></>}
            </g>
        </svg>
    );
};

/** The sky turns around the clock. The trails are what a camera sees when it looks at the stars for an hour and a half: each star draws the same angle, the far ones a longer line.
    One looks south here, toward the Ala-Too, so the sky goes the way of the clock, once a day, and it stands where the hour is. */
const TRAILS = Array.from({ length: 120 }, (_, i) => {
    const n = (k: number) => { const v = Math.sin((i + 1) * k) * 43758.5453; return v - Math.floor(v); };
    const r = 62 + 440 * Math.pow(n(12.9898), 0.8), a = n(78.233) * Math.PI * 2, b = a + 0.39, p = (t: number) => `${(500 + r * Math.cos(t)).toFixed(1)} ${(500 + r * Math.sin(t)).toFixed(1)}`;
    return { d: `M${p(a)}A${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${p(b)}`, o: 0.1 + 0.55 * Math.pow(n(37.719), 2.4), warm: n(93.17) > 0.78 };
});
const StarTrails: React.FC<{ now: Date; phase: string }> = ({ now, phase }) => (
    <span className="trails" data-phase={phase} aria-hidden="true">
        <svg viewBox="0 0 1000 1000" style={{ transform: `rotate(${((now.getHours() * 60 + now.getMinutes()) / 4).toFixed(1)}deg)` }}>{TRAILS.map((x, i) => <path key={i} d={x.d} opacity={x.o.toFixed(2)} className={x.warm ? 'is-warm' : undefined} />)}</svg>
    </span>
);

/** The prayers of the day on the ground the mosque stands on: three to its left, three to its right, and the light of this hour walks along. The line comes out of the night
    before Fajr and goes into the night after Isha. */
const GAP = 0.45;
const DayPath: React.FC<{ times: Record<PrayerKey, Date>; now: Date; tz: string; next: PrayerKey }> = ({ times, now, tz, next }) => {
    const keys = PRAYER_ORDER, at = keys.map(k => times[k].getTime()), t0 = now.getTime(), DAY = 86400000;
    const stops = [at[5] - DAY, ...at, at[0] + DAY], i = Math.max(0, stops.findIndex((x, n) => n < 7 && t0 >= x && t0 < stops[n + 1]));
    const part = Math.min(1, Math.max(0, (t0 - stops[i]) / (stops[i + 1] - stops[i])));
    // six columns and a place for the mosque between Dhuhr and Asr; the night has half a column on each side
    const x = (n: number) => (n === 0 ? 0 : n === 7 ? 100 : ((n - 0.5 + (n > 3 ? GAP : 0)) / (6 + GAP)) * 100);
    const pct = x(i) + (x(i + 1) - x(i)) * part;
    return (
        <a href="#/namaz" className="dp2" aria-label={t('Намаз убактылары')}>
            <div className="dp2-track" aria-hidden="true"><i className="dp2-gone" style={{ width: `${pct}%` }} /><i className="dp2-ahead" style={{ left: `${pct}%` }} /></div><b className="dp2-now" style={{ left: `${pct}%` }} aria-hidden="true" />
            <ol className="dp2-stations">
                {keys.map((k, n) => (
                    <li key={k} data-past={at[n] <= t0 || undefined} data-next={k === next || undefined} data-rise={k === 'sunrise' || undefined}>
                        <i className="dp2-gem" aria-hidden="true" />
                        <span className="dp2-name">{PRAYER_NAMES[k]}</span>
                        <span className="dp2-time font-display tabular">{clock(times[k], tz)}</span>
                    </li>
                ))}
            </ol>
        </a>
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

export const TodayPage: React.FC<{ theme: Theme; onToggleTheme: () => void }> = ({ theme, onToggleTheme }) => {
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
    const qibla = Math.round(Qibla(new Coordinates(city.lat, city.lng)));
    const hero = (
        <div className="today-hero">
            <div className="th-scene">
            <div className="th-greet font-display">{linked ? t('Ассалому алейкум, {0}', linked.name) : `${weekday(now)} · ${dayMonth(now)}`}</div>
            <div className="th-date">
                {linked && `${weekday(now)}, ${dayMonth(now)} · `}<button onClick={() => go('#/calendar')} className="hijri-link">{hijri ? formatHijri(hijri) : t('Календарь')}</button>{' · '}<button onClick={() => setSheet(true)} title={t('шаарды алмаштыруу')} className="hijri-link">{city.name}</button>{ramadan && <span style={{ color: 'var(--gold)' }}> · {t('Рамазан мубарак')}</span>}
                {!ramadan && (holy || tonight || sunnah || sunnahNext) && <button onClick={() => go('#/calendar')} className="hijri-link hijri-sep" style={{ color: 'var(--gold)' }}>{tonight && (!holy || now.getHours() >= 12) ? t('бүгүн кечинде: {0}', tonight.name()) : holy ? holy.name() : sunnah ? t('сүннөт орозо күнү') : t('эртең сүннөт орозо')}</button>}
            </div>
            <div className="dial" role="timer" data-sky-cover>
                <StarTrails now={now} phase={skyAt(city, now).phase} />
                <DayDial times={times} now={now} span={shown ? [shown.at, shown.endsAt] : null} focus={focus.key} night={tahajjud} />
                <div className="dial-in">
                    <div className="dl-now">{shown ? t('Азыр') : t('Кийинки намаз')}</div>
                    <h1 key={focus.key} className="font-display dial-name" data-long={PRAYER_NAMES[focus.key].length > 7 ? 2 : PRAYER_NAMES[focus.key].length > 5 ? 1 : undefined}>{PRAYER_NAMES[focus.key]}</h1>
                    <div className="dial-below">
                    {left > 0 && <div className="dl-left" data-soon={soon || undefined}>{!shown ? t('{0} калды', dur(left)) : goal.key === 'sunrise' ? t('Күн чыкканга {0} калды', dur(left)) : ramadan && goal.key === 'maghrib' ? t('Ифтарга {0} калды', dur(left)) : t('{0} намазына {1}', PRAYER_NAMES[goal.key], dur(left))}</div>}
                    </div>
                </div>
                {(tahajjud.running || now >= times.maghrib || now < times.fajr) && <p className="dl-low" data-on={tahajjud.running || undefined}>{t('Тахажжуд')} <span className="tabular">{clock(tahajjud.from, city.tz)}</span></p>}
            </div>
            </div>
            <div className="th-ground"><Skyline phase={skyAt(city, now).phase} />
                <DayPath times={times} now={now} tz={city.tz} next={shown ? shown.key : next.key} />
            </div>
            <a href="#/qibla" className="th-qibla" aria-label={t('Кыбла: түндүктөн {0}°', qibla)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5" /><g transform={`rotate(${qibla} 12 12)`}><path d="M12 4.5L14.2 12H9.8Z" /><path d="M12 19.5L14.2 12H9.8Z" className="is-tail" /></g></svg>
                <span>{t('Кыбла')} <b className="tabular">{qibla}°</b></span>
            </a>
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
                        <button onClick={() => go('#/kiruu')} className="text-[0.94rem] mt-2" style={{ color: 'var(--gold)' }}>{t('Кирүүнү текшерүү')} →</button>
                    </div>
                )}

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
