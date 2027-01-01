import { Counting } from '../components/Counting';
import { skyAt } from '../utils/sky';
import { Skyline } from '../components/Skyline';
import { useStatsShown } from '../utils/statsPref';
import React, { Suspense, lazy, useContext, useEffect, useMemo, useState } from 'react';
import { Home as HomeIcon, Trophy, UserRound, Users, Check, ChevronRight, Clock3, Compass, MapPin, MoonStar, PenLine } from 'lucide-react';
import { Crown, Horn } from '../components/Ornament';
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

/** The day as one ring of enamel between two gold edges, noon at the top. Its colour runs through the real light of the day without a seam: gold, copper at sunset,
    the blue of the night, rose at dawn. Around it goes the track of a watch, inside it a fine engraving. An eight-pointed star stands at each prayer, and the hour itself
    is a light that leaves its glow behind. */
const SPIN = Array.from({ length: 90 }, (_, i) => { const a = (i * Math.PI) / 45, x = 100 + 69.5 * Math.cos(a), y = 100 + 69.5 * Math.sin(a); return `M${(x - 11).toFixed(2)} ${y.toFixed(2)}a11 11 0 1 0 22 0a11 11 0 1 0-22 0`; }).join('');
/** Where a moment stands on the day, in degrees from noon at the top. */
const turnOf = (times: Record<PrayerKey, Date>, d: Date) => { const m = (x: Date) => x.getHours() * 60 + x.getMinutes() + x.getSeconds() / 60; return ((((m(d) - m(times.dhuhr)) / 4) % 360) + 360) % 360; };
const star8 = (x: number, y: number, r: number, turn: number) => `M${Array.from({ length: 16 }, (_, i) => { const a = (i * Math.PI) / 8 + turn, k = i % 2 ? r * 0.72 : r; return `${(x + k * Math.cos(a)).toFixed(2)} ${(y + k * Math.sin(a)).toFixed(2)}`; }).join('L')}Z`;
const DayDial: React.FC<{ times: Record<PrayerKey, Date>; now: Date; span: [Date, Date] | null; focus: PrayerKey; night: { from: Date; to: Date; running: boolean } }> = ({ times, now, span, focus, night }) => {
    const R = 88;
    const mins = (d: Date) => d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
    const noon = mins(times.dhuhr);
    const ang = (d: Date) => turnOf(times, d);
    const pt = (a: number, r = R) => { const rad = (a - 90) * Math.PI / 180; return [100 + r * Math.cos(rad), 100 + r * Math.sin(rad)]; };
    const arc = (a0: number, a1: number, r: number) => {
        const [x0, y0] = pt(a0, r), [x1, y1] = pt(a1, r);
        return `M${x0.toFixed(2)},${y0.toFixed(2)} A${r},${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(2)},${y1.toFixed(2)}`;
    };
    const day = mins(now) >= mins(times.sunrise) && mins(now) < mins(times.maghrib);
    const here = ang(now), [sx, sy] = pt(here);
    const at = (k: PrayerKey) => ang(times[k]), deg = (a: number) => `${a.toFixed(1)}deg`;
    const light = `conic-gradient(var(--dl-day) 0deg, var(--dl-day) ${deg(at('asr') * 0.8)}, var(--dl-dusk) ${deg(at('maghrib'))}, var(--dl-night) ${deg(at('isha') + 8)}, var(--dl-deep) ${deg((at('isha') + at('fajr')) / 2)}, var(--dl-night) ${deg(at('fajr') - 8)}, var(--dl-dawn) ${deg((at('fajr') + at('sunrise')) / 2 + 4)}, var(--dl-day) ${deg(Math.min(354, at('sunrise') + 22))}, var(--dl-day) 360deg)`;
    const from = span ? ang(span[0]) : 0, gone = span ? ((here - from) % 360 + 360) % 360 : 0;
    const done = span && gone < 359 ? `conic-gradient(from ${deg(from)}, color-mix(in oklab, var(--dl-now) 34%, transparent) 0deg, var(--dl-now) ${deg(Math.max(1, gone))}, transparent ${deg(Math.max(1, gone) + 0.4)}, transparent 360deg)` : undefined;
    const track = (hour: boolean) => Array.from({ length: 144 }, (_, i) => i).filter(i => (i % 6 === 0) === hour).map(i => ray(i * 2.5 - noon / 4, R + 5, R + (hour ? 8 : 6.400))).join('');
    const ray = (a: number, r0: number, r1: number) => { const [x0, y0] = pt(a, r0), [x1, y1] = pt(a, r1); return `M${x0.toFixed(2)} ${y0.toFixed(2)}L${x1.toFixed(2)} ${y1.toFixed(2)}`; };
    const n0 = ang(night.from); let n1 = ang(night.to); if (n1 <= n0) n1 += 360;
    return (
        <>
            <span className="dl-face" aria-hidden="true" />
            <span className="dl-ring" style={{ background: light }} aria-hidden="true" />
            {done && <><span className="dl-ring is-glow" style={{ background: done }} aria-hidden="true" /><span className="dl-ring is-now" style={{ background: done }} aria-hidden="true" /></>}
            <span className="dl-ring is-depth" aria-hidden="true" />
            <svg viewBox="0 0 200 200" className="dial-ring day-dial" aria-hidden="true">
                <defs>
                    <radialGradient id="dl-pearl" cx=".38" cy=".34" r=".75"><stop className="dl-p-in" /><stop offset="1" className="dl-p-out" /></radialGradient>
                    <radialGradient id="dl-halo"><stop className="dl-p-in" stopOpacity=".7" /><stop offset=".3" className="dl-p-out" stopOpacity=".26" /><stop offset="1" className="dl-p-out" stopOpacity="0" /></radialGradient>
                </defs>
                <path d={SPIN} className="dl-engrave" />
                {[R - 3, R + 3].map(r => <circle key={r} cx="100" cy="100" r={r} className="dl-edge" />)}
                <circle cx="100" cy="100" r="98.600" className="dl-edge is-outer" />
                <path d={track(false)} className="dl-tick" /><path d={track(true)} className="dl-tick is-hour" />
                <path d={arc(n0, n1, R - 5.400)} className={`dl-night ${night.running ? 'is-running' : ''}`} />
                {PRAYER_ORDER.map(k => { const [x, y] = pt(at(k)), turn = (at(k) * Math.PI) / 180, big = k === focus; return k === 'sunrise' ? <circle key={k} cx={x} cy={y} r="1.100" className="dl-star" /> : <g key={k}>{big && <path d={star8(x, y, 6.600, turn)} className="dl-star is-halo" />}<path d={star8(x, y, big ? 4.100 : 2.900, turn)} className={`dl-star ${big ? 'is-focus' : ''}`} /></g>; })}
                <g className="dd-body" data-day={day || undefined} transform={`translate(${sx.toFixed(2)} ${sy.toFixed(2)})`}><circle r="18" fill="url(#dl-halo)" /><circle r="4.300" fill="url(#dl-pearl)" /></g>
            </svg>
        </>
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
    const hero = (
        <div className="today-hero">
            <div className="th-scene">
            <Skyline phase={skyAt(city, now).phase} />
            <Crown className="draw-in th-crown" style={{ color: 'var(--gold)' }} />
            <div className="th-greet" style={{ color: 'var(--gold)' }}>{linked ? t('Ассалому алейкум, {0}', linked.name) : `${weekday(now)} · ${dayMonth(now)}`}</div>
            <div className="th-date">
                {linked && `${weekday(now)}, ${dayMonth(now)} · `}<button onClick={() => go('#/calendar')} className="hijri-link">{hijri ? formatHijri(hijri) : t('Календарь')}</button>{ramadan && <span style={{ color: 'var(--gold)' }}> · {t('Рамазан мубарак')}</span>}
                {!ramadan && (holy || tonight || sunnah || sunnahNext) && <button onClick={() => go('#/calendar')} className="hijri-link hijri-sep" style={{ color: 'var(--gold)' }}>{tonight && (!holy || now.getHours() >= 12) ? t('бүгүн кечинде: {0}', tonight.name()) : holy ? holy.name() : sunnah ? t('сүннөт орозо күнү') : t('эртең сүннөт орозо')}</button>}
            </div>
            <div className="dial" role="timer" data-sky-cover>
                <DayDial times={times} now={now} span={shown ? [shown.at, shown.endsAt] : null} focus={focus.key} night={tahajjud} />
                <div className="dial-in">
                    <div className="dl-now">{shown ? t('Азыр') : t('Кийинки намаз')}</div>
                    <h1 key={focus.key} className="font-display dial-name" data-long={PRAYER_NAMES[focus.key].length > 7 ? 2 : PRAYER_NAMES[focus.key].length > 5 ? 1 : undefined}>{PRAYER_NAMES[focus.key]}</h1>
                    <div className="dial-below">
                    {left > 0 && <div className="dl-left" data-soon={soon || undefined}>{!shown ? t('{0} калды', dur(left)) : goal.key === 'sunrise' ? t('Күн чыкканга {0} калды', dur(left)) : ramadan && goal.key === 'maghrib' ? t('Ифтарга {0} калды', dur(left)) : t('{0} намазына {1}', PRAYER_NAMES[goal.key], dur(left))}</div>}
                    </div>
                </div>
                <ol className="dl-times" aria-label={t('Бүгүнкү намаз убактылары')}>
                    {PRAYER_ORDER.map(k => { const a = turnOf(times, times[k]) * Math.PI / 180; return <li key={k} data-on={k === focus.key || undefined} data-rise={k === 'sunrise' || undefined} style={{ ['--s' as string]: Math.sin(a).toFixed(4), ['--c' as string]: Math.cos(a).toFixed(4) }}><span>{PRAYER_NAMES[k]}</span><b className="font-display tabular">{clock(times[k], city.tz)}</b></li>; })}
                </ol>
                <p className="dl-low" data-on={tahajjud.running || undefined}>{t('Тахажжуд')} <b className="tabular">{clock(tahajjud.from, city.tz)}</b></p>
            </div>
            </div>
            <DayPath times={times} now={now} tz={city.tz} next={shown ? shown.key : next.key} />
            <nav className="almanac" aria-label={t('Намаз')}>
                <button onClick={() => go('#/namaz')}><Clock3 className="w-[1.05rem] h-[1.05rem]" strokeWidth={1.4} /><span>{t('Намаз убактылары')}</span></button>
                <button onClick={() => go('#/qibla')}><Compass className="w-[1.05rem] h-[1.05rem]" strokeWidth={1.4} /><span>{t('Кыбла')}</span></button>
                <button onClick={() => setSheet(true)} title={t('шаарды алмаштыруу')}><MapPin className="w-[1.05rem] h-[1.05rem]" strokeWidth={1.4} /><span>{city.name}</span></button>
            </nav>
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
