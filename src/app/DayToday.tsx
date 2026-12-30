import React, { useEffect, useMemo, useState } from 'react';
import { Check, Pencil, Plus } from 'lucide-react';
import { loadLastRead, loadMarkedAt, loadMode } from './quranStore';
import { resumeOf } from '../utils/quranResume';
import { khatmOf } from '../utils/quranKhatm';
import { figure, t } from '../i18n';
import { go } from './route';
import type { City } from '../utils/prayer';
import { PRAYER_NAMES, clock, prayerTimes } from '../utils/prayer';
import type { Mark, SalahPrayer } from '../utils/salah';
import { FIVE, SALAH, begun, currentSalah, gaps, markOn, salahDay, setMark } from '../utils/salah';
import type { CalendarStore, Task } from './fasting';
import { addTask, fastOn, isDone, leftOver, loadCalendar, moveTask, parseQuickTask, saveCalendar, setFast, tasksOn, toggleTask } from './fasting';
import { hijriOf, sunnahFast } from '../utils/islamicCalendar';
import { dayKey, loadZikr, todayTotal } from '../utils/zikr';
import { closedNow, prayed, qadaView, withWitr } from '../utils/qada';
import { loadQada, useQada } from './qadaStore';
import { currentRound, toggleNight } from '../utils/tahajjud';
import { tonightKey, useTahajjud } from './tahajjudStore';
import { tasbihatDay } from './tasbihat';
import { loadPractice, tasbihatDone } from './practice';
import { useSalah } from './salahStore';

type Five = Exclude<SalahPrayer, 'witr'>;
const SAID: Record<Exclude<Mark, ''>, () => string> = { j: () => t('жамаат менен'), a: () => t('өзүм окудум'), q: () => t('каза болду'), x: () => t('намаз окулбаган күн') };
const KIND: Record<string, () => string> = { ramadan: () => t('Рамазан орозосу'), sunnah: () => t('Сүннөт орозо'), nafl: () => t('Нафил орозо'), qaza: () => t('Каза орозо') };
const AFTER: Record<string, () => string> = { fajr: () => t('Багымдаттан кийин'), dhuhr: () => t('Бешимден кийин'), asr: () => t('Асрдан кийин'), maghrib: () => t('Шамдан кийин'), isha: () => t('Куптандан кийин') };
const SKIP = 'tdjamaat-sunnah-skip';
const skipped = (k: string) => { try { return localStorage.getItem(SKIP) === k; } catch { return false; } };

/** How one prayer was read. The answer sits in one frame, the rarer ones under it. */
const Ask: React.FC<{ p: SalahPrayer; m: Mark; over: boolean; put: (x: Mark) => void }> = ({ p, m, over, put }) => (
    <>
        <div className="pq-b" data-one={p === 'witr' || undefined}>
            {p !== 'witr' && <button type="button" aria-pressed={m === 'j'} onClick={() => put('j')}>{t('Жамаат менен')}</button>}
            <button type="button" aria-pressed={m === 'a'} onClick={() => put('a')}>{p === 'witr' ? t('Окудум') : t('Өзүм')}</button>
        </div>
        {(over || m) && <div className="pq-s">{over && <button type="button" aria-pressed={m === 'q'} onClick={() => put('q')}>{t('Каза болду')}</button>}{m && <button type="button" onClick={() => put('')}>{t('Белгини алуу')}</button>}</div>}
    </>
);
// a prayer can be missed only when its own time is over
const isOver = (p: SalahPrayer, cur: SalahPrayer | null, now: Date, sunrise: Date) => (p !== cur && !(p === 'witr' && cur === 'isha')) || (p === 'fajr' && now >= sunrise);

/** The prayers of one day in the journal, witr as well. */
export const Prayers: React.FC<{ now: Date; city: City; on: Date }> = ({ now, city, on: day }) => {
    const [store, update] = useSalah();
    const [picked, setPicked] = useState<SalahPrayer | null>(null);
    const [edit, setEdit] = useState(false);
    const today = salahDay(city, now), isToday = dayKey(day) === dayKey(today), times = prayerTimes(city, day);
    const cur = isToday ? currentSalah(city, now) : null, list = withWitr(loadQada()) ? SALAH : FIVE;
    const of = (x: SalahPrayer) => markOn(store, day, x), can = (x: SalahPrayer) => begun(city, day, x, now), name = (x: SalahPrayer) => (x === 'witr' ? t('Витир') : PRAYER_NAMES[x]);
    const p = picked ?? (cur && !of(cur) ? cur : list.find(x => can(x) && !of(x))) ?? cur ?? 'isha', m = of(p), ask = !m || edit;
    const put = (x: Mark) => { update(s => setMark(s, day, p, x)); setEdit(false); if (x) setPicked(null); };
    const whole = !picked && !ask && FIVE.every(x => ['j', 'a'].includes(of(x))), left = FIVE.filter(x => can(x) && !of(x));
    const fill = (x: Mark) => { update(s => left.reduce((a, k) => setMark(a, day, k, x), s)); setPicked(null); };
    return (
        <div className="ps" data-whole={whole || undefined}>
            <div className="fv" data-six={list.length > 5 || undefined} role="radiogroup" aria-label={t('Намаздар')}>
                {list.map(k => {
                    const v = of(k);
                    return (
                        <button key={k} type="button" role="radio" aria-checked={k === p} disabled={!can(k)} data-on={k === p || undefined} data-m={v || undefined}
                            aria-label={[name(k), k !== 'witr' && clock(times[k], city.tz), v && SAID[v]()].filter(Boolean).join(', ')} onClick={() => { setEdit(k === p && !!v && !edit); setPicked(k); }}>
                            <b className="font-display tabular">{k === 'witr' ? '·' : clock(times[k], city.tz)}</b><span>{name(k)}</span><i>{(v === 'j' || v === 'a') && <Check strokeWidth={2.4} />}</i>
                        </button>
                    );
                })}
            </div>
            {ask ? (
                <div className="pq" key={`${p}ask`}>
                    <p className="font-display">{t('{0} окудуңузбу?', name(p))}</p>
                    <Ask p={p} m={m} over={isOver(p, cur, now, times.sunrise)} put={put} />
                </div>
            ) : (
                <button type="button" className="pq-d" key={`${p}${m}`} onClick={() => setEdit(true)}><span className="font-display">{whole ? t('Беш намаз тең окулду') : `${name(p)}, ${p === 'witr' && m === 'a' ? t('окулду') : SAID[m]()}`}</span><Pencil aria-label={t('Оңдоо')} /></button>
            )}
            {!isToday && left.length > 1 && <div className="pq-s"><button type="button" onClick={() => fill('a')}>{t('Калганын да окугам')}</button><button type="button" onClick={() => fill('x')}>{t('Намаз окулбаган күн')}</button></div>}
        </div>
    );
};

const minutes = (d: Date) => d.getHours() * 60 + d.getMinutes();

/** One place on the line of the day: its time, its mark on the line, and what it is. */
const Stop: React.FC<{ time?: string; mark: React.ReactNode; state?: 'past' | 'now' | 'next'; children: React.ReactNode }> = ({ time, mark, state, children }) => (
    <li className="dln" data-state={state}><span className="dln-at font-display tabular">{time}</span><span className="dln-on">{mark}</span><div className="dln-in">{children}</div></li>
);
const Tick: React.FC<{ on: boolean; name: string; set: () => void }> = ({ on, name, set }) => (
    <button type="button" className="dln-tick" aria-pressed={on} aria-label={`${name}, ${on ? t('Аткарылды. Белгини алуу') : t('Аткарылды деп белгилөө')}`} onClick={set}><i>{on && <Check strokeWidth={2.6} />}</i></button>
);
/** The words of a stop: a name and a quiet line, a way in when there is one. */
const Words: React.FC<{ name: string; line?: React.ReactNode; done?: boolean; onClick?: () => void }> = ({ name, line, done, onClick }) => {
    const inner = <><b data-done={done || undefined}>{name}</b>{line && <small className="tabular">{line}</small>}</>;
    return onClick ? <button type="button" className="dln-w" onClick={onClick}>{inner}</button> : <span className="dln-w">{inner}</span>;
};

/** The day under the clock. It runs down from the skyline as one line, and everything stands on it at its own hour:
    the five prayers, what follows the prayer of this hour, the fast, the plans and the night. */
export const DayToday: React.FC<{ now: Date; city: City; tahajjudFrom: Date; fresh: boolean }> = ({ now, city, tahajjudFrom, fresh }) => {
    const [cal, setCal] = useState<CalendarStore>(loadCalendar);
    const [salah, updateSalah] = useSalah();
    const [qada, updateQada] = useQada();
    const [th, updateTh] = useTahajjud();
    const [, bump] = useState(0);
    const [text, setText] = useState('');
    useEffect(() => {
        const on = () => setCal(loadCalendar());
        window.addEventListener('tdjamaat-calendar', on); window.addEventListener('tdjamaat-cloud', on);
        return () => { window.removeEventListener('tdjamaat-calendar', on); window.removeEventListener('tdjamaat-cloud', on); };
    }, []);
    const save = (f: (s: CalendarStore) => CalendarStore) => { const s = f(loadCalendar()); saveCalendar(s); setCal(s); };
    const day = useMemo(() => { const d = new Date(now); d.setHours(12, 0, 0, 0); return d; }, [now]);
    const tomorrow = new Date(day); tomorrow.setDate(tomorrow.getDate() + 1);
    const times = prayerTimes(city, now), at = (d: Date) => clock(d, city.tz);

    const cur = currentSalah(city, now) as Five, sDay = salahDay(city, now);
    const v = qadaView(qada, now), owed = v.rows.find(r => r.p === cur && r.left > 0) ?? v.rows.find(r => r.left > 0);
    const witr = markOn(salah, sDay, 'witr') === 'a';
    const tonight = tonightKey(now), round = currentRound(th, tonight, cal.offset), joined = round?.status === 'on' ? round : null;
    const night = !!joined && (th.nights.includes(tonight) || joined.grid.some(g => g.key === tonight && g.done));

    const nightOver = dayKey(sDay) !== dayKey(day);
    const evening = now >= times.maghrib, fast = fastOn(cal, day), nextFast = evening ? fastOn(cal, tomorrow) : null;
    const askDay = evening ? tomorrow : day, sunnah = sunnahFast(askDay, hijriOf(askDay, cal.offset));
    const invite = !!sunnah && !fastOn(cal, askDay) && !skipped(dayKey(askDay));

    const order = (x: Task) => { if (!x.when) return 9999; if (x.when.includes(':')) { const [h, m] = x.when.split(':').map(Number); return h * 60 + m; } const d = times[x.when as Five]; return d ? d.getHours() * 60 + d.getMinutes() : 9998; };
    const tasks = tasksOn(cal, day).sort((a, b) => order(a) - order(b) || (b.prio ?? 0) - (a.prio ?? 0)), late = leftOver(cal, day);
    const parsed = parseQuickTask(text);
    const add = () => { if (!parsed.text) return; save(s => addTask(s, day, parsed.text, parsed.when, parsed.repeat, { ...(parsed.prio ? { prio: 1 } : {}), ...(parsed.tag ? { tag: parsed.tag } : {}) })); setText(''); };
    const fasting = fast?.s === 'plan' || fast?.s === 'kept';
    const goal = Math.min(v.today + v.left, (qada.plan?.days ?? 1) * v.rows.length), showWitr = cur === 'isha' && withWitr(qada);
    const owedName = owed ? (owed.p === 'witr' ? t('Витир') : PRAYER_NAMES[owed.p]) : '';
    const [picked, setPicked] = useState<Five | null>(null);
    const pTimes = prayerTimes(city, sDay), open = gaps(salah, sDay), dot = <i className="dln-dot" aria-hidden="true" />;
    const practice = loadPractice(), said = tasbihatDone(practice, cur, tasbihatDay(city, now)), dhikr = todayTotal(loadZikr());
    const last = loadLastRead(), resume = resumeOf({ opened: last, marked: loadMarkedAt(), read: khatmOf(practice.pages).round }), marked = resume.from === 'marked', page = marked ? resume.page : last?.page;
    const toQuran = () => go(marked ? `#/quran/p/${resume.page}` : last ? (last.page && loadMode() !== 'surah' ? `#/quran/p/${last.page}` : `#/quran/${last.surah}:${last.ayah}`) : '#/quran');

    const prayer = (p: Five) => {
        const m = markOn(salah, sDay, p), can = begun(city, sDay, p, now), here = p === cur, ask = can && (picked && begun(city, sDay, picked, now) ? picked === p : here && !m);
        const put = (x: Mark) => { updateSalah(s => setMark(s, sDay, p, x)); setPicked(null); };
        return (
            <Stop key={p} time={clock(pTimes[p], city.tz)} state={here ? 'now' : can ? 'past' : 'next'} mark={<i className="dln-seal" data-m={m || undefined}>{(m === 'j' || m === 'a') && <Check strokeWidth={2.4} />}</i>}>
                <button type="button" className="dln-p" disabled={!can} aria-expanded={can ? ask : undefined} onClick={() => setPicked(ask ? null : p)}>
                    <b className="font-display">{PRAYER_NAMES[p]}</b>{can && !ask && <small>{m ? SAID[m]() : t('белгиленген жок')}</small>}
                </button>
                {ask && <div className="dln-ask"><p>{t('{0} окудуңузбу?', PRAYER_NAMES[p])}</p><Ask p={p} m={m} over={isOver(p, cur, now, pTimes.sunrise)} put={put} /></div>}
            </Stop>
        );
    };
    // after midnight the night still belongs to the day before, so the new day's plans stand below it
    const shift = nightOver ? 1440 : 0;
    const stops: Array<[number, React.ReactNode]> = FIVE.map(p => [minutes(pTimes[p as Five]), prayer(p as Five)]);
    if (!fresh) {
        const c = minutes(pTimes[cur]);
        stops.push([c + .1, <Stop key="tasbihat" mark={dot} state="now"><Words name={t('Тасбихат')} done={said} line={said ? t('окулду') : t('намаздан кийинки окуу')} onClick={() => go(`#/tasbihat/${cur}`)} /></Stop>]);
        stops.push([c + .2, <Stop key="zikr" mark={dot} state="now"><Words name={t('Зикир')} line={dhikr ? t('бүгүн {0}', figure(dhikr)) : t('санагыч')} onClick={() => go('#/zikr/namaz')} /></Stop>]);
        stops.push([c + .3, <Stop key="quran" mark={dot} state="now"><Words name={t('Куран')} line={page ? t('{0}-беттен улантуу', page) : last ? last.name : t('окуп баштоо')} onClick={toQuran} /></Stop>]);
        if (showWitr) stops.push([minutes(pTimes.isha) + .5, <Stop key="witr" mark={<Tick on={witr} name={t('Витир намазы')} set={() => updateSalah(s => setMark(s, sDay, 'witr', witr ? '' : 'a'))} />} state="now"><Words name={t('Витир намазы')} done={witr} /></Stop>]);
        if (fast && fast.s !== 'off') stops.push([minutes(times.maghrib) - .5 + shift, <Stop key="fast" mark={fasting ? <Tick on={fast.s === 'kept'} name={KIND[fast.k]()} set={() => save(s => setFast(s, day, fast.k, fast.s === 'kept' ? 'plan' : 'kept'))} /> : dot}>
            <Words name={KIND[fast.k]()} done={fast.s === 'kept'} onClick={() => go('#/orozo')} line={fasting ? t('ифтар {0}', at(times.maghrib)) : fast.s === 'missed' ? t('кармаган жок') : fast.s === 'broken' ? t('бузулду') : t('себептүү')} /></Stop>]);
        if (invite) stops.push([evening ? 1439.6 : minutes(times.maghrib) - .5 + shift, <Stop key="invite" mark={dot}>
            <div className="dl-ask"><span>{evening ? t('Эртең сүннөт орозо күнү') : t('Бүгүн сүннөт орозо күнү')}</span>
                <button type="button" onClick={() => save(s => setFast(s, askDay, 'sunnah', 'plan'))}>{evening ? t('Ниет кылам') : t('Кармап жатам')}</button>
                <button type="button" className="is-no" onClick={() => { try { localStorage.setItem(SKIP, dayKey(askDay)); } catch {} bump(n => n + 1); }}>{t('Жок')}</button></div></Stop>]);
        for (const x of tasks) {
            const own = x.when.includes(':'), o = order(x);
            stops.push([(o < 9998 ? o + (own ? 0 : .4) : 1439) + shift, <Stop key={x.id} time={own ? x.when : undefined} mark={<Tick on={isDone(x, day)} name={x.text} set={() => save(s => toggleTask(s, x.id, day))} />}><Words name={x.text} done={isDone(x, day)} line={own || !x.when ? undefined : AFTER[x.when]?.().toLowerCase()} /></Stop>]);
        }
        if (nextFast?.s === 'plan') stops.push([1439.5, <Stop key="next" mark={dot}><Words name={t('Эртең орозо')} line={t('сухур {0}', at(prayerTimes(city, tomorrow).fajr))} onClick={() => go('#/orozo')} /></Stop>]);
        // by day the mark is still about the night that has passed, so it stands before Fajr
        const eve = new Date(sDay); eve.setHours(23, 0, 0, 0);
        const ahead = tonight === tonightKey(eve), from = minutes(tahajjudFrom);
        if (joined) stops.push([ahead ? from + (from < 720 ? 1440 : 0) : -1, <Stop key="tahajjud" time={at(tahajjudFrom)} mark={<Tick on={night} name={t('Тахажжуд')} set={() => updateTh(s => toggleNight(s, tonight))} />}><Words name={t('Тахажжуд')} done={night} line={t('{0} / {1} түн', joined.count, joined.goal)} onClick={() => go('#/challenges/tahajjud')} /></Stop>]);
    }
    stops.sort((a, b) => a[0] - b[0]);
    return (
        <section className="day-line" aria-label={t('Бүгүн')}>
            {fresh && <p className="sec-hint">{t('Намаз окуган сайын белгилеп туруңуз. Калганын колдонмо эсинде сактайт.')}</p>}
            <ol className="dlns">
                {stops.map(x => x[1])}
                {!fresh && v.left > 0 && <Stop mark={dot}><Words name={t('Каза намаздар')} line={t('бүгүн {0} / {1}, баары {2}', v.today, goal, figure(v.left))} onClick={() => go('#/kaza')} />
                    {owed && !closedNow(city, now) && <button type="button" className="dln-add" aria-label={t('{0} казасын окудум', owedName)} onClick={() => updateQada(q => prayed(q, owed.p))}><Plus />{owedName}</button>}</Stop>}
                {!fresh && <li className="dln is-new"><span className="dln-at" /><span className="dln-on"><Plus aria-hidden="true" /></span>
                    <form className="dln-in" onSubmit={e => { e.preventDefault(); add(); }}>
                        <input value={text} onChange={e => setText(e.target.value)} maxLength={300} enterKeyHint="done" placeholder={t('Жаңы план, мисалы Куран 20 бет')} aria-label={t('Жаңы иш')} />
                        {parsed.text && <button type="submit">{t('Кошуу')}</button>}
                        {parsed.text && (parsed.when || parsed.repeat !== 'none') && <p>{[!parsed.when ? '' : parsed.when.includes(':') ? parsed.when : AFTER[parsed.when]?.().toLowerCase(), parsed.repeat === 'daily' ? t('күн сайын') : parsed.repeat === 'weekly' ? t('апта сайын') : ''].filter(Boolean).join(', ')}</p>}
                    </form></li>}
            </ol>
            {!fresh && late.length > 0 && <p className="dl-ask"><span>{t('{0|аткарылбаган иш|аткарылбаган иш}', late.length)}</span><button type="button" onClick={() => save(s => late.reduce((a, x) => moveTask(a, x.id, day), s))}>{t('Бүгүнгө көчүрүү')}</button></p>}
            {!fresh && <p className="day-ways"><button type="button" onClick={() => go(open.length ? `#/salah/${dayKey(open[0].d)}` : '#/salah')}>{open.length ? t('Мурунку күндөрдөн {0} намаз белгиленген жок', open.length) : t('Намаз күндөлүгү')}</button><button type="button" onClick={() => go('#/calendar')}>{t('Күндүн планы')}</button></p>}
        </section>
    );
};
