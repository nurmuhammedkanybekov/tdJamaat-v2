import React, { useEffect, useMemo, useState } from 'react';
import { Check, CornerDownLeft, Pencil, Plus } from 'lucide-react';
import { figure, t } from '../i18n';
import { Section } from './AppFrame';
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

const Tick: React.FC<{ on: boolean; label: string; onClick: () => void }> = ({ on, label, onClick }) => (
    <button type="button" className="dl-tick" aria-pressed={on} aria-label={`${label}, ${on ? t('Аткарылды. Белгини алуу') : t('Аткарылды деп белгилөө')}`} onClick={onClick}><i>{on && <Check strokeWidth={2.6} />}</i></button>
);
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
    return (
        <>
            <ul className="dl">
                <Entry label={t('Тасбихат')} value={`${read} / 5`} done={read === 5} onClick={() => go(`#/tasbihat/${cur}`)} />
                {cur === 'isha' && withWitr(qada) && <Entry label={t('Витир')} done={witr} end={<Tick label={t('Витир')} on={witr} onClick={() => updateSalah(s => setMark(s, sDay, 'witr', witr ? '' : 'a'))} />} />}
                {v.left > 0 && <Entry label={t('Каза намаздар')} value={t('{0} калды', figure(v.left))} onClick={() => go('#/kaza')} end={owed && !closedNow(city, now) && <button type="button" className="dl-tick" aria-label={t('{0} казасын окудум', owed.p === 'witr' ? t('Витир') : PRAYER_NAMES[owed.p])} onClick={() => updateQada(q => prayed(q, owed.p))}><Plus /></button>} />}
                {fast && fast.s !== 'off' && <Entry label={KIND[fast.k]()} done={fast.s === 'kept'} onClick={() => go('#/orozo')}
                    value={fast.s === 'plan' || fast.s === 'kept' ? t('ифтар {0}', at(times.maghrib)) : fast.s === 'missed' ? t('кармаган жок') : fast.s === 'broken' ? t('бузулду') : t('себептүү')}
                    end={(fast.s === 'plan' || fast.s === 'kept') && <Tick label={KIND[fast.k]()} on={fast.s === 'kept'} onClick={() => save(s => setFast(s, day, fast.k, fast.s === 'kept' ? 'plan' : 'kept'))} />} />}
                {nextFast?.s === 'plan' && <Entry label={t('Эртең орозо')} value={t('сухур {0}', at(prayerTimes(city, tomorrow).fajr))} onClick={() => go('#/orozo')} />}
                {joined && <Entry label={t('Тахажжуд')} value={`${at(tahajjudFrom)}`} done={night} onClick={() => go('#/challenges/tahajjud')} end={<Tick label={t('Тахажжуд')} on={night} onClick={() => updateTh(s => toggleNight(s, tonight))} />} />}
                {tasks.map(x => <Entry key={x.id} label={x.text} value={!x.when ? undefined : x.when.includes(':') ? x.when : AFTER[x.when]?.().toLowerCase()} done={isDone(x, day)} end={<Tick label={x.text} on={isDone(x, day)} onClick={() => save(s => toggleTask(s, x.id, day))} />} />)}
            </ul>
            {invite && (
                <p className="dl-ask"><span>{evening ? t('Эртең сүннөт орозо күнү') : t('Бүгүн сүннөт орозо күнү')}</span>
                    <button type="button" onClick={() => save(s => setFast(s, askDay, 'sunnah', 'plan'))}>{evening ? t('Ниет кылам') : t('Кармап жатам')}</button>
                    <button type="button" className="is-no" onClick={() => { try { localStorage.setItem(SKIP, dayKey(askDay)); } catch {} bump(n => n + 1); }}>{t('Жок')}</button></p>
            )}
            {late.length > 0 && <p className="dl-ask"><span>{t('{0|аткарылбаган иш|аткарылбаган иш}', late.length)}</span><button type="button" onClick={() => save(s => late.reduce((a, x) => moveTask(a, x.id, day), s))}>{t('Бүгүнгө көчүрүү')}</button></p>}
            <form className="dl-add" onSubmit={e => { e.preventDefault(); add(); }}>
                <input value={text} onChange={e => setText(e.target.value)} maxLength={300} enterKeyHint="done" placeholder={tasks.length ? t('Дагы бир иш') : t('Куран 20 бет бешимден кийин')} aria-label={t('Жаңы иш')} />
                {parsed.text ? <button type="submit" className="dl-tick" aria-label={t('Кошуу')}><CornerDownLeft /></button> : <span className="dl-tick" aria-hidden="true"><Plus /></span>}
            </form>
            {parsed.text && (parsed.when || parsed.repeat !== 'none') && <p className="dl-read">{[!parsed.when ? '' : parsed.when.includes(':') ? parsed.when : AFTER[parsed.when]?.().toLowerCase(), parsed.repeat === 'daily' ? t('күн сайын') : parsed.repeat === 'weekly' ? t('апта сайын') : ''].filter(Boolean).join(', ')}</p>}
        </>
    );
};

export const DayToday: React.FC<{ now: Date; city: City; tahajjudFrom: Date }> = ({ now, city, tahajjudFrom }) => {
    const [store] = useSalah();
    const open = gaps(store, salahDay(city, now));
    return (
        <>
            <Prayers key={dayKey(salahDay(city, now))} now={now} city={city} />
            <button type="button" className="ps-book" onClick={() => go(open.length ? `#/salah/${dayKey(open[0].d)}` : '#/salah')}>{open.length ? t('{0} намаз белгиленген жок', open.length) : t('Намаз күндөлүгү')}</button>
            <Section eyebrow={t('Бүгүн')} action={<button type="button" className="eyebrow hit" style={{ color: 'var(--gold)' }} onClick={() => go('#/calendar')}>{t('План')}</button>}>
                <Programme now={now} city={city} tahajjudFrom={tahajjudFrom} />
            </Section>
        </>
    );
};
