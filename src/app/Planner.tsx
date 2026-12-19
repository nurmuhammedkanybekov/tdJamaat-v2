// The day planner, drawn like a calendar's day view: a gutter of the
// prayers down the left with their times, the tasks as blocks beside them,
// a line where "now" is. One line adds a task (it reads "бешимден кийин",
// "14:30", "!" and "#үй-бүлө"); a tap on a block opens it to edit.
import React, { useMemo, useState } from 'react';
import { AlignLeft, ArrowRight, Check, CornerDownLeft, Flag, Plus, Repeat as RepeatIcon, Trash2 } from 'lucide-react';
import { t } from '../i18n';
import type { CalendarStore, Repeat, Task, TaskTag, When } from './fasting';
import { addTask, editTask, isDone, loadCalendar, moveTask, parseQuickTask, removeTask, saveCalendar, tasksOn, toggleTask } from './fasting';
import { TASK_TAGS } from '../utils/calendarStore';
import { loadCity } from '../utils/city';
import { PRAYER_NAMES, clock, prayerTimes } from '../utils/prayer';
import { shift } from '../utils/islamicCalendar';
import { Sheet } from '../components/ui';

const save = (fn: (s: CalendarStore) => CalendarStore) => { const before = loadCalendar(); const after = fn(before); if (after !== before) saveCalendar(after); };

const TAG_NAME: Record<TaskTag, () => string> = {
    ibadah: () => t('Ибадат'), family: () => t('Үй-бүлө'), work: () => t('Иш'), study: () => t('Окуу'), health: () => t('Ден соолук'), other: () => t('Башка')
};
const REPEAT_NAME: Record<Repeat, () => string> = {
    none: () => t('Бир жолу'), daily: () => t('Күн сайын'), weekly: () => t('Апта сайын'), monthly: () => t('Ай сайын')
};

type Part = 'night' | 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha' | 'any';
const PARTS: Part[] = ['night', 'fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'any'];
const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;

/** The part of the day a task belongs to: its prayer, or where its clock time falls. */
const partOf = (w: When, times: Record<string, Date>): Part => {
    if (!w) return 'any';
    if (!w.includes(':')) return w as Part;
    const [h, m] = w.split(':').map(Number);
    const at = h * 60 + m;
    const mins = (k: string) => times[k].getHours() * 60 + times[k].getMinutes();
    return at < mins('fajr') ? 'night' : at < mins('dhuhr') ? 'fajr' : at < mins('asr') ? 'dhuhr' : at < mins('maghrib') ? 'asr' : at < mins('isha') ? 'maghrib' : 'isha';
};
const minutes = (w: When, times: Record<string, Date>) => {
    if (!w) return 9999;
    if (w.includes(':')) { const [h, m] = w.split(':').map(Number); return h * 60 + m; }
    return times[w].getHours() * 60 + times[w].getMinutes();
};

export const Planner: React.FC<{ store: CalendarStore; day: Date; today: Date }> = ({ store, day, today }) => {
    const city = loadCity();
    const times = useMemo(() => prayerTimes(city, day) as unknown as Record<string, Date>, [city, day]);
    const list = tasksOn(store, day);
    const done = list.filter(x => isDone(x, day)).length;
    const [text, setText] = useState('');
    const [editing, setEditing] = useState<string | null>(null);
    const parsed = parseQuickTask(text);
    const isToday = day.toDateString() === today.toDateString();
    const now = new Date();
    const nowPart: Part | null = isToday ? partOf(`${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}` as When, times) : null;
    const add = () => {
        if (!parsed.text) return;
        save(s => addTask(s, day, parsed.text, parsed.when, parsed.repeat, { ...(parsed.prio ? { prio: 1 } : {}), ...(parsed.tag ? { tag: parsed.tag } : {}) }));
        setText('');
    };
    const groups = PARTS.map(p => ({ p, items: list.filter(x => partOf(x.when, times) === p).sort((a, b) => (b.prio ?? 0) - (a.prio ?? 0) || minutes(a.when, times) - minutes(b.when, times)) }));
    const pct = list.length ? done / list.length : 0;
    const open = list.find(x => x.id === editing) ?? null;

    return (
        <div className="cal-block pl">
            <div className="pl-head">
                {list.length > 0 && <span className="planner-ring" style={{ ['--p' as string]: `${pct * 360}deg` }} aria-hidden="true"><b className="tabular">{done}/{list.length}</b></span>}
                <span className="min-w-0 flex-1">
                    <span className="pl-title font-display">{t('Күндүн планы')}</span>
                    <span className="planner-sub">{list.length === 0 ? t('Бүгүнкү иштериңизди намаз убактылары боюнча жазыңыз') : done === list.length ? t('Баары аткарылды. Машаллах!') : t('{0} иш калды', list.length - done)}</span>
                </span>
            </div>

            <form className="pl-add" onSubmit={e => { e.preventDefault(); add(); }}>
                <Plus className="w-4 h-4 flex-shrink-0" />
                <input value={text} onChange={e => setText(e.target.value)} maxLength={300} placeholder={t('мис. Куран 20 бет бешимден кийин')} aria-label={t('Жаңы иш')} />
                {parsed.text && <button type="submit" aria-label={t('Кошуу')}><CornerDownLeft className="w-4 h-4" /></button>}
            </form>
            {text.trim() && (
                <p className="pl-read">
                    {parsed.when ? (parsed.when.includes(':') ? parsed.when : PRAYER_NAMES[parsed.when as keyof typeof PRAYER_NAMES]) : t('убакытсыз')}
                    {parsed.repeat !== 'none' && ` · ${REPEAT_NAME[parsed.repeat]()}`}
                    {parsed.prio > 0 && ` · ${t('маанилүү')}`}
                    {parsed.tag && ` · ${TAG_NAME[parsed.tag]()}`}
                </p>
            )}

            {/* The day as a timeline: the prayers in the gutter, the tasks beside them. */}
            {list.length > 0 && <div className="pl-line">
                {groups.map(({ p, items }) => {
                    // Only the times that hold something: an empty day is not a grid of empty rows.
                    if (items.length === 0) return null;
                    return (
                        <div key={p} className="pl-slot" data-now={p === nowPart || undefined} data-empty={items.length === 0 || undefined}>
                            <div className="pl-gutter" data-any={p === 'any' || undefined}>
                                <b>{p === 'night' ? t('Түн') : p === 'any' ? t('Убакытсыз') : PRAYER_NAMES[p]}</b>
                                {p !== 'night' && p !== 'any' && <small className="tabular">{clock(times[p], city.tz)}</small>}
                            </div>
                            <div className="pl-col">
                                {p === nowPart && <span className="pl-now" aria-hidden="true"><i />{t('азыр')}</span>}
                                {items.map(x => {
                                    const dn = isDone(x, day);
                                    return (
                                        <div key={x.id} className="pl-block" data-tag={x.tag} data-done={dn || undefined} data-prio={x.prio ? '' : undefined}>
                                            <button type="button" className="pl-tick" onClick={() => save(s => toggleTask(s, x.id, day))} aria-pressed={dn} aria-label={dn ? t('Аткарылды. Белгини алуу') : t('Аткарылды деп белгилөө')}>{dn && <Check className="w-3 h-3" strokeWidth={3} />}</button>
                                            <button type="button" className="pl-body" onClick={() => setEditing(x.id)}>
                                                <span className="pl-text">{x.prio ? <Flag className="pl-flag w-3 h-3" /> : null}{x.text}</span>
                                                <span className="pl-meta">
                                                    {x.when.includes(':') && <span className="tabular">{x.when}</span>}
                                                    {x.repeat !== 'none' && <span><RepeatIcon className="w-3 h-3" />{REPEAT_NAME[x.repeat]()}</span>}
                                                    {x.tag && <span>{TAG_NAME[x.tag]()}</span>}
                                                    {x.memo && <span><AlignLeft className="w-3 h-3" /></span>}
                                                </span>
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    );
                })}
            </div>}
            {open && <TaskSheet task={open} day={day} times={times} tz={city.tz} onClose={() => setEditing(null)} />}
        </div>
    );
};

/** One task, opened: its words, its time (a prayer or a clock), repeat,
 *  colour, importance and a note; then move it or let it go. */
const TaskSheet: React.FC<{ task: Task; day: Date; times: Record<string, Date>; tz: string; onClose: () => void }> = ({ task, day, times, tz, onClose }) => {
    const [text, setText] = useState(task.text);
    const [memo, setMemo] = useState(task.memo ?? '');
    const isClock = task.when.includes(':');
    const put = (change: Parameters<typeof editTask>[2]) => save(s => editTask(s, task.id, change));
    const close = () => { const ch: Parameters<typeof editTask>[2] = {}; if (text.trim() && text.trim() !== task.text) ch.text = text; if (memo !== (task.memo ?? '')) ch.memo = memo; if (Object.keys(ch).length) put(ch); onClose(); };
    return (
        <Sheet title={t('Иш')} onClose={close} width="30rem">
            <div className="ts px-5 sm:px-7 py-5">
                <input className="ts-title font-display" value={text} onChange={e => setText(e.target.value)} maxLength={300} aria-label={t('Ишти өзгөртүү')} />
                <div className="ts-sec">
                    <span className="eyebrow">{t('Качан')}</span>
                    <div className="ts-chips">
                        <button type="button" data-on={!task.when || undefined} onClick={() => put({ when: '' })}>{t('Убакытсыз')}</button>
                        {PRAYERS.map(k => <button key={k} type="button" data-on={task.when === k || undefined} onClick={() => put({ when: k })}>{PRAYER_NAMES[k]}<small className="tabular">{clock(times[k], tz)}</small></button>)}
                        <label className="ts-time" data-on={isClock || undefined}>
                            <span>{t('Саат')}</span>
                            <input type="time" value={isClock ? task.when : ''} onChange={e => e.target.value && put({ when: e.target.value as When })} aria-label={t('Саат')} />
                        </label>
                    </div>
                </div>
                <div className="ts-sec">
                    <span className="eyebrow">{t('Кайталоо')}</span>
                    <div className="ts-chips">
                        {(Object.keys(REPEAT_NAME) as Repeat[]).map(k => <button key={k} type="button" data-on={task.repeat === k || undefined} onClick={() => put({ repeat: k })}>{REPEAT_NAME[k]()}</button>)}
                    </div>
                </div>
                <div className="ts-sec">
                    <span className="eyebrow">{t('Түрү')}</span>
                    <div className="ts-tags">
                        {TASK_TAGS.map(k => <button key={k} type="button" data-tag={k} data-on={task.tag === k || undefined} onClick={() => put({ tag: task.tag === k ? undefined : k })}><i />{TAG_NAME[k]()}</button>)}
                    </div>
                </div>
                <button type="button" className="ts-prio" data-on={task.prio ? '' : undefined} onClick={() => put({ prio: task.prio ? 0 : 1 })}><Flag className="w-4 h-4" />{task.prio ? t('Маанилүү') : t('Маанилүү деп белгилөө')}</button>
                <textarea className="ts-memo" value={memo} onChange={e => setMemo(e.target.value)} rows={3} maxLength={600} placeholder={t('Кошумча маалымат (милдеттүү эмес)')} aria-label={t('Кошумча маалымат')} />
                <div className="ts-acts">
                    {task.repeat === 'none' && <button type="button" onClick={() => { save(s => moveTask(s, task.id, shift(day, 1))); onClose(); }}><ArrowRight className="w-4 h-4" />{t('Эртеңге жылдыруу')}</button>}
                    <button type="button" className="is-danger" onClick={() => { save(s => removeTask(s, task.id, day)); onClose(); }}><Trash2 className="w-4 h-4" />{task.repeat === 'none' ? t('Өчүрүү') : t('Ушул күндөн баштап токтотуу')}</button>
                    <button type="button" className="is-main" onClick={close}><Check className="w-4 h-4" />{t('Даяр')}</button>
                </div>
            </div>
        </Sheet>
    );
};
