// "Бүгүнкү пландар" on My Day: today's fast and tasks from the calendar,
// ticked right here, with a line to add one and the way to the calendar.
import React, { useEffect, useMemo, useState } from 'react';
import { Check, ChevronRight, Plus } from 'lucide-react';
import { t } from '../i18n';
import { go } from './route';
import { addTask, fastOn, isDone, leftOver, loadCalendar, saveCalendar, setFast, tasksOn, toggleTask } from './fasting';
import type { CalendarStore } from './fasting';
import { hijriOf, sunnahFast } from '../utils/islamicCalendar';

const KIND: Record<string, () => string> = { ramadan: () => t('Рамазан орозосу'), sunnah: () => t('Сүннөт орозо'), nafl: () => t('Нафил орозо'), qaza: () => t('Каза орозо') };

export const TodayPlans: React.FC<{ now: Date }> = ({ now }) => {
    const [store, setStore] = useState(loadCalendar);
    useEffect(() => {
        const on = () => setStore(loadCalendar());
        window.addEventListener('tdjamaat-calendar', on); window.addEventListener('tdjamaat-cloud', on);
        return () => { window.removeEventListener('tdjamaat-calendar', on); window.removeEventListener('tdjamaat-cloud', on); };
    }, []);
    const day = useMemo(() => { const d = new Date(now); d.setHours(12, 0, 0, 0); return d; }, [now]);
    const save = (fn: (s: CalendarStore) => CalendarStore) => { const next = fn(loadCalendar()); saveCalendar(next); setStore(next); };
    const tasks = tasksOn(store, day);
    const fast = fastOn(store, day);
    const sunnah = sunnahFast(day, hijriOf(day, store.offset));
    const left = leftOver(store, day).length;
    const [text, setText] = useState('');
    const done = tasks.filter(x => isDone(x, day)).length;

    // The fast is the first line of the day's list, made like a task: its
    // diamond keeps or plans it, its words open the calendar.
    const fastTick = () => save(st => {
        const f = fastOn(st, day);
        if (!f) return setFast(st, day, 'sunnah', 'plan');
        return setFast(st, day, f.k, f.s === 'kept' ? 'plan' : 'kept');
    });
    const fastState = fast ? (fast.s === 'kept' ? t('кармалды') : fast.s === 'missed' ? t('кармаган жок') : fast.s === 'excused' ? t('себептүү') : fast.s === 'broken' ? t('бузулду') : t('пландалган')) : t('сүннөт');
    const canAdd = text.trim().length > 0;
    const add = () => { if (canAdd) { save(s => addTask(s, day, text)); setText(''); } };

    return (
        <div className="today-plans">
            {(fast || sunnah || tasks.length > 0) && (
                <ul className="cal-tasks">
                    {(fast || sunnah) && (
                        <li className="cal-task-row is-fast" data-done={fast?.s === 'kept' || undefined}>
                            <button className="cal-check" onClick={fastTick} aria-pressed={fast?.s === 'kept'} aria-label={fast?.s === 'kept' ? t('Аткарылды. Белгини алуу') : t('Аткарылды деп белгилөө')}>
                                <i aria-hidden="true">{fast?.s === 'kept' && <Check className="w-3 h-3" strokeWidth={3} />}</i>
                            </button>
                            <button className="cal-task-text" onClick={() => go('#/calendar')}>{fast ? KIND[fast.k]() : t('Бүгүн орозо кармоо сүннөт: {0}', sunnah)}</button>
                            <span className="cal-task-meta">{fastState}</span>
                        </li>
                    )}
                    {tasks.map(x => {
                        const d = isDone(x, day);
                        return (
                            <li key={x.id} className="cal-task-row" data-done={d || undefined}>
                                <button className="cal-check" onClick={() => save(s => toggleTask(s, x.id, day))} aria-pressed={d} aria-label={d ? t('Аткарылды. Белгини алуу') : t('Аткарылды деп белгилөө')}>
                                    <i aria-hidden="true">{d && <Check className="w-3 h-3" strokeWidth={3} />}</i>
                                </button>
                                <span className="cal-task-text" style={{ cursor: 'default' }}>{x.text}</span>
                            </li>
                        );
                    })}
                </ul>
            )}
            <form className="cal-add today-add" onSubmit={e => { e.preventDefault(); add(); }}>
                <span className="cal-add-mark" aria-hidden="true"><Plus className="w-4 h-4" /></span>
                <input value={text} onChange={e => setText(e.target.value)} maxLength={300} enterKeyHint="done" placeholder={tasks.length ? t('Дагы бир иш…') : t('Бүгүн эмне кыласыз?')} aria-label={t('Жаңы иш')} />
                <button type="submit" className="today-add-go" disabled={!canAdd}>{t('Кошуу')}</button>
            </form>
            <button className="today-plans-more" onClick={() => go('#/calendar')}>
                <span>{tasks.length ? t('Бүгүн {0} / {1} аткарылды', done, tasks.length) : t('Календарь: орозо, пландар, майрамдар')}{left > 0 ? ` · ${t('мурунку күндөрдөн {0}', left)}` : ''}</span>
                <ChevronRight className="w-4 h-4" />
            </button>
        </div>
    );
};
