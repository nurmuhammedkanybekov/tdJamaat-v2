import React, { useEffect, useMemo, useState } from 'react';
import { CornerDownLeft, Pencil, Plus } from 'lucide-react';
import { figure, t } from '../i18n';
import { go } from './route';
import type { City } from '../utils/prayer';
import { PRAYER_NAMES, clock, prayerTimes } from '../utils/prayer';
import type { Mark, SalahPrayer } from '../utils/salah';
import { FIVE, begun, currentSalah, gaps, markOn, salahDay, setMark } from '../utils/salah';
import type { CalendarStore, Task } from './fasting';
import { addTask, fastOn, isDone, leftOver, loadCalendar, moveTask, parseQuickTask, saveCalendar, setFast, tasksOn, toggleTask } from './fasting';
import { hijriOf, sunnahFast } from '../utils/islamicCalendar';
import { dayKey } from '../utils/zikr';
import { closedNow, prayed, qadaView, withWitr } from '../utils/qada';
import { useQada } from './qadaStore';
import { currentRound, toggleNight } from '../utils/tahajjud';
import { tonightKey, useTahajjud } from './tahajjudStore';
import { TASBIHAT_ORDER, tasbihatDay } from './tasbihat';
import { loadPractice, tasbihatDone } from './practice';
import { useSalah } from './salahStore';

type Five = Exclude<SalahPrayer, 'witr'>;
const SAID: Record<Exclude<Mark, ''>, () => string> = { j: () => t('жамаат менен'), a: () => t('өзүм окудум'), q: () => t('каза болду'), x: () => t('намаз окулбаган күн') };
const KIND: Record<string, () => string> = { ramadan: () => t('Рамазан орозосу'), sunnah: () => t('Сүннөт орозо'), nafl: () => t('Нафил орозо'), qaza: () => t('Каза орозо') };
const AFTER: Record<string, () => string> = { fajr: () => t('Багымдаттан кийин'), dhuhr: () => t('Бешимден кийин'), asr: () => t('Асрдан кийин'), maghrib: () => t('Шамдан кийин'), isha: () => t('Куптандан кийин') };
const SKIP = 'tdjamaat-sunnah-skip';
const skipped = (k: string) => { try { return localStorage.getItem(SKIP) === k; } catch { return false; } };

/** A prayer as a small seal. Alone fills its heart. With the jamaat a ring of beads stands around it. */
const PrayerSeal: React.FC<{ m: Mark }> = ({ m }) => {
    const lit = m === 'j' || m === 'a';
    return (
        <svg viewBox="0 0 60 60" aria-hidden="true">
            <circle cx="30" cy="30" r="28.5" className="ps-rim" />
            <circle cx="30" cy="30" r="18.5" className="ps-heart" />
            {m === 'j' && Array.from({ length: 18 }, (_, i) => { const a = (i * Math.PI) / 9; return <circle key={i} cx={(30 + 23.5 * Math.sin(a)).toFixed(2)} cy={(30 - 23.5 * Math.cos(a)).toFixed(2)} r="1.75" className="ps-bead" style={{ animationDelay: `${i * 32}ms` }} />; })}
            {lit && <path d="M23.5 30.5L28.2 35L36.8 25.4" className="ps-tick" pathLength={1} />}
            {m === 'q' && <path d="M24 36L36 24" className="ps-miss" />}
        </svg>
    );
};

const Prayers: React.FC<{ now: Date; city: City }> = ({ now, city }) => {
    const [store, update] = useSalah();
    const [picked, setPicked] = useState<Five | null>(null);
    const [edit, setEdit] = useState(false);
    const day = salahDay(city, now), times = prayerTimes(city, day), cur = currentSalah(city, now) as Five;
    const p = picked ?? cur, m = markOn(store, day, p), ask = !m || edit;
    // a prayer can be missed only when its own time is over
    const over = p !== cur || (p === 'fajr' && now >= times.sunrise);
    const put = (x: Mark) => { update(s => setMark(s, day, p, x)); setEdit(false); if (x) setPicked(null); };
    const whole = !picked && !ask && FIVE.every(x => ['j', 'a'].includes(markOn(store, day, x)));
    const choices: Array<[Mark, string]> = [['j', t('Жамаат менен')], ['a', t('Өзүм')], ...(over ? [['q', t('Каза болду')] as [Mark, string]] : [])];
    return (
        <div className="ps" data-whole={whole || undefined}>
            <div className="ps-row" role="radiogroup" aria-label={t('Намаздар')}>
                {FIVE.map(x => {
                    const k = x as Five, v = markOn(store, day, k), can = begun(city, day, k, now);
                    return (
                        <button key={k} type="button" role="radio" aria-checked={k === p} disabled={!can} data-now={k === cur || undefined} data-on={k === p || undefined} data-m={v || undefined}
                            aria-label={[PRAYER_NAMES[k], clock(times[k], city.tz), v && SAID[v]()].filter(Boolean).join(', ')} onClick={() => { setEdit(k === p && !!v && !edit); setPicked(k); }}>
                            <PrayerSeal m={v} /><span className="font-display">{PRAYER_NAMES[k]}</span>
                        </button>
                    );
                })}
            </div>
            <div className="ps-say" key={`${p}${m}${ask}`}>
                {ask ? <>
                    {choices.map(([x, label]) => <button key={x} type="button" className="font-display" aria-pressed={m === x} data-m={x} onClick={() => put(x)}>{label}</button>)}
                    {m && <button type="button" className="ps-off" onClick={() => put('')}>{t('Белгини алуу')}</button>}
                </> : whole ? <p className="ps-whole font-display">{t('Беш намаз тең окулду')}</p> : <button type="button" className="ps-said" onClick={() => setEdit(true)}><b className="font-display">{PRAYER_NAMES[p]}</b> {SAID[m]()}<Pencil aria-label={t('Оңдоо')} /></button>}
            </div>
        </div>
    );
};

/** The seal at the end of a line. Its rim is how far the thing has come, its heart is whether it is done. */
const RowSeal: React.FC<{ on?: boolean; f?: number; n?: number; of?: number; label: string; onClick: () => void; press?: boolean; children?: React.ReactNode }> = ({ on, f, n = 0, of = 0, label, onClick, press, children }) => {
    const at = (x: number) => { const a = (x - 0.25) * 2 * Math.PI; return `${(20 + 18 * Math.cos(a)).toFixed(2)} ${(20 + 18 * Math.sin(a)).toFixed(2)}`; };
    const arc = (x: number, y: number) => `M${at(x)}A18 18 0 ${y - x > 0.5 ? 1 : 0} 1 ${at(y)}`;
    const parts = of > 1 && of <= 12 ? of : 0, share = parts ? 0 : Math.min(0.9995, f ?? (of ? n / of : 0));
    return (
        <button type="button" className="rs" data-on={on || undefined} aria-pressed={press ? !!on : undefined} aria-label={press ? `${label}, ${on ? t('Аткарылды. Белгини алуу') : t('Аткарылды деп белгилөө')}` : label} onClick={onClick}>
            <svg viewBox="0 0 40 40" aria-hidden="true">
                {parts ? Array.from({ length: parts }, (_, i) => <path key={i} d={arc((i + 0.12) / parts, (i + 0.88) / parts)} className="rs-rim" data-full={i < n || undefined} />)
                    : <><circle cx="20" cy="20" r="18" className="rs-rim" />{share > 0.01 && <path d={arc(0, share)} className="rs-rim" data-full="" pathLength={1} />}</>}
                <circle cx="20" cy="20" r="11.5" className="rs-heart" />
                {on && <path d="M15.4 20.4L18.7 23.4L24.8 16.8" className="ps-tick" pathLength={1} />}
            </svg>
            {!on && children && <span className="font-display tabular">{children}</span>}
        </button>
    );
};
export const Entry: React.FC<{ label: string; value?: React.ReactNode; done?: boolean; onClick?: () => void; end?: React.ReactNode }> = ({ label, value, done, onClick, end }) => {
    const body = <><span className="dl-l">{label}</span><i className="dl-dots" aria-hidden="true" />{value && <span className="dl-v tabular">{value}</span>}</>;
    return <li className="dl-e" data-done={done || undefined}>{onClick ? <button type="button" className="dl-main" onClick={onClick}>{body}</button> : <span className="dl-main">{body}</span>}<span className="dl-end">{end}</span></li>;
};

/** Everything else of the day, set like the contents page of a book. */
const Programme: React.FC<{ now: Date; city: City; tahajjudFrom: Date }> = ({ now, city, tahajjudFrom }) => {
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

    const cur = currentSalah(city, now) as Five, sDay = salahDay(city, now), tDay = tasbihatDay(city, now), practice = loadPractice();
    const read = TASBIHAT_ORDER.filter(p => tasbihatDone(practice, p, tDay)).length;
    const v = qadaView(qada, now), owed = v.rows.find(r => r.p === cur && r.left > 0) ?? v.rows.find(r => r.left > 0);
    const witr = markOn(salah, sDay, 'witr') === 'a';
    const tonight = tonightKey(now), round = currentRound(th, tonight, cal.offset), joined = round?.status === 'on' ? round : null;
    const night = !!joined && (th.nights.includes(tonight) || joined.grid.some(g => g.key === tonight && g.done));

    const evening = now >= times.maghrib, fast = fastOn(cal, day), nextFast = evening ? fastOn(cal, tomorrow) : null;
    const askDay = evening ? tomorrow : day, sunnah = sunnahFast(askDay, hijriOf(askDay, cal.offset));
    const invite = !!sunnah && !fastOn(cal, askDay) && !skipped(dayKey(askDay));

    const order = (x: Task) => { if (!x.when) return 9999; if (x.when.includes(':')) { const [h, m] = x.when.split(':').map(Number); return h * 60 + m; } const d = times[x.when as Five]; return d ? d.getHours() * 60 + d.getMinutes() : 9998; };
    const tasks = tasksOn(cal, day).sort((a, b) => order(a) - order(b) || (b.prio ?? 0) - (a.prio ?? 0)), late = leftOver(cal, day);
    const parsed = parseQuickTask(text);
    const add = () => { if (!parsed.text) return; save(s => addTask(s, day, parsed.text, parsed.when, parsed.repeat, { ...(parsed.prio ? { prio: 1 } : {}), ...(parsed.tag ? { tag: parsed.tag } : {}) })); setText(''); };
    const fasting = fast?.s === 'plan' || fast?.s === 'kept', a0 = times.fajr.getTime(), a1 = times.maghrib.getTime();
    const goal = Math.min(v.today + v.left, (qada.plan?.days ?? 1) * v.rows.length), said = tasbihatDone(practice, cur, tDay), showWitr = cur === 'isha' && withWitr(qada);
    // what the day holds, and how much of it is behind
    const all = [read === 5, ...(showWitr ? [witr] : []), ...(v.left > 0 ? [v.today >= goal] : []), ...(fasting ? [fast!.s === 'kept'] : []), ...(joined ? [night] : []), ...tasks.map(x => isDone(x, day))];
    const done = all.filter(Boolean).length;
    return (
        <section className="dt pt-8">
            <header className="dt-h" style={{ ['--p' as string]: `${(done / all.length) * 100}%` }}><h2 className="font-display">{t('Бүгүн')}</h2><span className="font-display tabular" data-none={!done || undefined} aria-label={t('{0} / {1} аткарылды', done, all.length)}>{done}<i>/{all.length}</i></span></header>
            <ul className="dl is-day">
                <Entry label={t('Тасбихат')} value={said ? undefined : PRAYER_NAMES[cur]} done={read === 5} onClick={() => go(`#/tasbihat/${cur}`)} end={<RowSeal label={t('Тасбихат')} n={read} of={5} on={read === 5} onClick={() => go(`#/tasbihat/${cur}`)}>{read}</RowSeal>} />
                {showWitr && <Entry label={t('Витир')} done={witr} end={<RowSeal press label={t('Витир')} on={witr} onClick={() => updateSalah(s => setMark(s, sDay, 'witr', witr ? '' : 'a'))} />} />}
                {v.left > 0 && <Entry label={t('Каза намаздар')} value={t('{0} калды', figure(v.left))} done={v.today >= goal} onClick={() => go('#/kaza')} end={owed && !closedNow(city, now) ? <RowSeal label={t('{0} казасын окудум', owed.p === 'witr' ? t('Витир') : PRAYER_NAMES[owed.p])} n={v.today} of={goal} onClick={() => updateQada(q => prayed(q, owed.p))}><Plus /></RowSeal> : <RowSeal label={t('Каза намаздар')} n={v.today} of={goal} onClick={() => go('#/kaza')}>{v.today}</RowSeal>} />}
                {fast && fast.s !== 'off' && <Entry label={KIND[fast.k]()} done={fast.s === 'kept'} onClick={() => go('#/orozo')}
                    value={fasting ? t('ифтар {0}', at(times.maghrib)) : fast.s === 'missed' ? t('кармаган жок') : fast.s === 'broken' ? t('бузулду') : t('себептүү')}
                    end={fasting && <RowSeal press label={KIND[fast.k]()} on={fast.s === 'kept'} f={(now.getTime() - a0) / (a1 - a0)} onClick={() => save(s => setFast(s, day, fast.k, fast.s === 'kept' ? 'plan' : 'kept'))} />} />}
                {nextFast?.s === 'plan' && <Entry label={t('Эртең орозо')} value={t('сухур {0}', at(prayerTimes(city, tomorrow).fajr))} onClick={() => go('#/orozo')} />}
                {joined && <Entry label={t('Тахажжуд')} value={at(tahajjudFrom)} done={night} onClick={() => go('#/challenges/tahajjud')} end={<RowSeal press label={t('Тахажжуд')} on={night} n={joined.count} of={joined.goal} onClick={() => updateTh(s => toggleNight(s, tonight))} />} />}
            </ul>
            {tasks.length > 0 && <ul className="dl is-day is-own">
                {tasks.map(x => <Entry key={x.id} label={x.text} value={!x.when ? undefined : x.when.includes(':') ? x.when : AFTER[x.when]?.().toLowerCase()} done={isDone(x, day)} end={<RowSeal press label={x.text} on={isDone(x, day)} onClick={() => save(s => toggleTask(s, x.id, day))} />} />)}
            </ul>}
            {invite && (
                <p className="dl-ask"><span>{evening ? t('Эртең сүннөт орозо күнү') : t('Бүгүн сүннөт орозо күнү')}</span>
                    <button type="button" onClick={() => save(s => setFast(s, askDay, 'sunnah', 'plan'))}>{evening ? t('Ниет кылам') : t('Кармап жатам')}</button>
                    <button type="button" className="is-no" onClick={() => { try { localStorage.setItem(SKIP, dayKey(askDay)); } catch {} bump(n => n + 1); }}>{t('Жок')}</button></p>
            )}
            {late.length > 0 && <p className="dl-ask"><span>{t('{0|аткарылбаган иш|аткарылбаган иш}', late.length)}</span><button type="button" onClick={() => save(s => late.reduce((a, x) => moveTask(a, x.id, day), s))}>{t('Бүгүнгө көчүрүү')}</button></p>}
            <form className="dl-add" onSubmit={e => { e.preventDefault(); add(); }}>
                <input value={text} onChange={e => setText(e.target.value)} maxLength={300} enterKeyHint="done" placeholder={tasks.length ? t('Дагы бир иш') : t('Куран 20 бет бешимден кийин')} aria-label={t('Жаңы иш')} />
                {parsed.text ? <button type="submit" className="rs is-new" aria-label={t('Кошуу')}><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" className="rs-rim" /></svg><span><CornerDownLeft /></span></button> : <span className="rs is-new" aria-hidden="true"><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="18" className="rs-rim" /></svg><span><Plus /></span></span>}
            </form>
            {parsed.text && (parsed.when || parsed.repeat !== 'none') && <p className="dl-read">{[!parsed.when ? '' : parsed.when.includes(':') ? parsed.when : AFTER[parsed.when]?.().toLowerCase(), parsed.repeat === 'daily' ? t('күн сайын') : parsed.repeat === 'weekly' ? t('апта сайын') : ''].filter(Boolean).join(', ')}</p>}
            <button type="button" className="ps-book is-plan" onClick={() => go('#/calendar')}>{t('Күндүн планы')}</button>
        </section>
    );
};

export const DayToday: React.FC<{ now: Date; city: City; tahajjudFrom: Date }> = ({ now, city, tahajjudFrom }) => {
    const [store] = useSalah();
    const open = gaps(store, salahDay(city, now));
    return (
        <>
            <Prayers key={dayKey(salahDay(city, now))} now={now} city={city} />
            <button type="button" className="ps-book" onClick={() => go(open.length ? `#/salah/${dayKey(open[0].d)}` : '#/salah')}>{open.length ? t('{0} намаз белгиленген жок', open.length) : t('Намаз күндөлүгү')}</button>
            <Programme now={now} city={city} tahajjudFrom={tahajjudFrom} />
        </>
    );
};
