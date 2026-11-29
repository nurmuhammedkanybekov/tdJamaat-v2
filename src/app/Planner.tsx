// The day planner: a day as the prayers divide it. Each task sits in its part
// of the day (before Fajr, Fajr–Dhuhr, … after Isha), the part we are in now
// is marked, and a typed line is read for its time, importance, kind and
// repeat ("Куран 20 бет бешимден кийин !"). A task can be marked important,
// given a kind (ibadah, family, work, study, health), and a line of detail.
import React, { useMemo, useState } from 'react';
import { Check, CornerDownLeft, Flag, Plus, Repeat as RepeatIcon, SlidersHorizontal, Trash2, AlignLeft } from 'lucide-react';
import { t } from '../i18n';
import type { CalendarStore, Repeat, Task, TaskTag, When } from './fasting';
import { addTask, editTask, isDone, loadCalendar, moveTask, parseQuickTask, removeTask, saveCalendar, tasksOn, toggleTask } from './fasting';
import { TASK_TAGS } from '../utils/calendarStore';
import { loadCity } from '../utils/city';
import { PRAYER_NAMES, clock, prayerTimes } from '../utils/prayer';
import { shift } from '../utils/islamicCalendar';

const save = (fn: (s: CalendarStore) => CalendarStore) => { const before = loadCalendar(); const after = fn(before); if (after !== before) saveCalendar(after); };

const TAG_NAME: Record<TaskTag, () => string> = {
    ibadah: () => t('Ибадат'), family: () => t('Үй-бүлө'), work: () => t('Иш'), study: () => t('Окуу'), health: () => t('Ден соолук'), other: () => t('Башка')
};
const WHEN_NAME: Record<string, () => string> = {
    fajr: () => t('Багымдаттан кийин'), dhuhr: () => t('Бешимден кийин'), asr: () => t('Асрдан кийин'), maghrib: () => t('Шамдан кийин'), isha: () => t('Куптандан кийин')
};
const REPEAT_NAME: Record<Repeat, () => string> = {
    none: () => t('Бир жолу'), daily: () => t('Күн сайын'), weekly: () => t('Апта сайын'), monthly: () => t('Ай сайын')
};

type Part = 'night' | 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha' | 'any';
const PARTS: Part[] = ['night', 'fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'any'];

/** The part of the day a task belongs to: its prayer, or where its clock time falls. */
const partOf = (w: When, times: Record<string, Date>): Part => {
    if (!w) return 'any';
    if (w in WHEN_NAME) return w as Part;
    const [h, m] = w.split(':').map(Number);
    const at = h * 60 + m;
    const mins = (k: string) => times[k].getHours() * 60 + times[k].getMinutes();
    return at < mins('fajr') ? 'night' : at < mins('dhuhr') ? 'fajr' : at < mins('asr') ? 'dhuhr' : at < mins('maghrib') ? 'asr' : at < mins('isha') ? 'maghrib' : 'isha';
};

export const Planner: React.FC<{ store: CalendarStore; day: Date; today: Date }> = ({ store, day, today }) => {
    const city = loadCity();
    const times = useMemo(() => prayerTimes(city, day) as unknown as Record<string, Date>, [city, day]);
    const list = tasksOn(store, day);
    const done = list.filter(x => isDone(x, day)).length;
    const [text, setText] = useState('');
    const [tag, setTag] = useState<TaskTag | ''>('');
    const [filter, setFilter] = useState<TaskTag | ''>('');
    const parsed = parseQuickTask(text);
    const isToday = day.toDateString() === today.toDateString();
    const nowPart: Part | null = isToday ? partOf(`${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}` as When, times) : null;
    const add = () => {
        if (!parsed.text) return;
        save(s => addTask(s, day, parsed.text, parsed.when, parsed.repeat, { ...(parsed.prio ? { prio: 1 } : {}), ...(parsed.tag || tag ? { tag: (parsed.tag ?? tag) as TaskTag } : {}) }));
        setText('');
    };
    const shown = list.filter(x => !filter || x.tag === filter);
    const byPart = PARTS.map(p => ({ p, items: shown.filter(x => partOf(x.when, times) === p).sort((a, b) => (b.prio ?? 0) - (a.prio ?? 0)) }));
    const partLabel = (p: Part) => p === 'night' ? t('Багымдатка чейин') : p === 'any' ? t('Убакытсыз') : p === 'isha' ? t('Куптандан кийин') : `${PRAYER_NAMES[p]} – ${PRAYER_NAMES[p === 'fajr' ? 'dhuhr' : p === 'dhuhr' ? 'asr' : p === 'asr' ? 'maghrib' : 'isha']}`;
    const pct = list.length ? done / list.length : 0;

    return (
        <div className="cal-block planner">
            <div className="planner-head">
                <span className="planner-ring" style={{ ['--p' as string]: `${pct * 360}deg` }} aria-hidden="true"><b className="tabular">{list.length ? `${done}/${list.length}` : '0'}</b></span>
                <span className="min-w-0 flex-1">
                    <span className="cal-block-h" style={{ margin: 0 }}>{t('Күндүн планы')}</span>
                    <span className="planner-sub">{list.length === 0 ? t('Бүгүнкү иштериңизди намаз убактылары боюнча жазыңыз') : done === list.length ? t('Баары аткарылды. Машаллах!') : t('{0} иш калды', list.length - done)}</span>
                </span>
            </div>

            {/* One line: the planner reads the prayer, a clock time, "!" and #kind from it. */}
            <form className="cal-add planner-add" onSubmit={e => { e.preventDefault(); add(); }}>
                <span className="cal-add-mark" aria-hidden="true"><Plus className="w-4 h-4" /></span>
                <input value={text} onChange={e => setText(e.target.value)} maxLength={300} placeholder={t('мис. Куран 20 бет бешимден кийин !')} aria-label={t('Жаңы иш')} />
                {text.trim() && <button type="submit" className="cal-add-go" aria-label={t('Кошуу')}><CornerDownLeft className="w-4 h-4" /></button>}
            </form>
            {text.trim() && (
                <div className="planner-read" aria-live="polite">
                    <span className="planner-chip">{parsed.when ? (WHEN_NAME[parsed.when]?.() ?? parsed.when) : t('убакытсыз')}</span>
                    {parsed.repeat !== 'none' && <span className="planner-chip"><RepeatIcon className="w-3 h-3" />{REPEAT_NAME[parsed.repeat]()}</span>}
                    {parsed.prio > 0 && <span className="planner-chip is-prio"><Flag className="w-3 h-3" />{t('маанилүү')}</span>}
                    {(parsed.tag || tag) && <span className="planner-chip" data-tag={parsed.tag ?? tag}><i />{TAG_NAME[(parsed.tag ?? tag) as TaskTag]()}</span>}
                </div>
            )}
            <div className="planner-tags" role="radiogroup" aria-label={t('Түрү')}>
                {TASK_TAGS.map(k => <button key={k} type="button" role="radio" aria-checked={tag === k} data-tag={k} data-on={tag === k || undefined} onClick={() => setTag(tag === k ? '' : k)}><i />{TAG_NAME[k]()}</button>)}
            </div>
            <p className="planner-hint">{t('Кеңеш: «бешимден кийин», «14:30», «!» (маанилүү), «#үй-бүлө», «ар күнү» деп жазсаңыз, планер өзү түшүнөт.')}</p>

            {list.length > 0 && TASK_TAGS.some(k => list.some(x => x.tag === k)) && (
                <div className="planner-filter">
                    <button type="button" data-on={!filter || undefined} onClick={() => setFilter('')}>{t('Баары')}</button>
                    {TASK_TAGS.filter(k => list.some(x => x.tag === k)).map(k => <button key={k} type="button" data-tag={k} data-on={filter === k || undefined} onClick={() => setFilter(filter === k ? '' : k)}><i />{TAG_NAME[k]()}</button>)}
                </div>
            )}

            {byPart.filter(g => g.items.length > 0 || g.p === nowPart).map(g => (
                <section key={g.p} className="planner-part" data-now={g.p === nowPart || undefined}>
                    <div className="planner-part-h">
                        <span>{partLabel(g.p)}</span>
                        {g.p !== 'any' && g.p !== 'night' && <b className="tabular">{clock(times[g.p], city.tz)}</b>}
                        {g.p === nowPart && <em>{t('азыр')}</em>}
                    </div>
                    {g.items.length === 0 ? <p className="planner-empty">{t('Бул убакытка иш жок')}</p> : (
                        <ul className="cal-tasks">{g.items.map(x => <PlanTask key={x.id} task={x} day={day} />)}</ul>
                    )}
                </section>
            ))}
        </div>
    );
};

const PlanTask: React.FC<{ task: Task; day: Date }> = ({ task, day }) => {
    const done = isDone(task, day);
    const [editing, setEditing] = useState(false);
    const [text, setText] = useState(task.text);
    const [opts, setOpts] = useState(false);
    const [memo, setMemo] = useState(task.memo ?? '');
    const isClock = task.when.includes(':');
    const finish = () => { setEditing(false); if (text.trim() !== task.text) save(s => editTask(s, task.id, { text })); };
    return (
        <li className="cal-task-row plan-task" data-done={done || undefined} data-prio={task.prio ? '' : undefined}>
            <button className="cal-check" onClick={() => save(s => toggleTask(s, task.id, day))} aria-pressed={done} aria-label={done ? t('Аткарылды. Белгини алуу') : t('Аткарылды деп белгилөө')}>
                <i aria-hidden="true">{done && <Check className="w-3 h-3" strokeWidth={3} />}</i>
            </button>
            <div className="min-w-0 flex-1">
                {editing ? (
                    <input autoFocus value={text} onChange={e => setText(e.target.value)} onBlur={finish} onKeyDown={e => { if (e.key === 'Enter') finish(); if (e.key === 'Escape') { setText(task.text); setEditing(false); } }} className="cal-task-edit" maxLength={300} aria-label={t('Ишти өзгөртүү')} />
                ) : (
                    <button className="cal-task-text" onClick={() => setEditing(true)} title={t('Өзгөртүү')}>{task.prio ? <Flag className="plan-flag w-3.5 h-3.5" /> : null}{task.text}</button>
                )}
                <span className="cal-task-meta">
                    {task.tag && <span className="plan-tag" data-tag={task.tag}><i />{TAG_NAME[task.tag]()}</span>}
                    {isClock && <span className="tabular">{task.when}</span>}
                    {task.repeat !== 'none' && <span><RepeatIcon className="w-3 h-3 inline" /> {REPEAT_NAME[task.repeat]()}</span>}
                    {task.memo && !opts && <span><AlignLeft className="w-3 h-3 inline" /></span>}
                </span>
                {task.memo && !opts && <p className="plan-memo">{task.memo}</p>}
                {opts && (
                    <div className="plan-opts">
                        <div className="planner-tags" role="radiogroup" aria-label={t('Түрү')}>
                            {TASK_TAGS.map(k => <button key={k} type="button" role="radio" aria-checked={task.tag === k} data-tag={k} data-on={task.tag === k || undefined} onClick={() => save(s => editTask(s, task.id, { tag: task.tag === k ? undefined : k }))}><i />{TAG_NAME[k]()}</button>)}
                        </div>
                        <div className="cal-add-opts cal-task-opts">
                            <label><span className="sr-only">{t('Качан')}</span>
                                <select value={isClock ? 'clock' : task.when} onChange={e => { const v = e.target.value; save(s => editTask(s, task.id, { when: (v === 'clock' ? '12:00' : v) as When })); }}>
                                    <option value="">{t('Убакытсыз')}</option>
                                    {Object.keys(WHEN_NAME).map(k => <option key={k} value={k}>{WHEN_NAME[k]()}</option>)}
                                    <option value="clock">{t('Саатын коюу')}</option>
                                </select>
                            </label>
                            {isClock && <input type="time" value={task.when} onChange={e => e.target.value && save(s => editTask(s, task.id, { when: e.target.value as When }))} aria-label={t('Саат')} />}
                            <label><span className="sr-only">{t('Кайталоо')}</span>
                                <select value={task.repeat} onChange={e => save(s => editTask(s, task.id, { repeat: e.target.value as Repeat }))}>
                                    {(Object.keys(REPEAT_NAME) as Repeat[]).map(k => <option key={k} value={k}>{REPEAT_NAME[k]()}</option>)}
                                </select>
                            </label>
                            <button type="button" data-on={task.prio ? '' : undefined} onClick={() => save(s => editTask(s, task.id, { prio: task.prio ? 0 : 1 }))}><Flag className="w-3.5 h-3.5" />{task.prio ? t('Маанилүү эмес') : t('Маанилүү')}</button>
                            {task.repeat === 'none' && <button type="button" onClick={() => { save(s => moveTask(s, task.id, shift(day, 1))); setOpts(false); }}>{t('Эртеңге жылдыруу')}</button>}
                            <button type="button" className="is-danger" onClick={() => save(s => removeTask(s, task.id, day))}><Trash2 className="w-3.5 h-3.5" />{task.repeat === 'none' ? t('Өчүрүү') : t('Ушул күндөн баштап токтотуу')}</button>
                        </div>
                        <textarea className="plan-memo-edit" value={memo} onChange={e => setMemo(e.target.value)} onBlur={() => memo !== (task.memo ?? '') && save(s => editTask(s, task.id, { memo }))} rows={2} maxLength={600} placeholder={t('Кошумча маалымат (милдеттүү эмес)')} aria-label={t('Кошумча маалымат')} />
                    </div>
                )}
            </div>
            <button className="cal-task-x" onClick={() => setOpts(v => !v)} aria-expanded={opts} aria-label={t('Ишти өзгөртүү')} title={t('Ишти өзгөртүү')} data-on={opts || undefined}><SlidersHorizontal className="w-4 h-4" /></button>
        </li>
    );
};
