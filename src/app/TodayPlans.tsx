// "Бүгүнкү пландар" on My Day: the day's fast (only when it is one — a
// sunnah day is an invitation, not a tick), then the tasks in the order of
// the day, the next one marked, a line that understands "бешимден кийин" or
// "14:30", and what was left from earlier days, one tap to bring it here.
import React, { useEffect, useMemo, useState } from 'react';
import { Check, ChevronRight, CornerDownLeft, Flag, Moon, Plus, Undo2 } from 'lucide-react';
import { t } from '../i18n';
import { go } from './route';
import { addTask, fastOn, isDone, leftOver, loadCalendar, moveTask, parseQuickTask, saveCalendar, setFast, tasksOn, toggleTask } from './fasting';
import type { CalendarStore, Task } from './fasting';
import { hijriOf, sunnahFast } from '../utils/islamicCalendar';
import { loadCity } from '../utils/city';
import { PRAYER_NAMES, clock, prayerTimes } from '../utils/prayer';
import { dayKey } from '../utils/zikr';

const KIND: Record<string, () => string> = { ramadan: () => t('Рамазан орозосу'), sunnah: () => t('Сүннөт орозо'), nafl: () => t('Нафил орозо'), qaza: () => t('Каза орозо') };
const AFTER: Record<string, () => string> = { fajr: () => t('Багымдаттан кийин'), dhuhr: () => t('Бешимден кийин'), asr: () => t('Асрдан кийин'), maghrib: () => t('Шамдан кийин'), isha: () => t('Куптандан кийин') };
// "Not today" is kept in the calendar itself (the day marked as not fasted),
// so it follows the account and survives signing in; the key is the old way.
const SKIP_KEY = 'tdjamaat-sunnah-skip';
const skipped = (key: string) => { try { return localStorage.getItem(SKIP_KEY) === key; } catch { return false; } };

export const TodayPlans: React.FC<{ now: Date }> = ({ now }) => {
    const [store, setStore] = useState(loadCalendar);
    const [, bump] = useState(0);
    useEffect(() => {
        const on = () => setStore(loadCalendar());
        window.addEventListener('tdjamaat-calendar', on); window.addEventListener('tdjamaat-cloud', on);
        return () => { window.removeEventListener('tdjamaat-calendar', on); window.removeEventListener('tdjamaat-cloud', on); };
    }, []);
    const day = useMemo(() => { const d = new Date(now); d.setHours(12, 0, 0, 0); return d; }, [now]);
    const key = dayKey(day);
    const save = (fn: (s: CalendarStore) => CalendarStore) => { const next = fn(loadCalendar()); saveCalendar(next); setStore(next); };
    const times = useMemo(() => prayerTimes(loadCity(), now), [now]);
    // A task's moment today, in minutes: its clock time, or its prayer's time.
    const at = (x: Task) => {
        if (!x.when) return 24 * 60 + 1;
        if (x.when.includes(':')) { const [h, m] = x.when.split(':').map(Number); return h * 60 + m; }
        const d = times[x.when as keyof typeof times];
        return d ? d.getHours() * 60 + d.getMinutes() : 24 * 60;
    };
    const tasks = tasksOn(store, day).sort((a, b) => Number(isDone(a, day)) - Number(isDone(b, day)) || (b.prio ?? 0) - (a.prio ?? 0) || at(a) - at(b));
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const nextId = tasks.find(x => !isDone(x, day) && at(x) >= nowMin - 30)?.id ?? tasks.find(x => !isDone(x, day))?.id;
    const fast = fastOn(store, day);
    const sunnah = sunnahFast(day, hijriOf(day, store.offset));
    const left = leftOver(store, day);
    const [text, setText] = useState('');
    const parsed = parseQuickTask(text);
    const done = tasks.filter(x => isDone(x, day)).length;
    // After maghrib the day's fast is over: no invitation for it then; the
    // invitation is for tomorrow, if tomorrow is a sunnah day (the intention
    // is made at night, before suhoor).
    const afterIftar = now.getTime() >= times.maghrib.getTime();
    const tomorrow = useMemo(() => { const d = new Date(day); d.setDate(d.getDate() + 1); return d; }, [day]);
    const tomorrowKey = dayKey(tomorrow);
    const sunnahTomorrow = afterIftar ? sunnahFast(tomorrow, hijriOf(tomorrow, store.offset)) : null;
    const fastTomorrow = afterIftar ? fastOn(store, tomorrow) : null;
    const showInvite = !fast && !!sunnah && !skipped(key) && !afterIftar;
    const showTomorrow = !!sunnahTomorrow && !fastTomorrow && !skipped(tomorrowKey);
    const add = () => {
        if (!parsed.text) return;
        save(s => addTask(s, day, parsed.text, parsed.when, parsed.repeat, { ...(parsed.prio ? { prio: 1 } : {}), ...(parsed.tag ? { tag: parsed.tag } : {}) }));
        setText('');
    };
    const whenLabel = (x: Task) => !x.when ? '' : x.when.includes(':') ? x.when : AFTER[x.when]?.() ?? '';

    return (
        <div className="today-plans tp">
            {/* The fast: an invitation on a sunnah day, a line to confirm on a fasting day. */}
            {showInvite && (
                <div className="tp-invite">
                    <Moon className="w-4 h-4" strokeWidth={1.5} />
                    <span className="flex-1 min-w-0"><b>{t('Бүгүн сүннөт орозо күнү')}</b><small>{sunnah}</small></span>
                    <span className="tp-invite-acts">
                        <button type="button" onClick={() => save(s => setFast(s, day, 'sunnah', 'plan'))}>{t('Кармап жатам')}</button>
                        <button type="button" className="is-quiet" onClick={() => { try { localStorage.setItem(SKIP_KEY, key); } catch { /* not critical */ } save(st => setFast(st, day, 'sunnah', 'off')); bump(n => n + 1); }}>{t('Бүгүн эмес')}</button>
                    </span>
                </div>
            )}
            {showTomorrow && (
                <div className="tp-invite">
                    <Moon className="w-4 h-4" strokeWidth={1.5} />
                    <span className="flex-1 min-w-0"><b>{t('Эртең сүннөт орозо күнү')}</b><small>{sunnahTomorrow}</small></span>
                    <span className="tp-invite-acts">
                        <button type="button" onClick={() => save(s => setFast(s, tomorrow, 'sunnah', 'plan'))}>{t('Ниет кылам')}</button>
                        <button type="button" className="is-quiet" onClick={() => { try { localStorage.setItem(SKIP_KEY, tomorrowKey); } catch { /* not critical */ } bump(n => n + 1); }}>{t('Жок')}</button>
                    </span>
                </div>
            )}
            {afterIftar && fastTomorrow && fastTomorrow.s === 'plan' && (
                <button type="button" className="tp-fast-off" onClick={() => go('#/orozo')}>{t('Эртең орозо, сухур {0} чейин', clock(prayerTimes(loadCity(), tomorrow).fajr, loadCity().tz))}<ChevronRight className="w-3.5 h-3.5" /></button>
            )}
            {fast && (fast.s === 'plan' || fast.s === 'kept') && (
                <div className="tp-fast" data-kept={fast.s === 'kept' || undefined}>
                    <button className="cal-check" onClick={() => save(s => setFast(s, day, fast.k, fast.s === 'kept' ? 'plan' : 'kept'))} aria-pressed={fast.s === 'kept'} aria-label={fast.s === 'kept' ? t('Аткарылды. Белгини алуу') : t('Аткарылды деп белгилөө')}>
                        <i aria-hidden="true">{fast.s === 'kept' && <Check className="w-3 h-3" strokeWidth={3} />}</i>
                    </button>
                    <button type="button" className="flex-1 min-w-0 text-left" onClick={() => go('#/orozo')}>
                        <b>{KIND[fast.k]()}</b>
                        <small>{fast.s === 'kept' ? t('кармалды. Аллах кабыл кылсын') : afterIftar ? t('ифтар өттү · кармаган болсоңуз, белгилеңиз') : t('ифтар {0}', clock(times.maghrib, loadCity().tz))}</small>
                    </button>
                    {fast.s === 'plan' && <button type="button" className="tp-fast-no" onClick={() => save(s => setFast(s, day, fast.k, fast.k === 'ramadan' ? 'missed' : 'off'))}>{fast.k === 'ramadan' ? t('Кармаган жокмун') : t('Жокко чыгаруу')}</button>}
                </div>
            )}
            {fast && (fast.s === 'missed' || fast.s === 'broken' || fast.s === 'excused') && (
                <button type="button" className="tp-fast-off" onClick={() => go('#/orozo')}>
                    {t('Бүгүнкү орозо: {0}', fast.s === 'missed' ? t('кармаган жок') : fast.s === 'broken' ? t('бузулду') : t('себептүү'))}
                    <Undo2 className="w-3.5 h-3.5" />
                </button>
            )}

            {tasks.length > 0 && (
                <div className="tp-head">
                    <span className="tp-bar"><i style={{ width: `${(done / tasks.length) * 100}%` }} /></span>
                    <span className="tp-count tabular">{done === tasks.length ? t('баары аткарылды') : t('{0} / {1} аткарылды', done, tasks.length)}</span>
                </div>
            )}
            {tasks.length > 0 && (
                <ul className="tp-list">
                    {tasks.map(x => {
                        const d = isDone(x, day);
                        const isNext = x.id === nextId;
                        return (
                            <li key={x.id} className="tp-row" data-done={d || undefined} data-next={isNext || undefined} data-tag={x.tag}>
                                <button className="cal-check" onClick={() => save(s => toggleTask(s, x.id, day))} aria-pressed={d} aria-label={d ? t('Аткарылды. Белгини алуу') : t('Аткарылды деп белгилөө')}>
                                    <i aria-hidden="true">{d && <Check className="w-3 h-3" strokeWidth={3} />}</i>
                                </button>
                                <span className="flex-1 min-w-0">
                                    <span className="tp-text">{x.prio ? <Flag className="tp-flag w-3 h-3" /> : null}{x.text}</span>
                                    {(whenLabel(x) || isNext) && <span className="tp-when">{isNext && !d && <em>{t('кийинки')}</em>}{whenLabel(x)}</span>}
                                </span>
                                {x.tag && <span className="tp-dot" aria-hidden="true" />}
                            </li>
                        );
                    })}
                </ul>
            )}

            <form className="cal-add today-add" onSubmit={e => { e.preventDefault(); add(); }}>
                <span className="cal-add-mark" aria-hidden="true"><Plus className="w-4 h-4" /></span>
                <input value={text} onChange={e => setText(e.target.value)} maxLength={300} enterKeyHint="done" placeholder={tasks.length ? t('Дагы бир иш…') : t('мис. Куран 20 бет бешимден кийин')} aria-label={t('Жаңы иш')} />
                {parsed.text && <button type="submit" className="cal-add-go" aria-label={t('Кошуу')}><CornerDownLeft className="w-4 h-4" /></button>}
            </form>
            {text.trim() && (parsed.when || parsed.prio > 0 || parsed.repeat !== 'none') && (
                <p className="tp-read">{[parsed.when ? (parsed.when.includes(':') ? parsed.when : `${PRAYER_NAMES[parsed.when as keyof typeof PRAYER_NAMES]}`) : '', parsed.repeat === 'daily' ? t('күн сайын') : parsed.repeat === 'weekly' ? t('апта сайын') : '', parsed.prio ? t('маанилүү') : ''].filter(Boolean).join(' · ')}</p>
            )}

            {left.length > 0 && (
                <div className="tp-left">
                    <span className="flex-1 min-w-0"><b>{t('{0|аткарылбаган иш|аткарылбаган иш}', left.length)}</b><small>{left.slice(0, 2).map(x => x.text).join(' · ')}{left.length > 2 ? ' …' : ''}</small></span>
                    <button type="button" onClick={() => save(s => left.reduce((acc, x) => moveTask(acc, x.id, day), s))}>{t('Бүгүнгө көчүрүү')}</button>
                </div>
            )}
            <button className="today-plans-more" onClick={() => go('#/calendar')}>
                <span>{t('Күндүн толук планы')}</span>
                <ChevronRight className="w-4 h-4" />
            </button>
        </div>
    );
};
