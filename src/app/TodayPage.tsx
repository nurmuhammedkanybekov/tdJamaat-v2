import { DayWatch } from './DayWatch';
import { Counting } from '../components/Counting';
import { useStatsShown } from '../utils/statsPref';
import React, { Suspense, lazy, useContext, useEffect, useMemo, useState } from 'react';
import { Home as HomeIcon, Trophy, UserRound, Users, Check, ChevronRight, MoonStar, PenLine } from 'lucide-react';
import { Horn } from '../components/Ornament';
import type { Theme } from '../theme';
import { useNow } from '../hooks/useNow';
import { loadCity } from '../utils/city';
import type { City } from '../utils/prayer';
import { PRAYER_NAMES, clock, nextPrayer, prayerNow, prayerTimes, tahajjudFor } from '../utils/prayer';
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
    // the greeting without the name, which stands on its own line
    const hero = (
        <DayWatch times={times} now={now} city={city} focus={focus.key} night={tahajjud.from}
            say={!shown ? t('{0} калды', dur(left)) : goal.key === 'sunrise' ? t('Күн чыкканга {0} калды', dur(left)) : ramadan && goal.key === 'maghrib' ? t('Ифтарга {0} калды', dur(left)) : t('{0} намазына {1}', PRAYER_NAMES[goal.key], dur(left))}
            note={ramadan ? t('Рамазан мубарак') : (holy || tonight || sunnah || sunnahNext) ? <button onClick={() => go('#/calendar')}>{tonight && (!holy || now.getHours() >= 12) ? t('бүгүн кечинде: {0}', tonight.name()) : holy ? holy.name() : sunnah ? t('сүннөт орозо күнү') : t('эртең сүннөт орозо')}</button>
                : tahajjud.running ? `${t('Тахажжуд')} ${clock(tahajjud.from, city.tz)}` : undefined}
            date={<><span>{weekday(now)}, {dayMonth(now)}</span><button onClick={() => go('#/calendar')}>{hijri ? formatHijri(hijri) : t('Календарь')}</button><button onClick={() => setSheet(true)} title={t('шаарды алмаштыруу')}>{city.name}</button></>} />
    );

    return (
        <AppFrame page="today" title={t('Менин күнүм')} hero={hero} date={<><span>{dayMonth(now)}</span>{hijri && <><i aria-hidden="true" /><span>{formatHijri(hijri)}</span></>}</>} theme={theme} onToggleTheme={onToggleTheme}>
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
