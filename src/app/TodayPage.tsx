import { useStanding } from './useStanding';
import { Skyline } from '../components/Skyline';
import { useStatsShown } from '../utils/statsPref';
import React, { Suspense, lazy, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronRight, Compass, MapPin, PenLine, Sunrise } from 'lucide-react';
import { Crown, Horn, Mark, Medallion } from '../components/Ornament';
import type { Theme } from '../theme';
import { useNow } from '../hooks/useNow';
import { loadCity } from '../utils/city';
import type { City, PrayerKey } from '../utils/prayer';
import { PRAYER_NAMES, PRAYER_ORDER, clock, nextPrayer, prayerNow, prayerTimes, tahajjudFor } from '../utils/prayer';
import { formatHijri, isRamadan } from '../utils/hijri';
import { hijriOf, holyDaysOf, shift, sunnahFast } from '../utils/islamicCalendar';
import { loadCalendar } from './fasting';
import { CampInvite } from './CampInvite';
import { TodayPlans } from './TodayPlans';
import { JournalTool, TodaySalah } from './TodaySalah';
import { TodayKaza } from './TodayKaza';
import { useMemberData } from './memberData';
import { currentSalah } from '../utils/salah';
import { roman } from '../utils/roman';
import { FirstSteps } from './FirstSteps';
import { loadZikr, todayTotal } from '../utils/zikr';
import { calculateMemberScore } from '../utils/scoring';
import { formatWeekRange } from '../utils/weekDates';
import { DayChallenges } from './DayChallenges';
import { useMyMemberId } from './myPerson';
import { withReload } from '../lazyLoad';
import { figure, t, dateLocale } from '../i18n';
import { AppFrame, Section } from './AppFrame';
import { AppContext } from './context';
import { dutyOf } from './duty';
import { useSelf } from './self';
import { go } from './route';
import { TASBIHAT_ORDER, currentPrayer, tasbihatDay } from './tasbihat';
import type { Ayah, Rendering, Surah } from './quranData';
import { ayahOfDay, loadIndex, loadSurah, loadTranslation, plainMeaning, translationLang } from './quranData';
import { loadLastRead, loadMarkedAt, loadMode } from './quranStore';
import { resumeOf } from '../utils/quranResume';
import { khatmOf } from '../utils/quranKhatm';
import { juzOf } from './quranPages';
import { loadPractice, pagesOn, tasbihatDone } from './practice';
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
    const rays = Array.from({ length: 8 }, (_, i) => i * 45);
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
            <path d={arc(day ? times.sunrise : times.maghrib, now, R)} className={`dd-trail ${day ? 'is-sun' : 'is-moon'}`} />
            {span && span[1].getTime() > now.getTime() && <>
                <path d={arc(span[0], span[1], R)} className="dd-win" />
                {now.getTime() > span[0].getTime() && <path d={arc(span[0], now, R)} className="dd-win-done" />}
            </>}
            {PRAYER_ORDER.map(k => {
                const [x, y] = pt(ang(times[k])); const big = k === focus; const s2 = big ? 4.2 : 2.5;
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

const fmt1 = (n: number) => (Math.round(n * 10) / 10).toFixed(1);

/** Everything about the jamaat in one place: the newest message, my own page, the house. Numbers come from the last week that was filled in. */
const JamaatBlock: React.FC<{ name: string | null; houseName: string | null }> = ({ name, houseName }) => {
    const { data, houseId, member, signedIn } = useContext(AppContext);
    const link = member?.status === 'linked' ? member.link : null;
    const { data: own } = useMemberData(!!link);
    const place = useStanding(data, houseId ?? link?.houseId ?? null);
    const mine = useMemo(() => {
        if (!link || !own) return null;
        for (let i = own.weeks.length - 1; i >= 0; i--) {
            const team = own.weeks[i].teams.find(x => x.id === link.houseId), me = team?.members.find(m => m.id === link.memberId);
            if (team?.submitted && me && !me.excused) return { week: own.weeks[i].weekNumber, score: calculateMemberScore(me) };
        }
        return null;
    }, [own, link]);
    const week = signedIn ? data?.weeks[data.weeks.length - 1] : undefined;
    const filled = week?.teams.filter(x => x.submitted).length ?? 0;
    const initial = (name ?? '').trim().charAt(0).toUpperCase();
    return (
        <Section eyebrow={t('Жамаат')}>
            <NewsTeaser />
            <nav className="jb" aria-label={t('Жамаат')}>
                {(link || name) && (
                    <button type="button" onClick={() => go('#/house/me')}>
                        <b className="jb-n font-display tabular">{mine ? fmt1(mine.score) : initial || '·'}</b>
                        <span className="font-display">{t('Барагым')}</span>
                        <small>{mine ? t('{0}-аптадагы упайым', mine.week) : houseName ?? name}</small>
                    </button>
                )}
                <button type="button" onClick={() => go('#/jamaat')}>
                    {place ? <b className="jb-n font-display tabular">{roman(place.place)}</b> : <b className="jb-n"><Mark size={30} /></b>}
                    <span className="font-display">{place && houseName ? houseName : t('Жамаат')}</span>
                    <small>{place ? t('{0} үйдүн ичинен', place.of) : t('үйлөрдүн жарышы')}</small>
                </button>
                {week && (
                    <button type="button" onClick={() => go('#/overview')}>
                        <b className="jb-n font-display tabular">{filled}<i>/{week.teams.length}</i></b>
                        <span className="font-display">{t('Жыйынтыктар')}</span>
                        <small>{t('{0}-апта', week.weekNumber)}</small>
                    </button>
                )}
            </nav>
        </Section>
    );
};

/** My own numbers, one view at a time. */
const MyProgress: React.FC<{ now: Date; synced: boolean; zikrToday: number }> = ({ now, synced, zikrToday }) => {
    const totals = useWeekTotals();
    const [view, setView] = useState<'week' | 'month'>('week');
    return (
        <Section eyebrow={t('Менин жолум')} action={view === 'week' ? <span className="qd-goal">{formatWeekRange(totals.start, totals.end)}</span> : undefined}>
            <div className="fm-kind mp-tabs" role="tablist" aria-label={t('Менин жолум')}>
                {([['week', t('Ушул апта')], ['month', t('Төрт апта')]] as const).map(([k, label]) => <button key={k} type="button" role="tab" aria-selected={view === k} data-on={view === k || undefined} onClick={() => setView(k)}>{label}</button>)}
            </div>
            <div key={view} className="mp-pane" role="tabpanel">{view === 'week' ? <WeekCard totals={totals} synced={synced} zikrToday={zikrToday} /> : <DayCalendar now={now} />}</div>
        </Section>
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
    const prayer = currentPrayer(city, now);
    const practice = loadPractice();
    const zikr = loadZikr();
    const last = loadLastRead();
    const resume = resumeOf({ opened: last, marked: loadMarkedAt(), read: khatmOf(practice.pages).round });
    const byMark = resume.from === 'marked';
    const { member, signedIn } = useContext(AppContext);
    const linked = member?.status === 'linked' ? member.link : null;
    const myMember = useMyMemberId();
    const { self } = useSelf();
    const zikrToday = todayTotal(zikr);
    const stats = useStatsShown('day');
    // four zeros tell a newcomer nothing, so the numbers wait for the first mark
    const began = zikrToday > 0 || [zikr.days, practice.tasbihat, practice.pages].some(x => Object.keys(x ?? {}).length > 0);
    const tasDay = tasbihatDay(city, now);
    const readToday = TASBIHAT_ORDER.filter(p => tasbihatDone(practice, p, tasDay)).length;
    const doneNow = tasbihatDone(practice, prayer, tasDay);

    const account = member?.status === 'linked' || member?.status === 'unlinked';
    // with an account the steps wait for the saved data, so they stand last there and push nothing down when they come
    const steps = <FirstSteps onCity={() => setSheet(true)} hasAccount={account} />;
    const hero = (
        <div ref={heroRef} className="monument today-hero relative flex flex-col items-center text-center pt-14 sm:pt-10 pb-6 sm:pb-12">
            <div className="hero-hi">
            <Crown className="draw-in hero-crown h-auto w-[min(12rem,52%)]" style={{ color: 'var(--gold)' }} />
            <div className="eyebrow mt-4 inline-flex items-center gap-2.5" style={{ color: 'var(--gold)' }}><span className="greet-horn" aria-hidden="true"><Horn size={18} strokeWidth={4} /></span>{linked ? t('Ассалому алейкум, {0}', linked.name) : `${weekday(now)} · ${dayMonth(now)}`}<span className="greet-horn" aria-hidden="true"><Horn size={18} strokeWidth={4} /></span></div>
            <div className="text-[0.85rem] italic mt-1.5" style={{ color: 'var(--text-muted)' }}>
                {linked && `${weekday(now)}, ${dayMonth(now)} · `}<button onClick={() => go('#/calendar')} className="hijri-link">{hijri ? formatHijri(hijri) : t('Календарь')}</button>{ramadan && <span style={{ color: 'var(--gold)' }}> · {t('Рамазан мубарак')}</span>}
                {!ramadan && (holy || tonight || sunnah || sunnahNext) && <button onClick={() => go('#/calendar')} className="hijri-link hijri-sep" style={{ color: 'var(--gold)' }}>{tonight && (!holy || now.getHours() >= 12) ? t('бүгүн кечинде: {0}', tonight.name()) : holy ? holy.name() : sunnah ? t('сүннөт орозо күнү') : t('эртең сүннөт орозо')}</button>}
            </div>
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
            <div className="hero-act">
                <TodaySalah now={now} city={city} />
                <nav className="hero-tools" aria-label={t('Намаз')}>
                    <button type="button" onClick={() => go('#/namaz')} aria-label={`${t('Намаз убактылары')}, ${t('Күн чыгыш')} ${clock(times.sunrise, city.tz)}`}><Sunrise strokeWidth={1.4} /><span className="tabular">{clock(times.sunrise, city.tz)}</span></button>
                    <button type="button" onClick={() => go('#/qibla')}><Compass strokeWidth={1.4} /><span>{t('Кыбла')}</span></button>
                    <button type="button" onClick={() => setSheet(true)} title={t('шаарды алмаштыруу')}><MapPin strokeWidth={1.4} /><span>{city.name}</span></button>
                    <JournalTool now={now} city={city} />
                </nav>
            </div>
            <Skyline />
        </div>
    );

    return (
        <AppFrame page="today" title={t('Менин күнүм')} hero={hero} theme={theme} onToggleTheme={onToggleTheme}>
            <div className="day-top">
                <DutyLine />
                <CampInvite />
                {authError && (
                    <div role="alert" className="mt-6 px-4 py-3 text-[0.92rem]" style={{ borderLeft: '2px solid var(--danger)', color: 'var(--text-secondary)' }}>
                        {authError.text}
                        <div className="text-[0.75rem] mt-1" style={{ color: 'var(--text-muted)' }}>{authError.detail}</div>
                        <button onClick={() => go('#/kiruu')} className="text-[0.72rem] tracking-[0.16em] uppercase mt-2" style={{ color: 'var(--gold)' }}>{t('Кирүүнү текшерүү')} →</button>
                    </div>
                )}
            </div>
            <div className="day-cols">
                <div>
                    <Section eyebrow={t('Бүгүн')} action={<button type="button" className="eyebrow hit" style={{ color: 'var(--gold)' }} onClick={() => go('#/calendar')}>{t('Күндүн планы')}</button>}>
                    <div className="now3">
                        <button onClick={() => go(`#/tasbihat/${prayer}`)} className="now3-col">
                            <span className={`now3-gem ${doneNow ? 'is-done' : ''}`} aria-hidden="true">{doneNow && <Check className="w-4 h-4" strokeWidth={2} />}</span>
                            <span className="now3-t font-display">{t('Тасбихат')}</span>
                            <span className="now3-s">{doneNow ? t('Окулду · {0} / 5', readToday) : t('Бүгүн {0} / 5', readToday)}</span>
                        </button>
                        <button onClick={() => go('#/zikr/namaz')} className="now3-col">
                            <span className="now3-n font-display tabular" aria-hidden="true">33</span>
                            <span className="now3-t font-display">{t('Тасбих')}</span>
                            <span className="now3-s tabular">{zikrToday > 0 ? t('Бүгүн {0} зикир', figure(zikrToday)) : '33 · 33 · 34'}</span>
                        </button>
                        <button onClick={() => go(byMark ? `#/quran/p/${resume.page}` : last ? (last.page && loadMode() !== 'surah' ? `#/quran/p/${last.page}` : `#/quran/${last.surah}:${last.ayah}`) : '#/quran')} className="now3-col">
                            <span className="now3-ar quran-text" aria-hidden="true">ق</span>
                            <span className="now3-t font-display">{byMark ? t('{0}-бет', resume.page) : last ? last.name : t('Куран')}</span>
                            <span className="now3-s">{byMark ? t('{0}-пара · бүгүн {1} бет', juzOf(resume.page), pagesOn(practice)) : last ? t('{0}-аят · бүгүн {1} бет', last.ayah, pagesOn(practice)) : t('Окуп баштоо')}</span>
                        </button>
                    </div>
                        <TodayKaza now={now} prayer={currentSalah(city, now)} />
                        <TodayPlans now={now} />
                    </Section>
                    {!signedIn && !account && steps}
                    <Section eyebrow={t('Чакырыктар')} action={<button type="button" className="eyebrow hit" style={{ color: 'var(--gold)' }} onClick={() => go('#/challenges')}>{t('Баары')}</button>}>
                        <DayChallenges memberId={myMember} tahajjudFrom={clock(tahajjud.from, city.tz)} tahajjudRunning={tahajjud.running} />
                    </Section>
                    {!signedIn && account && steps}
                </div>
                <div>
                    <Section eyebrow={t('Күндүн аяты')}>
                        <DailyAyah now={now} />
                    </Section>
                    {stats && began && <MyProgress now={now} synced={!!self} zikrToday={zikrToday} />}
                    {linked || signedIn ? <JamaatBlock name={linked?.name ?? self?.name ?? null} houseName={linked?.houseName ?? self?.houseName ?? null} />
                        : member?.status === 'unlinked' && (
                            <Section eyebrow={t('Аккаунт')}>
                                <RowLink onClick={() => go('#/account')} title={member.name} sub={t('Жеке аккаунт. Жамааттын мүчөсү болсоңуз, капитаныңызга {0} дарегин айтыңыз.', member.email)} />
                            </Section>
                        )}
                </div>
            </div>
            {sheet && <Suspense fallback={null}><CitySheet onClose={() => setSheet(false)} onCityChange={c => setCity(c)} onTimetable={() => { setSheet(false); go('#/namaz'); }} /></Suspense>}
        </AppFrame>
    );
};
