// The week as a planner (like a calendar's week view, but the rows are the
// parts of the day the prayers make, not hours): seven days across, after
// Fajr … after Isha and "any time" down. A task is added right into its
// cell, ticked there, and (with a mouse) dragged to another day or prayer.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Plus, Undo2 } from 'lucide-react';
import { t, dateLocale } from '../i18n';
import type { CalendarStore, Task, When } from './fasting';
import { addTask, editTask, fastOn, isDone, loadCalendar, moveTask, parseQuickTask, saveCalendar, tasksOn, toggleTask } from './fasting';
import { loadCity } from '../utils/city';
import { PRAYER_NAMES, clock, prayerTimes } from '../utils/prayer';
import { hijriOf, holyDaysOf, shift } from '../utils/islamicCalendar';
import { useIsPhone } from '../hooks/useMediaQuery';

type Part = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha' | '';
const PARTS: Part[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha', ''];
const save = (fn: (s: CalendarStore) => CalendarStore) => { const before = loadCalendar(); const after = fn(before); if (after !== before) saveCalendar(after); };
const noon = (d: Date) => { const x = new Date(d); x.setHours(12, 0, 0, 0); return x; };
const monday = (d: Date) => noon(shift(d, -((d.getDay() + 6) % 7)));
const KY_MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const KY_WD = () => [t('Жш'), t('Дш'), t('Шш'), t('Шр'), t('Бш'), t('Жм'), t('Иш')];

/** Which part of the day a task sits in: its prayer, or where its clock time falls. */
const partOf = (w: When, times: Record<string, Date>): Part => {
    if (!w) return '';
    if (!w.includes(':')) return w as Part;
    const [h, m] = w.split(':').map(Number);
    const at = h * 60 + m, mins = (k: string) => times[k].getHours() * 60 + times[k].getMinutes();
    return at < mins('dhuhr') ? 'fajr' : at < mins('asr') ? 'dhuhr' : at < mins('maghrib') ? 'asr' : at < mins('isha') ? 'maghrib' : 'isha';
};

export const WeekPlanner: React.FC<{ store: CalendarStore; today: Date; onOpen: (d: Date) => void }> = ({ store, today, onOpen }) => {
    const [start, setStart] = useState(() => monday(today));
    const [adding, setAdding] = useState<string | null>(null);
    const [text, setText] = useState('');
    const [drag, setDrag] = useState<string | null>(null);
    const city = loadCity();
    const phone = useIsPhone();
    const days = useMemo(() => Array.from({ length: 7 }, (_, i) => shift(start, i)), [start]);
    const times = useMemo(() => days.map(d => prayerTimes(city, d) as unknown as Record<string, Date>), [days, city]);
    const isToday = (d: Date) => d.toDateString() === today.toDateString();
    const cellKey = (i: number, p: Part) => `${i}|${p}`;
    const add = (i: number, p: Part) => {
        const q = parseQuickTask(text);
        if (!q.text) { setAdding(null); return; }
        save(s => addTask(s, days[i], q.text, q.when || p, q.repeat, { ...(q.prio ? { prio: 1 } : {}), ...(q.tag ? { tag: q.tag } : {}) }));
        setText(''); setAdding(null);
    };
    const drop = (i: number, p: Part) => {
        if (!drag) return;
        const [id, from] = drag.split('@');
        const task = loadCalendar().tasks[id];
        setDrag(null);
        if (!task) return;
        save(s => {
            let next = s;
            if (task.repeat === 'none' && from !== String(i)) next = moveTask(next, id, days[i]);
            const keepClock = task.when.includes(':') && partOf(task.when, times[i]) === p;
            return keepClock ? next : editTask(next, id, { when: p });
        });
    };
    const label = (d: Date) => (dateLocale() ? d.toLocaleDateString(dateLocale()!, { day: 'numeric', month: 'short' }) : `${d.getDate()}`);
    const mName = (d: Date) => (dateLocale() ? d.toLocaleDateString(dateLocale()!, { month: 'long' }) : KY_MONTHS[d.getMonth()]);
    const monthLabel = `${mName(days[0])}${days[0].getMonth() !== days[6].getMonth() ? ` – ${mName(days[6])}` : ''}, ${days[6].getFullYear()}`;
    const thisWeek = monday(today).getTime() === start.getTime();
    // On a phone the week scrolls sideways: open it at today.
    const scroller = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const el = scroller.current; if (!el || el.scrollWidth <= el.clientWidth) return;
        const i = days.findIndex(d => d.toDateString() === today.toDateString());
        const cell = el.querySelectorAll('.wk-day')[Math.max(0, i)] as HTMLElement | undefined;
        if (cell) el.scrollLeft = Math.max(0, cell.offsetLeft - 90);
    }, [days, today]);

    return (
        <section className="wk">
            <div className="wk-head">
                <button type="button" onClick={() => setStart(s => shift(s, -7))} aria-label={t('Мурунку апта')} className="cal-nav"><ChevronLeft className="w-5 h-5" /></button>
                <div className="text-center min-w-0">
                    <div className="font-display wk-title">{label(days[0])} – {label(days[6])}</div>
                    <div className="wk-sub">{monthLabel}</div>
                </div>
                <button type="button" onClick={() => setStart(s => shift(s, 7))} aria-label={t('Кийинки апта')} className="cal-nav"><ChevronRight className="w-5 h-5" /></button>
            </div>
            {!thisWeek && <div className="text-center mb-2"><button className="cal-back" onClick={() => setStart(monday(today))}><Undo2 className="w-3.5 h-3.5" />{t('Ушул апта')}</button></div>}
            {phone ? <WeekList store={store} days={days} times={times} today={today} onOpen={onOpen} /> : <>
            <div className="wk-scroll" ref={scroller}>
                <div className="wk-grid">
                    <span className="wk-corner" />
                    {days.map((d, i) => {
                        const h = hijriOf(d, store.offset);
                        const holy = holyDaysOf(h, d)[0];
                        const fast = fastOn(store, d);
                        const list = tasksOn(store, d);
                        const done = list.filter(x => isDone(x, d)).length;
                        return (
                            <button key={i} type="button" className="wk-day" data-today={isToday(d) || undefined} onClick={() => onOpen(d)}>
                                <small>{KY_WD()[d.getDay()]}</small>
                                <b className="font-display tabular">{d.getDate()}</b>
                                <em>{holy ? holy.name() : fast ? (fast.s === 'kept' ? t('орозо ✓') : t('орозо')) : list.length ? `${done}/${list.length}` : h ? `${h.day}` : ''}</em>
                            </button>
                        );
                    })}
                    {PARTS.map(p => (
                        <React.Fragment key={p || 'any'}>
                            <span className="wk-part">
                                <b>{p ? PRAYER_NAMES[p] : t('Убакытсыз')}</b>
                                {p && <small className="tabular">{clock(times[0][p], city.tz)}</small>}
                            </span>
                            {days.map((d, i) => {
                                const items = tasksOn(store, d).filter(x => partOf(x.when, times[i]) === p);
                                const k = cellKey(i, p);
                                return (
                                    <div key={k} className="wk-cell" data-today={isToday(d) || undefined} data-over={drag ? '' : undefined}
                                        onDragOver={e => { if (drag) e.preventDefault(); }} onDrop={e => { e.preventDefault(); drop(i, p); }}>
                                        {items.map((x: Task) => {
                                            const dn = isDone(x, d);
                                            return (
                                                <div key={x.id} className="wk-task" data-done={dn || undefined} data-tag={x.tag} data-prio={x.prio ? '' : undefined}
                                                    draggable onDragStart={() => setDrag(`${x.id}@${i}`)} onDragEnd={() => setDrag(null)}>
                                                    <button type="button" className="wk-tick" onClick={() => save(s => toggleTask(s, x.id, d))} aria-pressed={dn} aria-label={dn ? t('Аткарылды. Белгини алуу') : t('Аткарылды деп белгилөө')}>{dn && <Check className="w-2.5 h-2.5" strokeWidth={3} />}</button>
                                                    <span className="wk-text">{x.when.includes(':') && <i className="tabular">{x.when} </i>}{x.text}</span>
                                                </div>
                                            );
                                        })}
                                        {adding === k ? (
                                            <form onSubmit={e => { e.preventDefault(); add(i, p); }} className="wk-add">
                                                <input autoFocus value={text} onChange={e => setText(e.target.value)} onBlur={() => add(i, p)} onKeyDown={e => { if (e.key === 'Escape') { setText(''); setAdding(null); } }} maxLength={300} placeholder={t('Жаңы иш')} aria-label={t('Жаңы иш')} />
                                            </form>
                                        ) : (
                                            <button type="button" className="wk-plus" onClick={() => { setText(''); setAdding(k); }} aria-label={t('Кошуу')}><Plus className="w-3.5 h-3.5" /></button>
                                        )}
                                    </div>
                                );
                            })}
                        </React.Fragment>
                    ))}
                </div>
            </div>
            <p className="wk-hint">{t('Уячага басып иш кошуңуз. Компьютерде ишти башка күнгө же намазга сүйрөп жылдырсаңыз болот.')}</p>
            </>}
        </section>
    );
};

/** The week on a phone: seven ruled days down the page, each with its holy day,
 *  its fast and its tasks in prayer order, and a line to add one more. */
const WeekList: React.FC<{ store: CalendarStore; days: Date[]; times: Array<Record<string, Date>>; today: Date; onOpen: (d: Date) => void }> = ({ store, days, times, today, onOpen }) => {
    const [adding, setAdding] = useState<number | null>(null);
    const [text, setText] = useState('');
    const add = (i: number) => {
        const q = parseQuickTask(text);
        if (q.text) save(s => addTask(s, days[i], q.text, q.when, q.repeat, { ...(q.prio ? { prio: 1 } : {}), ...(q.tag ? { tag: q.tag } : {}) }));
        setText(''); setAdding(null);
    };
    const t0 = noon(today).getTime();
    return (
        <ol className="wl">
            {days.map((d, i) => {
                const h = hijriOf(d, store.offset);
                const holy = holyDaysOf(h, d);
                const fast = fastOn(store, d);
                const order = (x: Task) => PARTS.indexOf(partOf(x.when, times[i])) + (x.when.includes(':') ? 0 : .5);
                const list = [...tasksOn(store, d)].sort((a, b) => ((a.when ? order(a) : 9) - (b.when ? order(b) : 9)));
                const when = (x: Task) => x.when.includes(':') ? x.when : x.when ? PRAYER_NAMES[x.when as Exclude<Part, ''>] : '';
                const rel = Math.round((noon(d).getTime() - t0) / 864e5);
                return (
                    <li key={i} className="wl-day" data-today={rel === 0 || undefined} data-past={rel < 0 || undefined}>
                        <button type="button" className="wl-date" onClick={() => onOpen(d)} aria-label={d.toDateString()}>
                            <small>{KY_WD()[d.getDay()]}</small>
                            <b className="font-display tabular">{d.getDate()}</b>
                            {h && <em className="tabular">{h.day}</em>}
                        </button>
                        <div className="wl-body">
                            {holy.map(x => <p key={x.key} className="wl-holy" data-kind={x.kind}>{x.name()}</p>)}
                            {fast && fast.s !== 'off' && <p className="wl-fast" data-s={fast.s}>{fast.s === 'kept' ? t('орозо ✓') : t('орозо')}</p>}
                            {list.map(x => {
                                const dn = isDone(x, d);
                                return (
                                    <div key={x.id} className="wl-task" data-done={dn || undefined} data-prio={x.prio ? '' : undefined}>
                                        <button type="button" className="wk-tick" onClick={() => save(s => toggleTask(s, x.id, d))} aria-pressed={dn} aria-label={dn ? t('Аткарылды. Белгини алуу') : t('Аткарылды деп белгилөө')}>{dn && <Check className="w-2.5 h-2.5" strokeWidth={3} />}</button>
                                        <span className="wl-text">{x.text}</span>
                                        {when(x) && <i className="wl-when tabular">{when(x)}</i>}
                                    </div>
                                );
                            })}
                            {adding === i ? (
                                <form onSubmit={e => { e.preventDefault(); add(i); }} className="wk-add wl-add">
                                    <input autoFocus value={text} onChange={e => setText(e.target.value)} onBlur={() => add(i)} onKeyDown={e => { if (e.key === 'Escape') { setText(''); setAdding(null); } }} maxLength={300} placeholder={t('Жаңы иш')} aria-label={t('Жаңы иш')} />
                                </form>
                            ) : (
                                <button type="button" className="wl-plus" onClick={() => { setText(''); setAdding(i); }} aria-label={t('Кошуу')}><Plus className="w-3.5 h-3.5" />{rel === 0 && !list.length && <span>{t('Жаңы иш')}</span>}</button>
                            )}
                        </div>
                    </li>
                );
            })}
        </ol>
    );
};
