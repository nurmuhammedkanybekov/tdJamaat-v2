import React, { useEffect, useMemo, useState } from 'react';
import { Check, ChevronRight, Pencil, Plus, UserRound, Users } from 'lucide-react';
import { Act, Part } from './DayParts';
import { PrayerSign } from '../components/TabIcons';
import { loadLastRead, loadMarkedAt, loadMode } from './quranStore';
import { cachedIndex, loadIndex } from './quranData';
import { surahAt } from './quranPages';
import { resumeOf } from '../utils/quranResume';
import { khatmOf } from '../utils/quranKhatm';
import { figure, t } from '../i18n';
import { go } from './route';
import type { City } from '../utils/prayer';
import { PRAYER_NAMES, clock, prayerTimes } from '../utils/prayer';
import type { Mark, SalahPrayer } from '../utils/salah';
import { FIVE, SALAH, begun, currentSalah, gaps, markOn, nightOrder, salahDay, setMark } from '../utils/salah';
import type { CalendarStore, Fast, Task } from './fasting';
import { addTask, fastOn, isDone, leftOver, loadCalendar, moveTask, parseQuickTask, saveCalendar, setFast, tasksOn, toggleTask } from './fasting';
import { isRamadan } from '../utils/hijri';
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
        <div className="gp pp" data-whole={whole || undefined}>
            <div className="pp-row" role="radiogroup" aria-label={t('Намаздар')}>
                {list.map(k => {
                    const v = of(k), lit = v === 'j' || v === 'a';
                    return (
                        <button key={k} type="button" role="radio" aria-checked={k === p} disabled={!can(k)} data-on={k === p || undefined} data-m={v || undefined}
                            aria-label={[name(k), k !== 'witr' && clock(times[k], city.tz), v && SAID[v]()].filter(Boolean).join(', ')} onClick={() => { setEdit(k === p && !!v && !edit); setPicked(k); }}>
                            <PrayerSign name={k} full={lit} /><b>{name(k)}</b><span className="font-display tabular">{k === 'witr' ? '' : clock(times[k], city.tz)}</span>
                            <i className="pp-mark">{lit && <Check strokeWidth={3} />}</i>
                        </button>
                    );
                })}
            </div>
            {ask ? (
                <div className="pq" key={`${p}ask`}>
                    <p>{t('{0} окудуңузбу?', name(p))}</p>
                    <div className="pq-b" role="group" aria-label={t('{0} окудуңузбу?', name(p))}>
                        {p !== 'witr' && <button type="button" aria-pressed={m === 'j'} onClick={() => put('j')}><Users strokeWidth={1.5} /><span>{t('Жамаат менен')}</span></button>}
                        <button type="button" aria-pressed={m === 'a'} onClick={() => put('a')}>{p === 'witr' ? <Check strokeWidth={1.6} /> : <UserRound strokeWidth={1.5} />}<span>{p === 'witr' ? t('Окудум') : t('Өзүм')}</span></button>
                    </div>
                    {(over || m) && <div className="pq-s">{over && <button type="button" aria-pressed={m === 'q'} onClick={() => put('q')}>{t('Каза болду')}</button>}{m && <button type="button" onClick={() => put('')}>{t('Белгини алуу')}</button>}</div>}
                </div>
            ) : (
                <button type="button" className="pq-d" key={`${p}${m}`} onClick={() => setEdit(true)}><span>{whole ? t('Беш намаз тең окулду') : `${name(p)}, ${p === 'witr' && m === 'a' ? t('окулду') : SAID[m]()}`}</span><Pencil aria-label={t('Оңдоо')} /></button>
            )}
            {journal && !isToday && left.length > 1 && <div className="pq-s"><button type="button" onClick={() => fill('a')}>{t('Калганын да окугам')}</button><button type="button" onClick={() => fill('x')}>{t('Намаз окулбаган күн')}</button></div>}
        </div>
    );
};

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

    // in Ramadan the fast is there without being planned
    const ramadan = (d: Date): Fast | null => (isRamadan(hijriOf(d, cal.offset)) ? { k: 'ramadan', s: 'plan', at: 0 } : null);
    const evening = now >= times.maghrib, fast = fastOn(cal, day) ?? ramadan(day), nextFast = evening ? fastOn(cal, tomorrow) ?? ramadan(tomorrow) : null;
    const askDay = evening ? tomorrow : day, sunnah = sunnahFast(askDay, hijriOf(askDay, cal.offset));
    const invite = !!sunnah && !fastOn(cal, askDay) && !skipped(dayKey(askDay));

    const order = (x: Task) => { if (!x.when) return 9999; if (x.when.includes(':')) { const [h, m] = x.when.split(':').map(Number); return h * 60 + m; } const d = times[x.when as Five]; return d ? d.getHours() * 60 + d.getMinutes() : 9998; };
    const tasks = tasksOn(cal, day).sort((a, b) => order(a) - order(b) || (b.prio ?? 0) - (a.prio ?? 0)), late = leftOver(cal, day);
    const parsed = parseQuickTask(text);
    const add = (at?: Five) => { if (!parsed.text) return; save(s => addTask(s, day, parsed.text, at ?? parsed.when, parsed.repeat, { ...(parsed.prio ? { prio: 1 } : {}), ...(parsed.tag ? { tag: parsed.tag } : {}) })); setText(''); };
    const fasting = fast?.s === 'plan' || fast?.s === 'kept';
    const goal = Math.min(v.today + v.left, (qada.plan?.days ?? 1) * v.rows.length), showWitr = cur === 'isha' && withWitr(qada);
    const owedName = owed ? (owed.p === 'witr' ? t('Витир') : PRAYER_NAMES[owed.p]) : '';
    const mins = (d: Date) => d.getHours() * 60 + d.getMinutes(), late0 = mins(tahajjudFrom);
    const acts: Array<[number, React.ReactNode]> = tasks.map(x => [order(x), <Act key={x.id} when={!x.when ? undefined : x.when.includes(':') ? x.when : PRAYER_NAMES[x.when as Five]} name={x.text} tick={{ on: isDone(x, day), set: () => save(s => toggleTask(s, x.id, day)) }} />]);
    if (fast && fast.s !== 'off') acts.push([mins(times.maghrib) - .5, <Act key="fast" when={fasting ? at(times.maghrib) : undefined} name={KIND[fast.k]()} onClick={() => go('#/orozo')} tick={fasting ? { on: fast.s === 'kept', set: () => save(s => setFast(s, day, fast.k, fast.s === 'kept' ? 'plan' : 'kept')) } : undefined}
        line={fasting ? t('ифтар') : fast.s === 'missed' ? t('кармаган жок') : fast.s === 'broken' ? t('бузулду') : t('себептүү')} />]);
    const eve = new Date(sDay); eve.setHours(23, 0, 0, 0);
    const place = nightOrder({ beforeFajr: dayKey(sDay) !== dayKey(day), ahead: tonight === tonightKey(eve), from: late0, isha: mins(times.isha) });
    if (showWitr) acts.push([place.witr, <Act key="witr" when={PRAYER_NAMES.isha} name={t('Витир намазы')} tick={{ on: witr, set: () => updateSalah(s => setMark(s, sDay, 'witr', witr ? '' : 'a')) }} />]);
    if (joined) acts.push([place.tahajjud, <Act key="tahajjud" when={at(tahajjudFrom)} name={t('Тахажжуд')} line={t('{0} / {1} түн', joined.count, joined.goal)} onClick={() => go('#/challenges/tahajjud')} tick={{ on: night, set: () => updateTh(s => toggleNight(s, tonight)) }} />]);
    if (nextFast?.s === 'plan') acts.push([1700, <Act key="next" when={at(prayerTimes(city, tomorrow).fajr)} name={t('Эртең орозо')} line={t('сухур')} onClick={() => go('#/orozo')} />]);
    acts.sort((a, b) => a[0] - b[0]);
    const ahead = FIVE.filter(x => times[x as Five] > now) as Five[];
    return (
        <Part title={t('Бүгүн')} more={t('Күндүн планы')} onMore={() => go('#/calendar')}>
            {acts.length > 0 && <ul className="acs">{acts.map(x => x[1])}</ul>}
            {invite && (
                <p className="dl-ask"><span>{evening ? t('Эртең сүннөт орозо күнү') : t('Бүгүн сүннөт орозо күнү')}</span>
                    <button type="button" onClick={() => save(s => setFast(s, askDay, 'sunnah', 'plan'))}>{evening ? t('Ниет кылам') : t('Кармап жатам')}</button>
                    <button type="button" className="is-no" onClick={() => { try { localStorage.setItem(SKIP, dayKey(askDay)); } catch {} bump(n => n + 1); }}>{t('Жок')}</button></p>
            )}
            {late.length > 0 && <p className="dl-ask"><span>{t('{0|аткарылбаган иш|аткарылбаган иш}', late.length)}</span><button type="button" onClick={() => save(s => late.reduce((a, x) => moveTask(a, x.id, day), s))}>{t('Бүгүнгө көчүрүү')}</button></p>}
            <form className="ad" onSubmit={e => { e.preventDefault(); add(); }}>
                <Plus aria-hidden="true" />
                <input value={text} onChange={e => setText(e.target.value)} maxLength={300} enterKeyHint="done" placeholder={t('Жаңы план, мисалы Куран 20 бет')} aria-label={t('Жаңы иш')} />
                {parsed.text && <button type="submit">{t('Кошуу')}</button>}
            </form>
            {parsed.text && (parsed.when || parsed.repeat !== 'none'
                ? <p className="ad-when"><span>{[!parsed.when ? '' : parsed.when.includes(':') ? parsed.when : AFTER[parsed.when]?.().toLowerCase(), parsed.repeat === 'daily' ? t('күн сайын') : parsed.repeat === 'weekly' ? t('апта сайын') : ''].filter(Boolean).join(', ')}</span></p>
                : ahead.length > 0 && <p className="ad-when">{ahead.map(x => <button key={x} type="button" onClick={() => add(x)}>{AFTER[x]().toLowerCase()}</button>)}</p>)}
            {v.left > 0 && (
                <div className="ow">
                    <button type="button" className="ow-n" onClick={() => go('#/kaza')}><b className="font-display tabular">{figure(v.left)}</b><span>{t('каза намаз калды')}<small className="tabular">{t('бүгүн {0} / {1}', v.today, goal)}</small></span></button>
                    {owed && !closedNow(city, now) && <button type="button" className="ow-add" aria-label={t('{0} казасын окудум', owedName)} onClick={() => updateQada(q => prayed(q, owed.p))}><Plus strokeWidth={1.8} />{owedName}</button>}
                    <span className="bar" aria-hidden="true"><i style={{ width: `${goal ? Math.min(100, (v.today / goal) * 100) : 0}%` }} /></span>
                </div>
            )}
        </Part>
    );
};

/** The string of beads after the prayer: five large ones for the tasbihat of the five prayers, a hundred small steps of dhikr between them. */
const Beads: React.FC<{ read: boolean[]; dhikr: number }> = ({ read, dhikr }) => {
    const N = 44, big = [2, 12, 22, 32, 42], at = (i: number) => { const x = (i / N) * 2 - 1; return [200 + x * 196, 52 - 44 * x * x] as const; };
    const small = Array.from({ length: N + 1 }, (_, i) => i).filter(i => !big.includes(i)), lit = Math.round(Math.min(1, dhikr / 100) * small.length);
    return (
        <svg viewBox="0 0 400 92" className="dstr" aria-hidden="true">
            <path d="M4,8 Q200,96 396,8" className="dstr-thread" />
            {small.map((i, k) => { const [x, y] = at(i); return <circle key={i} cx={x.toFixed(1)} cy={y.toFixed(1)} r="2.3" data-in={k < lit || undefined} />; })}
            {big.map((i, k) => { const [x, y] = at(i); return <circle key={i} cx={x.toFixed(1)} cy={y.toFixed(1)} r="5.6" className="dstr-big" data-in={read[k] || undefined} />; })}
            <path d="M200,58V66M200,66C197,72 196,80 195,88M200,66V89M200,66C203,72 204,80 205,88" className="dstr-thread is-on" />
        </svg>
    );
};

/** What follows the prayer of this hour: the tasbihat and the dhikr on one string, and the Quran at its ribbon. */
const NowPart: React.FC<{ now: Date; city: City }> = ({ now, city }) => {
    const cur = currentSalah(city, now) as Five, tDay = tasbihatDay(city, now), practice = loadPractice();
    const read = TASBIHAT_ORDER.map(p => tasbihatDone(practice, p, tDay)), n = read.filter(Boolean).length, said = tasbihatDone(practice, cur, tDay), dhikr = todayTotal(loadZikr());
    const last = loadLastRead(), resume = resumeOf({ opened: last, marked: loadMarkedAt(), read: khatmOf(practice.pages).round }), marked = resume.from === 'marked', page = marked ? resume.page : last?.page;
    const [index, setIndex] = useState(cachedIndex());
    useEffect(() => { if (!index) loadIndex().then(setIndex).catch(() => undefined); }, [index]);
    const surah = index?.[(marked ? surahAt(resume.page) : last?.surah ?? 1) - 1];
    return (
        <>
            <div className="dstrs">
                <Beads read={read} dhikr={dhikr} />
                <button type="button" onClick={() => go(`#/tasbihat/${cur}`)}><b className="font-display">{t('Тасбихат')}</b><small className="tabular">{said ? t('бүгүн {0} / {1}', n, 5) : t('{0} намазынан кийин', PRAYER_NAMES[cur])}</small></button>
                <button type="button" onClick={() => go('#/zikr/namaz')}><b className="font-display">{t('Зикир')}</b><small className="tabular">{dhikr ? t('бүгүн {0}', figure(dhikr)) : t('санагыч')}</small></button>
            </div>
            <section className="q-mark day-quran" aria-label={t('Куран')}>
                <span className="q-ribbon" aria-hidden="true" />
                <button type="button" className="q-mark-main" onClick={() => go(marked ? `#/quran/p/${resume.page}` : last ? (last.page && loadMode() !== 'surah' ? `#/quran/p/${last.page}` : `#/quran/${last.surah}:${last.ayah}`) : '#/quran/1')}>
                    <span className="eyebrow" style={{ color: 'var(--gold)' }}>{t('Куран')}</span>
                    <span className="dq"><span className="font-display q-mark-name">{surah?.name ?? last?.name ?? ''}</span>{surah && <span dir="rtl" lang="ar" className="quran-text q-mark-ar">{surah.ar}</span>}</span>
                    <small className="tabular">{page ? t('{0}-беттен улантуу', page) : last ? t('Улантуу') : t('окуп баштоо')}</small>
                </button>
                {page && <div className="q-progress" aria-hidden="true"><span className="q-progress-line"><i style={{ width: `${(page / 604) * 100}%` }} /><b style={{ left: `${(page / 604) * 100}%` }} /></span></div>}
            </section>
        </>
    );
};

/** A newcomer meets the prayers and a short list of what is here. The rest of the day comes once something is marked. */
export const DayToday: React.FC<{ now: Date; city: City; tahajjudFrom: Date; fresh: boolean }> = ({ now, city, tahajjudFrom, fresh }) => {
    const [store] = useSalah();
    const open = gaps(store, salahDay(city, now));
    return (
        <>
            <section className="day-pr" aria-label={t('Намаздар')}>
                {fresh && <p className="sec-hint">{t('Намаз окуган сайын белгилеп туруңуз. Калганын колдонмо эсинде сактайт.')}</p>}
                <Prayers key={dayKey(salahDay(city, now))} now={now} city={city} />
                {!fresh && open.length > 0 && <button type="button" className="pp-past" onClick={() => go(`#/salah/${dayKey(open[0].d)}`)}><span>{t('Мурунку күндөрдөн {0} намаз белгиленген жок', open.length)}</span><ChevronRight aria-hidden="true" /></button>}
            </section>
            {!fresh && <div className="dg-a"><NowPart now={now} city={city} /></div>}
            {!fresh && <div className="dg-b"><Programme now={now} city={city} tahajjudFrom={tahajjudFrom} /></div>}
        </>
    );
};
