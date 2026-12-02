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

type Part = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha' | '';
const PARTS: Part[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha', ''];
const save = (fn: (s: CalendarStore) => CalendarStore) => { const before = loadCalendar(); const after = fn(before); if (after !== before) saveCalendar(after); };
const noon = (d: Date) => { const x = new Date(d); x.setHours(12, 0, 0, 0); return x; };
const monday = (d: Date) => noon(shift(d, -((d.getDay() + 6) % 7)));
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
    const monthLabel = (dateLocale() ? start.toLocaleDateString(dateLocale()!, { month: 'long', year: 'numeric' }) : `${start.getFullYear()}`) ;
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
            <div className="wk-scroll" ref={scroller}>
                <div className="wk-grid">
                    <span className="wk-corner" />
                    {days.map((d, i) => {
                        const h = hijriOf(d, store.offset);
                        const holy = holyDaysOf(h)[0];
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
        </section>
    );
};
