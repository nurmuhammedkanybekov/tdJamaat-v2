import { DayMosque } from './DayMosque';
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

/** The day as an instrument. A gold ring carries the day with noon at the top: whole behind, dotted ahead. Around it runs the scale of the hours between two edges,
    and on the face the twenty-four hours are joined into one fine star, so the middle stays open for the word. The prayers are cut stones; the light of this prayer
    gathers toward the sun or the moon, which stands at the hour itself. Tahajjud has its own line inside, with its name along it. */
const DayDial: React.FC<{ times: Record<PrayerKey, Date>; now: Date; span: [Date, Date] | null; focus: PrayerKey; night: { from: Date; to: Date; running: boolean }; nightName: string }> = ({ times, now, span, focus, night, nightName }) => {
    const R = 84, N = 76.5;
    const mins = (d: Date) => d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
    const noon = mins(times.dhuhr), m = mins(now);
    const ang = (d: Date) => ((((mins(d) - noon) / 4) % 360) + 360) % 360;
    const pt = (a: number, r = R) => { const rad = ((a - 90) * Math.PI) / 180; return [100 + r * Math.cos(rad), 100 + r * Math.sin(rad)]; };
    const ray = (a: number, r0: number, r1: number) => `M${pt(a, r0).map(v => v.toFixed(2)).join(' ')}L${pt(a, r1).map(v => v.toFixed(2)).join(' ')}`;
    const arc = (a0: number, a1: number, r = R, back = false) => {
        const end = a1 <= a0 ? a1 + 360 : a1, [x0, y0] = pt(back ? end : a0, r), [x1, y1] = pt(back ? a0 : end, r);
        return `M${x0.toFixed(2)},${y0.toFixed(2)} A${r},${r} 0 ${end - a0 > 180 ? 1 : 0} ${back ? 0 : 1} ${x1.toFixed(2)},${y1.toFixed(2)}`;
    };
    const day = m >= mins(times.sunrise) && m < mins(times.maghrib), early = m < mins(times.fajr);
    const here = ang(now), [sx, sy] = pt(here), start = early ? ang(times.maghrib) : ang(times.fajr);
    const gone = (here - start + 360) % 360;
    const past = (k: PrayerKey) => (early ? k === 'maghrib' || k === 'isha' : times[k].getTime() <= now.getTime());
    const dots = Array.from({ length: 180 }, (_, i) => i * 2).filter(a => (a - start + 360) % 360 > gone + 1).map(a => { const [x, y] = pt(a); return `M${x.toFixed(2)} ${y.toFixed(2)}h0`; }).join('');
    const hour = (h: number) => h * 15 - noon / 4;
    const scale = (big: boolean) => Array.from({ length: 96 }, (_, i) => i).filter(i => (i % 4 === 0) === big).map(i => ray(hour(i / 4), R + 5.5, R + (i % 24 === 0 ? 11 : big ? 9.2 : 7.4))).join('');
    const star = Array.from({ length: 24 }, (_, h) => `M${pt(hour(h), R - 3).map(v => v.toFixed(2)).join(' ')}L${pt(hour(h + 7), R - 3).map(v => v.toFixed(2)).join(' ')}`).join('');
    const n0 = ang(night.from), n1 = ang(night.to), [nx, ny] = pt(n0, N);
    const half = ((n1 - n0 + 360) % 360) / 2, mid = (n0 + half) % 360, low = mid > 90 && mid < 270, name = arc((mid - 62 + 360) % 360, (mid + 62) % 360, low ? N - 4.2 : N - 7.2, low);
    const gem = (k: PrayerKey, x: number, y: number, r: number, full: boolean) => (full
        ? <g key={k} transform={`translate(${x.toFixed(2)} ${y.toFixed(2)})`}><path d={`M0 ${-r}L${r} 0L0 ${r}L${-r} 0Z`} className="dd-bed" strokeWidth="1.6" /><path d={`M0 ${-r}V0H${-r}Z`} className="dd-f1" /><path d={`M0 ${-r}V0H${r}Z`} className="dd-f2" /><path d={`M0 ${r}V0H${-r}Z`} className="dd-f2" /><path d={`M0 ${r}V0H${r}Z`} className="dd-f3" /></g>
        : <path key={k} d={`M${x.toFixed(2)} ${(y - r).toFixed(2)}l${r} ${r}l${-r} ${r}l${-r} ${-r}Z`} className="dd-gem" />);
    return (
        <svg viewBox="0 0 200 200" className="day-dial" aria-hidden="true">
            <defs>
                <radialGradient id="dd-halo"><stop className="dd-glow" stopOpacity=".5" /><stop offset=".35" className="dd-glow" stopOpacity=".14" /><stop offset="1" className="dd-glow" stopOpacity="0" /></radialGradient>
                <linearGradient id="dd-metal" gradientUnits="userSpaceOnUse" x1="38" y1="26" x2="162" y2="174"><stop className="dd-m1" /><stop offset=".3" className="dd-m2" /><stop offset=".55" className="dd-m3" /><stop offset=".8" className="dd-m2" /><stop offset="1" className="dd-m1" /></linearGradient>
                <radialGradient id="dd-open" gradientUnits="userSpaceOnUse" cx="100" cy="100" r="82"><stop offset=".58" stopColor="#000" /><stop offset=".86" stopColor="#fff" /></radialGradient>
                <mask id="dd-ring-only"><rect width="200" height="200" fill="url(#dd-open)" /></mask>
                <path id="dd-name" d={name} />
            </defs>
            <path d={star} className="dd-star24" mask="url(#dd-ring-only)" />
            <circle cx="100" cy="100" r="97.2" className="dd-edge" stroke="url(#dd-metal)" />
            <path d={scale(false)} className="dd-scale" /><path d={scale(true)} className="dd-scale is-hour" />
            <path d={dots} className="dd-dots" />
            <path d={arc(start, here)} className="dd-gone" stroke="url(#dd-metal)" />
            {span && <><path d={arc(ang(span[0]), ang(span[1]))} className="dd-span" />{Array.from({ length: 24 }, (_, i) => { const a0 = ang(span[0]), d = (here - a0 + 360) % 360; return d < 0.5 ? null : <path key={i} d={arc((a0 + (d * i) / 24) % 360, (a0 + (d * (i + 1.04)) / 24) % 360)} className="dd-now" style={{ opacity: 0.15 + 0.85 * ((i + 1) / 24) ** 1.5 }} />; })}</>}
            <g className={`dd-night ${night.running ? 'is-running' : ''}`}>
                <path d={arc(n0, n1, N)} /><path d={`M${nx} ${ny - 2.2}L${nx + 0.55} ${ny - 0.55}L${nx + 2.2} ${ny}L${nx + 0.55} ${ny + 0.55}L${nx} ${ny + 2.2}L${nx - 0.55} ${ny + 0.55}L${nx - 2.2} ${ny}L${nx - 0.55} ${ny - 0.55}Z`} className="dd-star" />
                <text><textPath href="#dd-name" startOffset="50%" textAnchor="middle">{nightName}</textPath></text>
            </g>
            {PRAYER_ORDER.map(k => {
                const [x, y] = pt(ang(times[k])), big = k === focus;
                if (k === 'sunrise') return <circle key={k} cx={x} cy={y} r="1.7" className="dd-gem" data-past={past(k) || undefined} />;
                return big ? <g key={k}><path d={`M${x.toFixed(2)} ${(y - 7.2).toFixed(2)}l7.2 7.2l-7.2 7.2l-7.2 -7.2Z`} className="dd-gem is-ring" />{gem(k, x, y, 4.6, true)}</g> : gem(k, x, y, 3.3, past(k));
            })}
            <g className="dd-body" transform={`translate(${sx.toFixed(2)} ${sy.toFixed(2)})`}>
                <circle r="16" fill="url(#dd-halo)" />
                {day ? <><path d={Array.from({ length: 12 }, (_, i) => { const t = (i * Math.PI) / 6; return `M${(5.4 * Math.cos(t)).toFixed(2)} ${(5.4 * Math.sin(t)).toFixed(2)}L${(7 * Math.cos(t)).toFixed(2)} ${(7 * Math.sin(t)).toFixed(2)}`; }).join('')} className="dd-rays" /><circle r="3.7" className="dd-sun" /></>
                    : <><circle r="6.2" className="dd-bed" /><path d="M1.4-4.6A4.8 4.8 0 1 0 1.4 4.6A5.3 5.3 0 0 1 1.4-4.6Z" className="dd-sun" /></>}
            </g>
        </svg>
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
    // the greeting without the name, which stands on its own line
    const hi = t('Ассалому алейкум, {0}', '').replace(/[\s,]+$/, '');
    const hero = (
        <div className="today-hero">
            <div className="th-scene">
            <header className="th-head" data-sky-cover>
                <p className="th-hi">{linked ? hi : weekday(now)}</p>
                <h2 className="th-who font-display">{linked ? linked.name : dayMonth(now)}</h2>
                <div className="th-when">
                    {linked && <span>{weekday(now)}, {dayMonth(now)}</span>}
                    <button onClick={() => go('#/calendar')}>{hijri ? formatHijri(hijri) : t('Календарь')}</button>
                    <button onClick={() => setSheet(true)} title={t('шаарды алмаштыруу')}>{city.name}</button>
                </div>
                {ramadan && <span className="th-night">{t('Рамазан мубарак')}</span>}
                {!ramadan && (holy || tonight || sunnah || sunnahNext) && <button onClick={() => go('#/calendar')} className="th-night">{tonight && (!holy || now.getHours() >= 12) ? t('бүгүн кечинде: {0}', tonight.name()) : holy ? holy.name() : sunnah ? t('сүннөт орозо күнү') : t('эртең сүннөт орозо')}</button>}
            </header>
            <div className="dial" role="timer" data-sky-cover>
                <DayDial times={times} now={now} span={shown ? [shown.at, shown.endsAt] : null} focus={focus.key} night={tahajjud} nightName={`${t('Тахажжуд')}  ${clock(tahajjud.from, city.tz)}`} />
                <div className="dial-in">
                    <div className="dl-now">{shown ? t('Азыр') : t('Кийинки намаз')}</div>
                    <h1 key={focus.key} className="font-display dial-name" style={{ '--len': PRAYER_NAMES[focus.key].length } as React.CSSProperties}>{PRAYER_NAMES[focus.key]}</h1>
                    <div className="dial-below">
                    {left > 0 && <div className="dl-left" data-soon={soon || undefined}>{!shown ? t('{0} калды', dur(left)) : goal.key === 'sunrise' ? t('Күн чыкканга {0} калды', dur(left)) : ramadan && goal.key === 'maghrib' ? t('Ифтарга {0} калды', dur(left)) : t('{0} намазына {1}', PRAYER_NAMES[goal.key], dur(left))}</div>}
                    </div>
                </div>
            </div>
            </div>
            <DayMosque times={times} now={now} lit={focus.key} clock={d => clock(d, city.tz)}><Skyline phase={skyAt(city, now).phase} /></DayMosque>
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
