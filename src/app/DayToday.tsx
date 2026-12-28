import React, { useEffect, useMemo, useState } from 'react';
import { CalendarCheck, Check, CheckCheck, CircleDot, Clock3, History, ListTodo, Moon, MoonStar, Pencil, Plus, ScrollText, SunMedium, UserRound, Users } from 'lucide-react';
import { Part, Row } from './DayParts';
import { loadLastRead, loadMarkedAt, loadMode } from './quranStore';
import type { Surah } from './quranData';
import { loadIndex } from './quranData';
import { surahAt } from './quranPages';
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

/** The prayers of one day. My Day shows today, the journal any day and witr as well. */
export const Prayers: React.FC<{ now: Date; city: City; on?: Date; journal?: boolean }> = ({ now, city, on, journal }) => {
    const [store, update] = useSalah();
    const [picked, setPicked] = useState<SalahPrayer | null>(null);
    const [edit, setEdit] = useState(false);
    const today = salahDay(city, now), day = on ?? today, isToday = dayKey(day) === dayKey(today), times = prayerTimes(city, day);
    const cur = isToday ? currentSalah(city, now) : null, list = journal && withWitr(loadQada()) ? SALAH : FIVE;
    const of = (x: SalahPrayer) => markOn(store, day, x), can = (x: SalahPrayer) => begun(city, day, x, now), name = (x: SalahPrayer) => (x === 'witr' ? t('Витир') : PRAYER_NAMES[x]);
    const p = picked ?? (journal ? (cur && !of(cur) ? cur : list.find(x => can(x) && !of(x))) : null) ?? cur ?? 'isha', m = of(p), ask = !m || edit;
    // a prayer can be missed only when its own time is over
    const over = (p !== cur && !(p === 'witr' && cur === 'isha')) || (p === 'fajr' && now >= times.sunrise);
    const put = (x: Mark) => { update(s => setMark(s, day, p, x)); setEdit(false); if (x) setPicked(null); };
    const whole = !picked && !ask && FIVE.every(x => ['j', 'a'].includes(of(x))), left = FIVE.filter(x => can(x) && !of(x));
    const fill = (x: Mark) => { update(s => left.reduce((a, k) => setMark(a, day, k, x), s)); setPicked(null); };
    return (
        <div className="ps" data-whole={whole || undefined}>
            <div className="ps-row" data-six={list.length > 5 || undefined} role="radiogroup" aria-label={t('Намаздар')}>
                {list.map(k => {
                    const v = of(k);
                    return (
                        <button key={k} type="button" role="radio" aria-checked={k === p} disabled={!can(k)} data-now={k === cur || undefined} data-on={k === p || undefined} data-m={v || undefined}
                            aria-label={[name(k), k !== 'witr' && clock(times[k], city.tz), v && SAID[v]()].filter(Boolean).join(', ')} onClick={() => { setEdit(k === p && !!v && !edit); setPicked(k); }}>
                            <PrayerSeal m={v} /><span className="font-display">{name(k)}</span>
                        </button>
                    );
                })}
            </div>
            {ask ? (
                <div className="pq" key={`${p}ask`}>
                    <p className="font-display">{t('{0} окудуңузбу?', name(p))}</p>
                    <div className="pq-b" data-one={p === 'witr' || undefined}>
                        {p !== 'witr' && <button type="button" aria-pressed={m === 'j'} onClick={() => put('j')}><Users strokeWidth={1.5} />{t('Жамаат менен')}</button>}
                        <button type="button" aria-pressed={m === 'a'} onClick={() => put('a')}><UserRound strokeWidth={1.5} />{p === 'witr' ? t('Окудум') : t('Өзүм')}</button>
                    </div>
                    {(over || m) && <div className="pq-s">{over && <button type="button" aria-pressed={m === 'q'} onClick={() => put('q')}>{t('Каза болду')}</button>}{m && <button type="button" onClick={() => put('')}>{t('Белгини алуу')}</button>}</div>}
                </div>
            ) : (
                <button type="button" className="pq-d" key={`${p}${m}`} onClick={() => setEdit(true)}><span className="font-display">{whole ? t('Беш намаз тең окулду') : `${name(p)}, ${p === 'witr' && m === 'a' ? t('окулду') : SAID[m]()}`}</span><Pencil aria-label={t('Оңдоо')} /></button>
            )}
            {journal && !isToday && left.length > 1 && <div className="pq-s"><button type="button" onClick={() => fill('a')}>{t('Калганын да окугам')}</button><button type="button" onClick={() => fill('x')}>{t('Намаз окулбаган күн')}</button></div>}
        </div>
    );
};

const Tick: React.FC<{ on: boolean; label: string; onClick: () => void }> = ({ on, label, onClick }) => (
    <button type="button" className="rw-tick" aria-pressed={on} aria-label={`${label}, ${on ? t('Аткарылды. Белгини алуу') : t('Аткарылды деп белгилөө')}`} onClick={onClick}><i>{on && <Check strokeWidth={2.6} />}</i></button>
);

/** What the day still holds: qada, the fast, tahajjud and the person's own plans. */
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

    const cur = currentSalah(city, now) as Five, sDay = salahDay(city, now);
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
    const fasting = fast?.s === 'plan' || fast?.s === 'kept';
    const goal = Math.min(v.today + v.left, (qada.plan?.days ?? 1) * v.rows.length), showWitr = cur === 'isha' && withWitr(qada);
    const owedName = owed ? (owed.p === 'witr' ? t('Витир') : PRAYER_NAMES[owed.p]) : '';
    return (
        <Part icon={CalendarCheck} title={t('Бүгүн')} more={t('Күндүн планы')} onMore={() => go('#/calendar')}>
            <ul className="rws">
                {showWitr && <Row icon={MoonStar} name={t('Витир намазы')} line={t('куптандан кийин')} done={witr} end={<Tick label={t('Витир намазы')} on={witr} onClick={() => updateSalah(s => setMark(s, sDay, 'witr', witr ? '' : 'a'))} />} />}
                {v.left > 0 && <Row icon={History} name={t('Каза намаздар')} line={t('бүгүн {0} / {1}, баары {2}', v.today, goal, figure(v.left))} onClick={() => go('#/kaza')}
                    end={owed && !closedNow(city, now) ? <button type="button" className="rw-add" aria-label={t('{0} казасын окудум', owedName)} onClick={() => updateQada(q => prayed(q, owed.p))}><Plus />{owedName}</button> : undefined} />}
                {fast && fast.s !== 'off' && <Row icon={Moon} name={KIND[fast.k]()} done={fast.s === 'kept'} onClick={() => go('#/orozo')}
                    line={fasting ? t('ифтар {0}', at(times.maghrib)) : fast.s === 'missed' ? t('кармаган жок') : fast.s === 'broken' ? t('бузулду') : t('себептүү')}
                    end={fasting ? <Tick label={KIND[fast.k]()} on={fast.s === 'kept'} onClick={() => save(s => setFast(s, day, fast.k, fast.s === 'kept' ? 'plan' : 'kept'))} /> : undefined} />}
                {nextFast?.s === 'plan' && <Row icon={Moon} name={t('Эртең орозо')} line={t('сухур {0}', at(prayerTimes(city, tomorrow).fajr))} onClick={() => go('#/orozo')} />}
                {joined && <Row icon={MoonStar} name={t('Тахажжуд')} line={t('{0} / {1} түн, {2} башталат', joined.count, joined.goal, at(tahajjudFrom))} done={night} onClick={() => go('#/challenges/tahajjud')} end={<Tick label={t('Тахажжуд')} on={night} onClick={() => updateTh(s => toggleNight(s, tonight))} />} />}
                {tasks.map(x => <Row key={x.id} icon={x.when ? Clock3 : ListTodo} name={x.text} line={!x.when ? undefined : x.when.includes(':') ? x.when : AFTER[x.when]?.().toLowerCase()} done={isDone(x, day)} end={<Tick label={x.text} on={isDone(x, day)} onClick={() => save(s => toggleTask(s, x.id, day))} />} />)}
            </ul>
            {invite && (
                <p className="dl-ask" data-two><span><Moon strokeWidth={1.4} aria-hidden="true" />{evening ? t('Эртең сүннөт орозо күнү') : t('Бүгүн сүннөт орозо күнү')}</span>
                    <button type="button" onClick={() => save(s => setFast(s, askDay, 'sunnah', 'plan'))}>{evening ? t('Ниет кылам') : t('Кармап жатам')}</button>
                    <button type="button" className="is-no" onClick={() => { try { localStorage.setItem(SKIP, dayKey(askDay)); } catch {} bump(n => n + 1); }}>{t('Жок')}</button></p>
            )}
            {late.length > 0 && <p className="dl-ask"><span>{t('{0|аткарылбаган иш|аткарылбаган иш}', late.length)}</span><button type="button" onClick={() => save(s => late.reduce((a, x) => moveTask(a, x.id, day), s))}>{t('Бүгүнгө көчүрүү')}</button></p>}
            <form className="ad" onSubmit={e => { e.preventDefault(); add(); }}>
                <input value={text} onChange={e => setText(e.target.value)} maxLength={300} enterKeyHint="done" placeholder={t('Жаңы план, мисалы Куран 20 бет')} aria-label={t('Жаңы иш')} />
                <span className="ad-i" aria-hidden="true"><Plus /></span>
                {parsed.text && <button type="submit">{t('Кошуу')}</button>}
            </form>
            {parsed.text && (parsed.when || parsed.repeat !== 'none') && <p className="dl-read">{[!parsed.when ? '' : parsed.when.includes(':') ? parsed.when : AFTER[parsed.when]?.().toLowerCase(), parsed.repeat === 'daily' ? t('күн сайын') : parsed.repeat === 'weekly' ? t('апта сайын') : ''].filter(Boolean).join(', ')}</p>}
        </Part>
    );
};

/** What belongs to this hour: the reading after the prayer and the dhikr, then the Quran where it was left. */
const NowPart: React.FC<{ now: Date; city: City }> = ({ now, city }) => {
    const [index, setIndex] = useState<Surah[] | null>(null);
    useEffect(() => { let alive = true; loadIndex().then(x => { if (alive) setIndex(x); }).catch(() => undefined); return () => { alive = false; }; }, []);
    const cur = currentSalah(city, now) as Five, tDay = tasbihatDay(city, now), practice = loadPractice();
    const read = TASBIHAT_ORDER.filter(p => tasbihatDone(practice, p, tDay)).length, said = tasbihatDone(practice, cur, tDay), dhikr = todayTotal(loadZikr());
    const last = loadLastRead(), resume = resumeOf({ opened: last, marked: loadMarkedAt(), read: khatmOf(practice.pages).round }), marked = resume.from === 'marked', page = marked ? resume.page : last?.page;
    const surah = index?.[(marked ? surahAt(resume.page) : last?.surah ?? 1) - 1];
    return (
        <>
            <Part icon={SunMedium} title={t('{0} намазынан кийин', PRAYER_NAMES[cur])}>
                <div className="duo">
                    <button type="button" data-done={said || undefined} onClick={() => go(`#/tasbihat/${cur}`)}>{said ? <Check strokeWidth={1.6} aria-hidden="true" /> : <ScrollText strokeWidth={1.4} aria-hidden="true" />}<span><b className="font-display">{t('Тасбихат')}</b><small className="tabular">{said ? t('окулду') : t('бүгүн {0} / {1}', read, 5)}</small></span></button>
                    <button type="button" onClick={() => go('#/zikr/namaz')}><CircleDot strokeWidth={1.4} aria-hidden="true" /><span><b className="font-display">{t('Зикир')}</b><small className="tabular">{dhikr ? t('бүгүн {0}', figure(dhikr)) : '33 · 33 · 34'}</small></span></button>
                </div>
            </Part>
            <button type="button" className="qleaf" onClick={() => go(marked ? `#/quran/p/${resume.page}` : last ? (last.page && loadMode() !== 'surah' ? `#/quran/p/${last.page}` : `#/quran/${last.surah}:${last.ayah}`) : '#/quran')}>
                <span className="q-ribbon" aria-hidden="true" />
                <span className="qleaf-t"><small>{page || last ? t('Куранды улантуу') : t('Куранды баштоо')}</small><b className="font-display">{surah?.name ?? last?.name ?? t('Куран')}</b><small className="tabular">{page ? t('{0}-бет, 604 беттен', page) : surah ? t('{0} аят', surah.ayahs) : ' '}</small></span>
                {surah && <span dir="rtl" lang="ar" className="quran-text qleaf-ar" aria-hidden="true">{surah.ar}</span>}
                {!!page && <span className="hl" aria-hidden="true"><i style={{ width: `${(page / 604) * 100}%` }} /></span>}
            </button>
        </>
    );
};

export const DayToday: React.FC<{ now: Date; city: City; tahajjudFrom: Date }> = ({ now, city, tahajjudFrom }) => {
    const [store] = useSalah();
    const open = gaps(store, salahDay(city, now));
    return (
        <>
            <Part icon={CheckCheck} title={t('Намаздарым')} more={open.length ? t('{0} намаз белгиленген жок', open.length) : t('Күндөлүк')} onMore={() => go(open.length ? `#/salah/${dayKey(open[0].d)}` : '#/salah')}>
                <Prayers key={dayKey(salahDay(city, now))} now={now} city={city} />
            </Part>
            <NowPart now={now} city={city} />
            <Programme now={now} city={city} tahajjudFrom={tahajjudFrom} />
        </>
    );
};
