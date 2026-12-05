// #/calendar — the Islamic calendar, the fasts and the day plans.
//
//   · today: the hijri date, what the day is, what is left from before;
//   · the month: gregorian and hijri days, holy days, sunnah fasting days,
//     fasts (intended, kept, missed) and days with plans;
//   · the chosen day: its fast (kind and state), its tasks (once or
//     repeating, after a prayer or at a time) and a note;
//   · below: the seven days ahead, the fasting record (Ramadan, make-up
//     fasts owed and made up) and the dates of the year.
// Everything is saved at once, on this device and (with an account) to it.
import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppContext } from './context';
import { go } from './route';
import { ChallengeLink } from '../components/MonthChallenge';
import { Planner } from './Planner';
import { WeekPlanner } from './WeekPlanner';
import { Check, ChevronLeft, ChevronRight, Minus, Moon, MoonStar, Plus, Undo2 } from 'lucide-react';
import { useTahajjud } from './tahajjudStore';
import { toggleNight } from '../utils/tahajjud';
import { dayKey } from '../utils/zikr';
import type { Theme } from '../theme';
import { t, dateLocale } from '../i18n';
import { AppFrame } from './AppFrame';
import { Horn, OrnamentDivider } from '../components/Ornament';
import { HIJRI_MONTHS, formatHijri } from '../utils/hijri';
import type { HijriDate } from '../utils/hijri';
import { HOLY_DAYS, daysBetween, hijriOf, holyDaysOf, noFast, ramadanDays, shift, sunnahFast, upcoming } from '../utils/islamicCalendar';
import type { CalendarStore, FastKind, FastState, When } from './fasting';
import { addTask, fastOn, isDone, leftOver, loadCalendar, moveTask, noteOn, qazaLedger, saveCalendar, setFast, setNote, tasksOn, unconfirmedFasts } from './fasting';

const KY_MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const KY_WD = () => [t('жекшемби'), t('дүйшөмбү'), t('шейшемби'), t('шаршемби'), t('бейшемби'), t('жума'), t('ишемби')];
const monthName = (d: Date) => (dateLocale() ? d.toLocaleDateString(dateLocale()!, { month: 'long', year: 'numeric' }) : `${d.getFullYear()}-жыл, ${KY_MONTHS[d.getMonth()]}`);
const dayLabel = (d: Date) => (dateLocale() ? d.toLocaleDateString(dateLocale()!, { weekday: 'long', day: 'numeric', month: 'long' }) : `${d.getDate()}-${KY_MONTHS[d.getMonth()]}, ${KY_WD()[d.getDay()]}`);
const shortDay = (d: Date) => (dateLocale() ? d.toLocaleDateString(dateLocale()!, { day: 'numeric', month: 'short' }).replace('.', '') : `${d.getDate()}-${KY_MONTHS[d.getMonth()].slice(0, 3)}`);
const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
const weekdayName = (d: Date) => cap(dateLocale() ? d.toLocaleDateString(dateLocale()!, { weekday: 'long' }) : KY_WD()[d.getDay()]);
const monthShort = (d: Date) => (dateLocale() ? d.toLocaleDateString(dateLocale()!, { month: 'short' }).replace('.', '') : KY_MONTHS[d.getMonth()].slice(0, 3));
const WEEK = () => [t('Дш'), t('Шш'), t('Шр'), t('Бш'), t('Жм'), t('Иш'), t('Жш')];
const noon = (d: Date) => { const x = new Date(d); x.setHours(12, 0, 0, 0); return x; };

/* ── names ─────────────────────────────────────────────────────────────── */

const KIND_FULL: Record<FastKind, () => string> = {
    ramadan: () => t('Рамазан орозосу'), sunnah: () => t('Сүннөт орозо'), nafl: () => t('Нафил орозо'), qaza: () => t('Каза орозо')
};
const STATE_NAME: Record<Exclude<FastState, 'off'>, () => string> = {
    plan: () => t('Пландалган'), kept: () => t('Кармадым'), missed: () => t('Кармаган жокмун'), excused: () => t('Себептүү'), broken: () => t('Бузулду')
};
/** The days marked in the month as sunnah fasting days: Monday, Thursday,
 *  Arafa, Ashura and Shawwal's six (the white days stay in the day's own
 *  words only, so the month is not crowded). */
const markedSunnah = (d: Date, h: HijriDate | null) => {
    const why = sunnahFast(d, h);
    if (why && h && h.day >= 13 && h.day <= 15 && why === t('Ак күндөр (13, 14, 15)')) return d.getDay() === 1 || d.getDay() === 4 ? why : null;
    return why;
};
const WHEN_NAME: Record<string, () => string> = {
    fajr: () => t('Багымдаттан кийин'), dhuhr: () => t('Бешимден кийин'), asr: () => t('Асрдан кийин'), maghrib: () => t('Шамдан кийин'), isha: () => t('Куптандан кийин')
};
const whenName = (w: When) => (!w ? '' : WHEN_NAME[w]?.() ?? w);

/** The fast one would most likely keep on this day. */
/** Re-read the store whenever it changes (here, or from another device). */
const useCalendar = () => {
    const [s, set] = useState(loadCalendar);
    useEffect(() => {
        const on = () => set(loadCalendar());
        window.addEventListener('tdjamaat-calendar', on);
        window.addEventListener('tdjamaat-cloud', on);
        window.addEventListener('storage', on);
        return () => { window.removeEventListener('tdjamaat-calendar', on); window.removeEventListener('tdjamaat-cloud', on); window.removeEventListener('storage', on); };
    }, []);
    return s;
};
const save = (fn: (s: CalendarStore) => CalendarStore) => { const before = loadCalendar(); const after = fn(before); if (after !== before) saveCalendar(after); };

type Tab = 'week' | 'year';

export const CalendarPage: React.FC<{ theme: Theme; onToggleTheme: () => void }> = ({ theme, onToggleTheme }) => {
    const store = useCalendar();
    const today = useMemo(() => noon(new Date()), []);
    const { member } = useContext(AppContext);
    const linked = member?.status === 'linked' ? member.link : null;
        // Another page (Orozo) can ask the calendar to open on a given day.
    const [picked, setPicked] = useState<Date>(() => {
        try { const k = sessionStorage.getItem('tdjamaat-cal-open'); sessionStorage.removeItem('tdjamaat-cal-open'); if (k && /^\d{4}-\d{2}-\d{2}$/.test(k)) return noon(new Date(`${k}T12:00:00`)); } catch { /* not critical */ }
        return today;
    });
    const [month, setMonth] = useState(() => new Date(picked.getFullYear(), picked.getMonth(), 1, 12));
    const [tab, setTab] = useState<Tab>('week');
    const [view, setViewState] = useState<'month' | 'week'>(() => { try { return localStorage.getItem('tdjamaat-cal-view') === 'week' ? 'week' : 'month'; } catch { return 'month'; } });
    const setView = (v: 'month' | 'week') => { setViewState(v); try { localStorage.setItem('tdjamaat-cal-view', v); } catch { /* not critical */ } };
    const off = store.offset;
    const leafRef = useRef<HTMLElement>(null);

    /** Open a day: its month in the grid, its leaf in view (on a phone). */
    const open = (d: Date, scroll = true) => {
        setPicked(noon(d));
        setMonth(new Date(d.getFullYear(), d.getMonth(), 1, 12));
        if (scroll) window.setTimeout(() => leafRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30);
    };

    const h = hijriOf(today, off);
    const holyToday = holyDaysOf(h);
    const sunnahToday = sunnahFast(today, h);
    const nextHoly = useMemo(() => upcoming(today, off, 1)[0], [today, off]);
    const left = leftOver(store, today);
    const unconfirmed = unconfirmedFasts(store, today);

    return (
        <AppFrame page="calendar" title={t('Календарь')} theme={theme} onToggleTheme={onToggleTheme}>
            <div className="max-w-[68rem] mx-auto pt-6">
                {/* Today */}
                <header className="cal-today">
                    <div className="eyebrow" style={{ color: 'var(--gold)' }}><span className="greet-horn" aria-hidden="true"><Horn size={18} strokeWidth={4} /></span>{t('Бүгүн')}<span className="greet-horn" aria-hidden="true"><Horn size={18} strokeWidth={4} /></span></div>
                    <div className="font-display cal-today-h">{h ? formatHijri(h) : ''}</div>
                    <div className="text-[0.95rem]" style={{ color: 'var(--text-muted)' }}>{dayLabel(today)}</div>
                    <p className="cal-today-note">
                        {holyToday.length > 0 ? holyToday.map(x => x.name()).join(' · ')
                            : h?.month === 9 ? t('Рамазан, {0}-орозо', h.day)
                                : sunnahToday ? t('Бүгүн орозо кармоо сүннөт: {0}', sunnahToday)
                                    : nextHoly ? t('{0}: {1} күндөн кийин', nextHoly.day.name(), nextHoly.inDays) : ''}
                    </p>
                    {linked && <ChallengeLink memberId={linked.memberId} onOpen={() => go('#/house/me?jattoo')} />}
                </header>

                {/* What is waiting from earlier days */}
                {(left.length > 0 || unconfirmed.length > 0) && (
                    <section className="cal-wait" aria-label={t('Мурунку күндөрдөн')}>
                        {unconfirmed.map(({ day, fast }) => (
                            <div key={day.toISOString()} className="cal-wait-row">
                                <span className="cal-wait-what"><b>{KIND_FULL[fast.k]()}</b> · {shortDay(day)}<span className="block text-[0.82rem]" style={{ color: 'var(--text-muted)' }}>{t('Ниет кылган элеңиз. Кармадыңызбы?')}</span></span>
                                <span className="cal-wait-act">
                                    <button onClick={() => save(s => setFast(s, day, fast.k, 'kept'))}>{t('Ооба')}</button>
                                    <button onClick={() => save(s => setFast(s, day, fast.k, 'missed'))}>{t('Кармаган жокмун')}</button>
                                </span>
                            </div>
                        ))}
                        {left.length > 0 && (
                            <div className="cal-wait-row">
                                <span className="cal-wait-what"><b>{t('{0|аткарылбаган иш|аткарылбаган иш}', left.length)}</b><span className="block text-[0.82rem]" style={{ color: 'var(--text-muted)' }}>{left.slice(0, 3).map(x => x.text).join(' · ')}{left.length > 3 ? ' …' : ''}</span></span>
                                <span className="cal-wait-act">
                                    <button onClick={() => save(s => left.reduce((acc, x) => moveTask(acc, x.id, today), s))}>{t('Бүгүнгө көчүрүү')}</button>
                                    <button onClick={() => open(new Date(`${left[0].day}T12:00:00`))}>{t('Көрүү')}</button>
                                </span>
                            </div>
                        )}
                    </section>
                )}

                {/* Two ways to look: the month with the day beside it, or the week as a planner. */}
                <nav className="cal-kinds cal-view" role="tablist" aria-label={t('Көрүнүш')}>
                    <button role="tab" aria-selected={view === 'month'} data-on={view === 'month' || undefined} onClick={() => setView('month')}>{t('Ай')}</button>
                    <button role="tab" aria-selected={view === 'week'} data-on={view === 'week' || undefined} onClick={() => setView('week')}>{t('Апта')}</button>
                </nav>
                {view === 'week' && <WeekPlanner store={store} today={today} onOpen={d => { setView('month'); open(d); }} />}
                {view === 'month' && <div className="cal-main">
                    <MonthGrid store={store} month={month} setMonth={setMonth} picked={picked} today={today} onPick={d => open(d, window.innerWidth < 1024)} />
                    <section ref={leafRef} className="cal-leaf" aria-live="polite">
                        <DayLeaf key={picked.toISOString()} store={store} day={picked} today={today} />
                    </section>
                </div>}

                <OrnamentDivider className="mt-20" />

                {/* Below: the week ahead, the fasts, the year */}
                <div className="max-w-[46rem] mx-auto mt-8">
                    <nav className="cal-kinds cal-tabs" role="tablist">
                        {([['week', t('Жума ичинде')], ['year', t('Майрамдар')]] as Array<[Tab, string]>).map(([k, l]) => (
                            <button key={k} role="tab" aria-selected={tab === k} data-on={tab === k || undefined} onClick={() => setTab(k)}>{l}</button>
                        ))}
                    </nav>
                    {tab === 'week' && <Agenda store={store} today={today} onOpen={open} />}
                    {tab === 'year' && <YearAhead store={store} today={today} onOpen={open} />}
                </div>
            </div>
        </AppFrame>
    );
};

/* ── The month ─────────────────────────────────────────────────────────── */

const MonthGrid: React.FC<{ store: CalendarStore; month: Date; setMonth: React.Dispatch<React.SetStateAction<Date>>; picked: Date; today: Date; onPick: (d: Date) => void }> = ({ store, month, setMonth, picked, today, onPick }) => {
    const off = store.offset;
    const cells = useMemo(() => {
        const lead = (month.getDay() + 6) % 7;
        const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
        const out: Array<Date | null> = Array.from({ length: lead }, () => null);
        for (let i = 1; i <= days; i++) out.push(new Date(month.getFullYear(), month.getMonth(), i, 12));
        while (out.length % 7) out.push(null);
        return out;
    }, [month]);
    const hijriSpan = useMemo(() => {
        const a = hijriOf(month, off), b = hijriOf(new Date(month.getFullYear(), month.getMonth() + 1, 0, 12), off);
        if (!a || !b) return '';
        return a.month === b.month ? `${HIJRI_MONTHS[a.month - 1]} ${a.year}` : `${HIJRI_MONTHS[a.month - 1]} – ${HIJRI_MONTHS[b.month - 1]} ${b.year}`;
    }, [month, off]);
    const thisMonth = month.getFullYear() === today.getFullYear() && month.getMonth() === today.getMonth();
    const go = (n: number) => setMonth(m => new Date(m.getFullYear(), m.getMonth() + n, 1, 12));
    // On a keyboard, as in a desktop calendar: ← → turn the month, T comes back to today
    // (never while typing in a field).
    useEffect(() => {
        const key = (e: KeyboardEvent) => {
            const el = e.target as HTMLElement | null;
            if (e.metaKey || e.ctrlKey || e.altKey || (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)))) return;
            if (e.key === 'ArrowLeft') { e.preventDefault(); setMonth(m => new Date(m.getFullYear(), m.getMonth() - 1, 1, 12)); }
            else if (e.key === 'ArrowRight') { e.preventDefault(); setMonth(m => new Date(m.getFullYear(), m.getMonth() + 1, 1, 12)); }
            else if (e.key === 't' || e.key === 'T' || e.key === 'е' || e.key === 'Е') { setMonth(new Date(today.getFullYear(), today.getMonth(), 1, 12)); onPick(today); }
        };
        window.addEventListener('keydown', key);
        return () => window.removeEventListener('keydown', key);
    }, [setMonth, today, onPick]);
    // a swipe sideways turns the month (on a phone)
    const touch = useRef<number | null>(null);

    return (
        <section className="cal-month" onTouchStart={e => { touch.current = e.touches[0].clientX; }} onTouchEnd={e => { const x = touch.current; touch.current = null; if (x === null) return; const dx = e.changedTouches[0].clientX - x; if (Math.abs(dx) > 60) go(dx < 0 ? 1 : -1); }}>
            <div className="cal-head">
                <button onClick={() => go(-1)} aria-label={t('Мурунку ай')} className="cal-nav"><ChevronLeft className="w-5 h-5" /></button>
                <div className="text-center min-w-0">
                    <div className="font-display text-[1.6rem] leading-tight" style={{ color: 'var(--text-primary)' }}>{monthName(month)}</div>
                    <div className="text-[0.85rem] italic" style={{ color: 'var(--gold)' }}>{hijriSpan}</div>
                </div>
                <button onClick={() => go(1)} aria-label={t('Кийинки ай')} className="cal-nav"><ChevronRight className="w-5 h-5" /></button>
            </div>
            {/* The month in three figures, and its holy days in a line. */}
            {(() => {
                const ds = cells.filter((d): d is Date => !!d);
                const sun = ds.filter(d => { const hd = hijriOf(d, off); return markedSunnah(d, hd) && !noFast(hd); }).length;
                const kept = ds.filter(d => fastOn(store, d)?.s === 'kept').length;
                const tasks = ds.flatMap(d => tasksOn(store, d).map(x => isDone(x, d)));
                const holyList = ds.flatMap(d => holyDaysOf(hijriOf(d, off)).map(x => ({ d, name: x.name() })));
                return (<>
                    <div className="cal-sum">
                        <span><b className="font-display tabular">{sun}</b><small>{t('сүннөт күн')}</small></span>
                        <span><b className="font-display tabular">{kept}</b><small>{t('орозо кармалды')}</small></span>
                        <span><b className="font-display tabular">{tasks.filter(Boolean).length}{tasks.length > 0 && <i>/{tasks.length}</i>}</b><small>{t('иш аткарылды')}</small></span>
                    </div>
                    {holyList.length > 0 && <p className="cal-sum-holy">{holyList.map((x, i) => <button key={i} type="button" onClick={() => onPick(x.d)}><b className="tabular">{x.d.getDate()}</b>{x.name}</button>)}</p>}
                </>);
            })()}
            <div className="cal-grid mt-4">
                {WEEK().map((w, i) => <span key={w} className="cal-wd" data-sun={i === 0 || i === 3 ? '' : undefined}>{w}</span>)}
                {cells.map((d, i) => {
                    if (!d) return <span key={`e${i}`} />;
                    const hd = hijriOf(d, off);
                    const holy = holyDaysOf(hd);
                    const fast = fastOn(store, d);
                    const tasks = tasksOn(store, d);
                    const open = tasks.filter(x => !isDone(x, d)).length;
                    const isToday = daysBetween(d, today) === 0;
                    const sel = daysBetween(d, picked) === 0;
                    return (
                        <button key={d.getDate()} onClick={() => onPick(d)} className="cal-day" aria-pressed={sel}
                            data-today={isToday || undefined} data-sel={sel || undefined} data-past={daysBetween(d, today) > 0 || undefined}
                            data-holy={holy.length ? holy[0].kind : undefined} data-fast={fast?.s} data-ram={hd?.month === 9 || undefined}
                            data-no={noFast(hd) || undefined} data-sunnah={markedSunnah(d, hd) ? '' : undefined}
                            aria-label={`${dayLabel(d)}${hd ? ', ' + formatHijri(hd) : ''}${holy.length ? ', ' + holy.map(x => x.name()).join(', ') : ''}${fast ? ', ' + KIND_FULL[fast.k]() + ': ' + STATE_NAME[fast.s as Exclude<FastState, 'off'>]() : ''}${tasks.length ? ', ' + t('{0|иш|иш}', tasks.length) : ''}`}>
                            <span className="cal-g tabular">{d.getDate()}</span>
                            <span className="cal-h tabular">{hd ? (hd.day === 1 ? HIJRI_MONTHS[hd.month - 1].slice(0, 3) : hd.day) : ''}</span>
                            {fast && <i className="cal-fast" aria-hidden="true" />}
                            {tasks.length > 0 && <i className="cal-task" data-all={open === 0 || undefined} aria-hidden="true" />}
                        </button>
                    );
                })}
            </div>
            <div className="cal-legend">
                <span><i className="lg-fast" />{t('кармалды')}</span>
                <span><i className="lg-plan" />{t('пландалды')}</span>
                <span><i className="lg-task" />{t('иштер')}</span>
                <span><i className="lg-holy" />{t('майрам, түн')}</span>
                <span><b className="font-display" style={{ color: 'var(--gold)', fontWeight: 400 }}>14</b>&nbsp;{t('сүннөт орозо күндөрү')}</span>
            </div>
            {!thisMonth && <div className="text-center mt-3"><button className="cal-back" onClick={() => { setMonth(new Date(today.getFullYear(), today.getMonth(), 1, 12)); onPick(today); }}><Undo2 className="w-3.5 h-3.5" />{t('Бүгүнгө кайтуу')}</button></div>}
        </section>
    );
};

/* ── The chosen day ────────────────────────────────────────────────────── */

const DayLeaf: React.FC<{ store: CalendarStore; day: Date; today: Date }> = ({ store, day, today }) => {
    const off = store.offset;
    const h = hijriOf(day, off);
    const holy = holyDaysOf(h);
    const rel = daysBetween(today, day);
    return (
        <>
            <div className="eyebrow" style={{ color: 'var(--gold)' }}>{h ? formatHijri(h) : ''}{rel === 0 ? ` · ${t('бүгүн')}` : rel === 1 ? ` · ${t('эртең')}` : rel === -1 ? ` · ${t('кечээ')}` : ''}</div>
            <h2 className="font-display text-[1.9rem] sm:text-[2.2rem] leading-tight mt-2" style={{ color: 'var(--text-primary)' }}>{dayLabel(day)}</h2>
            {holy.map(x => <p key={x.key} className="cal-pick-holy"><b>{x.name()}</b>{x.note && <span>{x.note()}</span>}</p>)}
            <FastControl store={store} day={day} today={today} h={h} />
            <TahajjudDay day={day} today={today} />
            <Planner store={store} day={day} today={today} />
            <DayNote store={store} day={day} />
        </>
    );
};

/** The night before this day's Fajr: was tahajjud prayed? One tap, into the same
 *  night log the Tahajjud challenge and the month's challenge read. */
const TahajjudDay: React.FC<{ day: Date; today: Date }> = ({ day, today }) => {
    const [th, update] = useTahajjud();
    if (daysBetween(today, day) > 0) return null;
    const eve = new Date(day.getFullYear(), day.getMonth(), day.getDate() - 1);
    const key = dayKey(eve);
    const done = th.nights.includes(key);
    return (
        <div className="fx-day is-quiet cal-th">
            <span className="fx-day-q"><MoonStar className="w-4 h-4" />{t('Тахажжуд')}</span>
            <button type="button" className="cal-th-tick" data-done={done || undefined} aria-pressed={done} onClick={() => update(x => toggleNight(x, key))}>
                <i aria-hidden="true">{done && <Check className="w-3 h-3" strokeWidth={3} />}</i>{done ? t('түнү окулду') : t('белгилөө')}
            </button>
        </div>
    );
};

export const FastControl: React.FC<{ store: CalendarStore; day: Date; today: Date; h: HijriDate | null }> = ({ store, day, today, h }) => {
    const fast = fastOn(store, day);
    const sunnah = sunnahFast(day, h);
    const ledger = qazaLedger(store);
    const [wantFast, setWantFast] = useState(false);
    useEffect(() => setWantFast(false), [day]);
    const rel = daysBetween(today, day);
    const future = rel > 0, isToday = rel === 0;
    const inRamadan = h?.month === 9;
    if (noFast(h)) return <p className="fx-day is-quiet">{t('Бул күнү орозо кармалбайт.')}</p>;
    const k: FastKind = inRamadan ? 'ramadan' : sunnah ? 'sunnah' : 'nafl';
    const set = (kind: FastKind, st: FastState) => save(s2 => setFast(s2, day, kind, st));
    // One sentence and the few things that can be done about it, for this day.
    // An ordinary day: no invitation, only a quiet way to mark a voluntary or make-up fast.
    if ((!fast || fast.s === 'off') && !inRamadan && !sunnah && !wantFast) {
        return (
            <div className="fx-day is-quiet">
                <span className="fx-day-q"><Moon className="w-4 h-4" />{t('Кадимки күн')}</span>
                <span className="oz2-btns"><button type="button" onClick={() => setWantFast(true)}>{t('Орозо белгилөө')}</button></span>
            </div>
        );
    }
    if (!fast || fast.s === 'off') {
        return (
            <div className="fx-day">
                <span className="fx-day-q"><Moon className="w-4 h-4" />{inRamadan ? t('Рамазандын {0}-күнү', h?.day ?? '') : sunnah ? t('Сүннөт орозо күнү: {0}', sunnah) : t('Орозо')}</span>
                <span className="oz2-btns">
                    {future && <button type="button" className="is-main" onClick={() => set(k, 'plan')}>{t('Кармайм')}</button>}
                    {isToday && <button type="button" className="is-main" onClick={() => set(k, 'plan')}>{t('Кармап жатам')}</button>}
                    {!future && <button type="button" className={isToday ? '' : 'is-main'} onClick={() => set(k, 'kept')}>{t('Кармадым')}</button>}
                    {!inRamadan && ledger.left > 0 && <button type="button" onClick={() => set('qaza', future || isToday ? 'plan' : 'kept')}>{t('Каза катары')}</button>}
                    {inRamadan && !future && <button type="button" onClick={() => set('ramadan', 'excused')}>{t('Себептүү')}</button>}
                </span>
            </div>
        );
    }
    return (
        <div className="fx-day" data-state={fast.s}>
            <span className="fx-day-q"><Moon className="w-4 h-4" /><b>{KIND_FULL[fast.k]()}</b> · {fast.s === 'plan' ? (future ? t('пландалды') : t('ниет кылынды')) : STATE_NAME[fast.s as Exclude<FastState, 'off'>]().toLowerCase()}</span>
            <span className="oz2-btns">
                {fast.s === 'plan' && !future && <button type="button" className="is-main" onClick={() => set(fast.k, 'kept')}>{t('Кармадым')}</button>}
                {fast.s === 'plan' && !future && <button type="button" onClick={() => set(fast.k, 'broken')}>{t('Бузулду')}</button>}
                {fast.s !== 'plan' && !future && <button type="button" onClick={() => set(fast.k, 'plan')}>{t('Өзгөртүү')}</button>}
                <button type="button" className="is-undo" onClick={() => set(fast.k, 'off')}>{fast.s === 'plan' ? t('Жокко чыгаруу') : t('Белгини алуу')}</button>
            </span>
        </div>
    );
};



const DayNote: React.FC<{ store: CalendarStore; day: Date }> = ({ store, day }) => {
    const [text, setText] = useState(() => noteOn(store, day));
    const [saved, setSaved] = useState<'' | 'saving' | 'saved'>('');
    const latest = useRef(text);
    latest.current = text;
    // Saved as one types (a moment after the last key), and on leaving the day.
    useEffect(() => {
        if (text === noteOn(loadCalendar(), day)) return;
        setSaved('saving');
        const id = window.setTimeout(() => { save(s => setNote(s, day, text)); setSaved('saved'); }, 600);
        return () => window.clearTimeout(id);
    }, [text, day]);
    useEffect(() => () => { save(s => setNote(s, day, latest.current)); }, [day]);
    return (
        <div className="cal-block">
            <label className="cal-block-h" htmlFor="cal-note">{t('Эскертме')}{saved && <span className="cal-block-sub">{saved === 'saving' ? t('Сакталууда…') : t('Сакталды')}</span>}</label>
            <textarea id="cal-note" value={text} onChange={e => setText(e.target.value)} rows={Math.min(8, Math.max(2, text.split('\n').length + 1))} maxLength={2000}
                placeholder={t('Бул күн тууралуу ой, дуба, эскертүү…')} className="cal-plan" />
        </div>
    );
};

/* ── The seven days ahead ──────────────────────────────────────────────── */

const Agenda: React.FC<{ store: CalendarStore; today: Date; onOpen: (d: Date) => void }> = ({ store, today, onOpen }) => {
    const days = Array.from({ length: 7 }, (_, i) => shift(today, i));
    return (
        <ul className="cal-agenda mt-6">
            {days.map((d, i) => {
                const hd = hijriOf(d, store.offset);
                const holy = holyDaysOf(hd);
                const fast = fastOn(store, d);
                const sunnah = sunnahFast(d, hd);
                const tasks = tasksOn(store, d);
                const friday = d.getDay() === 5;
                const doneN = tasks.filter(x => isDone(x, d)).length;
                // A day with nothing on it is a quiet one-line row, not "nothing yet" seven times.
                const empty = !holy.length && !fast && !tasks.length && !sunnah && !friday;
                return (
                    <li key={i} data-empty={empty || undefined} data-today={i === 0 || undefined} data-friday={friday || undefined}>
                        <button className="cal-agenda-day row-link" onClick={() => onOpen(d)}>
                            <span className="cal-next-date" aria-hidden="true"><b className="tabular">{d.getDate()}</b><small>{monthShort(d)}</small></span>
                            <span className="flex-1 min-w-0 text-left">
                                <span className="block font-display text-[1.2rem] leading-tight" style={{ color: 'var(--text-primary)' }}>{i === 0 ? t('Бүгүн') : i === 1 ? t('Эртең') : weekdayName(d)}<span className="text-[0.85rem] italic ml-2" style={{ color: 'var(--text-muted)' }}>{hd ? formatHijri(hd) : ''}</span></span>
                                {holy.map(x => <span key={x.key} className="block text-[0.88rem]" style={{ color: 'var(--gold)' }}>{x.name()}</span>)}
                                {fast ? <span className="block text-[0.88rem]" style={{ color: fast.s === 'kept' ? 'var(--success)' : 'var(--gold)' }}>{KIND_FULL[fast.k]()} · {STATE_NAME[fast.s as Exclude<FastState, 'off'>]().toLowerCase()}</span>
                                    : sunnah && <span className="block text-[0.85rem] italic" style={{ color: 'var(--text-muted)' }}>{t('сүннөт орозо күнү')}</span>}
                                {friday && <span className="block text-[0.85rem] italic" style={{ color: 'var(--gold)' }}>{t('Жума намазы · Кахф сүрөсү · көп салават')}</span>}
                                {tasks.slice(0, 3).map(x => <span key={x.id} className="cal-agenda-task" data-done={isDone(x, d) || undefined}>{x.when && <small>{whenName(x.when)}</small>}{x.text}</span>)}
                                {tasks.length > 3 && <span className="cal-agenda-more tabular">{t('дагы {0} иш', tasks.length - 3)}</span>}
                                {tasks.length > 0 && <span className="cal-agenda-bar" aria-label={t('{0} / {1} аткарылды', doneN, tasks.length)}><i style={{ width: `${(doneN / tasks.length) * 100}%` }} /></span>}
                            </span>
                            <ChevronRight className="w-4 h-4 flex-shrink-0 mt-2" style={{ color: 'var(--gold)' }} />
                        </button>
                    </li>
                );
            })}
        </ul>
    );
};

/* ── The fasting record ────────────────────────────────────────────────── */

export const FastRecord: React.FC<{ store: CalendarStore; today: Date }> = ({ store, today }) => {
    const ledger = qazaLedger(store);
    const year = today.getFullYear();
    const kept = Object.entries(store.fasts).filter(([d, f]) => f.s === 'kept' && d.startsWith(String(year)));
    const byKind = (k: FastKind) => kept.filter(([, f]) => f.k === k).length;
    const pct = ledger.owed ? Math.min(100, Math.round((ledger.madeUp / ledger.owed) * 100)) : 0;
    return (
        <div className="mt-12">
            {kept.length > 0 && <>
            <div className="eyebrow text-center mb-3" style={{ color: 'var(--gold)' }}>{t('Орозо эсеби')}</div>
            <dl className="acct-held">
                <div><dt>{t('{0}-жылы', year)}</dt><dd className="tabular">{kept.length}</dd></div>
                <div><dt>{t('Сүннөт')}</dt><dd className="tabular">{byKind('sunnah')}</dd></div>
                <div><dt>{t('Нафил')}</dt><dd className="tabular">{byKind('nafl')}</dd></div>
                <div><dt>{t('Каза')}</dt><dd className="tabular">{byKind('qaza')}</dd></div>
            </dl>
            </>}

            <div className="cal-qaza mt-10">
                <div className="font-display text-[1.6rem]" style={{ color: 'var(--text-primary)' }}>{t('Каза орозолор')}</div>
                {ledger.owed > 0 ? <div className="cal-qaza-sum">
                    <div><b className="font-display tabular">{ledger.left}</b><span>{t('калды')}</span></div>
                    <div><b className="font-display tabular">{ledger.madeUp}</b><span>{t('өтөлдү')}</span></div>
                </div>
                : <p className="text-[0.9rem] italic mt-2" style={{ color: 'var(--text-muted)' }}>{t('Каза карызыңыз жок. Мурунку жылдардан калса, төмөндө жазыңыз.')}</p>}
                {ledger.owed > 0 && <div className="cal-qaza-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${pct}%` }} /></div>}
                <div className="cal-qaza-earlier">
                    <div className="min-w-0 text-left">
                        <div className="text-[0.95rem]" style={{ color: 'var(--text-primary)' }}>{t('Мурунку жылдардан')}</div>
                        <div className="text-[0.82rem]" style={{ color: 'var(--text-muted)' }}>{ledger.missed ? t('Календарга чейинки карыз. Мында белгиленген {0} Рамазан күнү да кошулат.', ledger.missed) : t('Календарга чейинки карыз.')}</div>
                    </div>
                    <div className="cal-step">
                        <button onClick={() => save(s => ({ ...s, qazaOwed: Math.max(0, s.qazaOwed - 1) }))} aria-label={t('Азайтуу')}><Minus className="w-4 h-4" /></button>
                        <input className="font-display tabular" inputMode="numeric" value={ledger.earlier} onChange={e => { const v = Math.max(0, Math.min(9999, Number(e.target.value.replace(/\D/g, '')) || 0)); save(s => ({ ...s, qazaOwed: v })); }} aria-label={t('Мурунку жылдардан калган каза')} />
                        <button onClick={() => save(s => ({ ...s, qazaOwed: Math.min(9999, s.qazaOwed + 1) }))} aria-label={t('Көбөйтүү')}><Plus className="w-4 h-4" /></button>
                    </div>
                </div>
                <p className="text-[0.85rem] italic mt-4" style={{ color: 'var(--text-muted)' }}>{t('Каза кармаган күнүңүздү календардан ачып, «Каза» → «Кармадым» деп белгилейсиз.')}</p>
            </div>
        </div>
    );
};

/* ── Planning fasts ────────────────────────────────────────────────────── */

/** The sunnah fasting days of the next four weeks, each planned with a tap. */
export const FastPlanner: React.FC<{ store: CalendarStore; today: Date; onOpen: (d: Date) => void }> = ({ store, today, onOpen }) => {
    const off = store.offset;
    const days = useMemo(() => Array.from({ length: 28 }, (_, i) => shift(today, i + 1)).map(d => ({ d, h: hijriOf(d, off) })).filter(x => x.h?.month !== 9 && !noFast(x.h) && markedSunnah(x.d, x.h)), [today, off]);
    const planned = days.filter(x => fastOn(store, x.d)).length;
    return (
        <div className="mt-6">
            <div className="cal-plan-head">
                <div>
                    <div className="font-display text-[1.5rem]" style={{ color: 'var(--text-primary)' }}>{t('Орозо пландоо')}</div>
                    <div className="text-[0.85rem]" style={{ color: 'var(--text-muted)' }}>{t('Алдыдагы төрт аптанын сүннөт орозо күндөрү. Белгилеген күнүңүз «Менин күнүмдө» көрүнөт.')}</div>
                </div>
                <span className="font-display tabular text-[1.4rem]" style={{ color: 'var(--gold)' }}>{planned}</span>
            </div>
            <ul className="cal-plan">
                {days.map(({ d, h }) => {
                    const f = fastOn(store, d);
                    const on = !!f;
                    return (
                        <li key={d.toISOString()} data-on={on || undefined}>
                            <button className="cal-plan-tick" aria-pressed={on} aria-label={on ? t('Пландан алып салуу') : t('Пландоо')}
                                onClick={() => save(s => (f ? setFast(s, d, f.k, 'off') : setFast(s, d, 'sunnah', 'plan')))}>
                                <i aria-hidden="true">{on && <Check className="w-3 h-3" strokeWidth={3} />}</i>
                            </button>
                            <button className="cal-plan-day" onClick={() => onOpen(d)}>
                                <span className="font-display">{weekdayName(d)}, {shortDay(d)}</span>
                                <small>{[markedSunnah(d, h) !== weekdayName(d) ? markedSunnah(d, h) : t('сүннөт орозо күнү'), f && f.s !== 'plan' ? STATE_NAME[f.s as Exclude<FastState, 'off'>]().toLowerCase() : ''].filter(Boolean).join(' · ')}</small>
                            </button>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
};

/* ── Ramadan ───────────────────────────────────────────────────────────── */

export const RamadanView: React.FC<{ store: CalendarStore; today: Date; onOpen: (d: Date) => void }> = ({ store, today, onOpen }) => {
    const off = store.offset;
    const ramadan = useMemo(() => ramadanDays(today, off), [today, off]);
    const ledger = qazaLedger(store);
    const count = (st: FastState) => ramadan.filter(d => { const f = fastOn(store, d); return f?.k === 'ramadan' && f.s === st; }).length;
    const ramKept = count('kept');
    if (!ramadan.length) return null;
    return (
        <div className="mt-6">
                <div>
                    <div className="eyebrow text-center" style={{ color: 'var(--gold)' }}>{t('Рамазан {0}', hijriOf(ramadan[0], off)?.year ?? '')} · {shortDay(ramadan[0])} – {shortDay(ramadan[ramadan.length - 1])}</div>
                    <div className="cal-ram mt-4">
                        {ramadan.map((d, i) => {
                            const f = fastOn(store, d);
                            return <button key={i} onClick={() => onOpen(d)} data-state={f?.k === 'ramadan' ? f.s : undefined} data-past={daysBetween(d, today) >= 0 || undefined} aria-label={`${t('{0}-орозо', i + 1)}${f ? ', ' + STATE_NAME[f.s as Exclude<FastState, 'off'>]() : ''}`} className="tabular"><i aria-hidden="true" />{i + 1}</button>;
                        })}
                    </div>
                    <p className="mt-3 text-center italic text-[0.9rem]" style={{ color: 'var(--text-muted)' }}>
                        {daysBetween(today, ramadan[0]) > 0 ? t('Рамазанга {0} күн калды.', daysBetween(today, ramadan[0])) : t('Кармалды: {0} / {1}. Күндү басып белгилеңиз.', ramKept, ramadan.length)}
                    </p>
                </div>
            {(ramKept + count('excused') + count('broken') + ledger.left) > 0 && <dl className="acct-held mt-8">
                <div><dt>{t('Кармалды')}</dt><dd className="tabular">{ramKept}</dd></div>
                <div><dt>{t('Себептүү')}</dt><dd className="tabular">{count('excused')}</dd></div>
                <div><dt>{t('Бузулду')}</dt><dd className="tabular">{count('broken')}</dd></div>
                <div><dt>{t('Калган каза')}</dt><dd className="tabular">{ledger.left}</dd></div>
            </dl>}
            <p className="text-[0.85rem] italic mt-4 text-center" style={{ color: 'var(--text-muted)' }}>{t('Кармалбаган, себептүү же бузулган Рамазан күндөрү каза орозо болуп эсептелет («Орозо» бөлүмүндө).')}</p>
        </div>
    );
};

/* ── The dates of the year ─────────────────────────────────────────────── */

/** What a person can do on each of the dates (kept short and plain). */
const HOLY_DO: Record<string, () => string[]> = {
    newyear: () => [t('Өткөн жылга тообо кылып, жаңы жылга ниет коюу'), t('Мухаррам: Аллахтын ыйык айларынын бири')],
    ashura: () => [t('Орозо: 9 жана 10-күнү, же 10 жана 11-күнү'), t('Үй-бүлөгө кенен кылуу')],
    mawlid: () => [t('Салават айтуу'), t('Пайгамбарыбыздын ﷺ сийратын окуу же угуу')],
    miraj: () => [t('Беш убак намаз ушул окуяда парз болгон'), t('Түнү нафил намаз, Куран, дуба')],
    baraat: () => [t('Түнү тообо жана дуба'), t('Эртеси орозо кармоо (айдын ак күндөрү)')],
    ramadan: () => [t('Мурунку кечте таравих башталат'), t('Сухурга туруу жана орозого ниет кылуу')],
    qadr: () => [t('Миң айдан артык түн'), t('Түнү ибадат: намаз, Куран, дуба, тообо')],
    fitr: () => [t('Айт намазына чейин битир садагасын берүү'), t('Айт намазы, тууган-урукка баруу')],
    arafah: () => [t('Ажыда болбогондор үчүн орозо'), t('Багымдаттан баштап ташрик такбири')],
    adha: () => [t('Айт намазы'), t('Курмандык: зул-хижжанын 10–12-күндөрү')]
};

export const YearAhead: React.FC<{ store: CalendarStore; today: Date; onOpen: (d: Date) => void }> = ({ store, today, onOpen }) => {
    const off = store.offset;
    const next = useMemo(() => upcoming(today, off, 10), [today, off]);
    const h = hijriOf(today, off);
    const [first, ...rest] = next;
    const plan = (d: Date, text: string) => save(s => tasksOn(s, d).some(x => x.text === text) ? s : addTask(s, d, text, '', 'none', { tag: 'ibadah' }));
    const planned = (d: Date, text: string) => tasksOn(store, d).some(x => x.text === text);
    return (
        <div className="mt-4">
            {/* The year as a ribbon of twelve hijri months, the dates on it, and where we are. */}
            {h && (
                <div className="holy-year" aria-hidden="true">
                    {HIJRI_MONTHS.map((m, i) => (
                        <span key={m} className="holy-month" data-now={h.month === i + 1 || undefined} data-ram={i === 8 || undefined}>
                            <span className="holy-month-bar">
                                {h.month === i + 1 && <i className="holy-now" style={{ left: `${(h.day / 30) * 100}%` }} />}
                                {HOLY_DAYS.filter(x => x.month === i + 1).map(x => <b key={x.key} className={`is-${x.kind}`} style={{ left: `${((x.day - 0.5) / 30) * 100}%` }} title={x.name()} />)}
                            </span>
                            <small>{m.slice(0, 3)}</small>
                        </span>
                    ))}
                </div>
            )}

            {first && (
                <article className={`holy-hero is-${first.day.kind}`}>
                    <div className="holy-hero-count">
                        <b className="font-display tabular">{first.inDays}</b>
                        <span>{first.inDays === 0 ? t('бүгүн') : first.inDays === 1 ? t('эртең') : t('күн калды')}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                        <div className="eyebrow" style={{ color: 'var(--gold)' }}>{t('Жакындагы майрам')}</div>
                        <h3 className="font-display">{first.day.name()}</h3>
                        <p className="holy-when">{dayLabel(first.date)}{first.day.kind === 'night' ? ` · ${t('мурунку кечте башталат')}` : ''}</p>
                        {first.day.note && <p className="holy-note">{first.day.note()}</p>}
                        <HolyDo date={first.date} k={first.day.key} plan={plan} planned={planned} />
                        <button type="button" className="holy-open" onClick={() => onOpen(first.date)}>{t('Күндү ачуу')}<ChevronRight className="w-4 h-4" /></button>
                    </div>
                </article>
            )}

            <ul className="holy-list">
                {rest.map(x => (
                    <li key={`${x.day.key}-${x.inDays}`} className={`holy-card is-${x.day.kind}`}>
                        <button onClick={() => onOpen(x.date)} className="holy-card-top">
                            <span className="cal-next-date" aria-hidden="true"><b className="tabular">{x.date.getDate()}</b><small>{monthShort(x.date)}</small></span>
                            <span className="flex-1 min-w-0">
                                <span className="block font-display text-[1.2rem] leading-tight" style={{ color: 'var(--text-primary)' }}>{x.day.name()}</span>
                                <span className="block text-[0.8rem]" style={{ color: 'var(--text-muted)' }}>{weekdayName(x.date)}{x.day.kind === 'night' ? ` · ${t('мурунку кечте башталат')}` : ''}</span>
                            </span>
                            <span className="holy-in tabular">{x.inDays === 1 ? t('эртең') : t('{0} күн', x.inDays)}</span>
                        </button>
                        <HolyDo date={x.date} k={x.day.key} plan={plan} planned={planned} compact />
                    </li>
                ))}
            </ul>
            <section className="mt-10 cal-offset">
                <div className="min-w-0">
                    <div className="eyebrow">{t('Хижрий күн')}</div>
                    <p className="text-[0.88rem] mt-1" style={{ color: 'var(--text-muted)' }}>{t('Эсептелген календарь (Умм аль-Кура). Муфтият жарыялаган күн бир күнгө айырмаланса, ушул жерден оңдоңуз.')}</p>
                </div>
                <div className="cal-kinds">
                    {[-1, 0, 1].map(v => <button key={v} data-on={off === v || undefined} onClick={() => save(s => ({ ...s, offset: v }))} className="tabular">{v === 0 ? '0' : v > 0 ? `+${v}` : v}</button>)}
                </div>
            </section>
        </div>
    );
};

/** The things to do on a date, each one a tap away from the day's plan. */
const HolyDo: React.FC<{ date: Date; k: string; plan: (d: Date, text: string) => void; planned: (d: Date, text: string) => boolean; compact?: boolean }> = ({ date, k, plan, planned, compact }) => {
    const items = HOLY_DO[k]?.() ?? [];
    if (!items.length) return null;
    return (
        <ul className={`holy-do ${compact ? 'is-compact' : ''}`}>
            {items.map(x => {
                const on = planned(date, x);
                return (
                    <li key={x}>
                        <span>{x}</span>
                        <button type="button" onClick={() => plan(date, x)} disabled={on} aria-label={on ? t('Планда бар') : t('Планга кошуу')} title={on ? t('Планда бар') : t('Планга кошуу')}>
                            {on ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                        </button>
                    </li>
                );
            })}
        </ul>
    );
};
