import React, { useEffect, useState } from 'react';
import { Check, ChevronRight, Pencil, Plus, X } from 'lucide-react';
import { figure, t } from '../i18n';
import { Section } from './AppFrame';
import { go } from './route';
import type { City } from '../utils/prayer';
import { PRAYER_NAMES, clock, prayerTimes } from '../utils/prayer';
import type { Mark, SalahPrayer } from '../utils/salah';
import { FIVE, begun, currentSalah, gaps, markOn, salahDay, setMark } from '../utils/salah';
import type { Task } from './fasting';
import { fastOn, isDone, loadCalendar, saveCalendar, tasksOn, toggleTask } from './fasting';
import { dayKey } from '../utils/zikr';
import { closedNow, prayed, qadaView, withWitr } from '../utils/qada';
import { useQada } from './qadaStore';
import { currentRound, toggleNight } from '../utils/tahajjud';
import { tonightKey, useTahajjud } from './tahajjudStore';
import { loadPractice, tasbihatDone } from './practice';
import { useSalah } from './salahStore';

type Five = Exclude<SalahPrayer, 'witr'>;
const SAID: Record<Exclude<Mark, ''>, () => string> = { j: () => t('жамаат менен'), a: () => t('өзүм окудум'), q: () => t('каза болду'), x: () => t('намаз окулбаган күн') };

/** The prayer a task belongs to: the one it names, or the one its hour falls into. */
const stopOf = (task: Task, times: Record<Five, Date>): Five | null => {
    if (!task.when) return null;
    if (!task.when.includes(':')) return (FIVE as string[]).includes(task.when) ? task.when as Five : null;
    const [h, m] = task.when.split(':').map(Number), at = h * 60 + m;
    return ([...FIVE].reverse().find(p => { const d = times[p as Five]; return at >= d.getHours() * 60 + d.getMinutes(); }) ?? 'fajr') as Five;
};

const Line: React.FC<{ on?: boolean; onCheck?: () => void; label: string; value?: React.ReactNode; onClick?: () => void }> = ({ on, onCheck, label, value, onClick }) => (
    <div className="rd-line" data-done={on || undefined}>
        {onCheck && <button type="button" className="rd-check" onClick={onCheck} aria-pressed={!!on} aria-label={label}><i>{on && <Check strokeWidth={3} />}</i></button>}
        <button type="button" className="rd-go" onClick={onClick ?? onCheck}><span>{label}</span>{value && <small className="tabular">{value}</small>}{onClick && <ChevronRight />}</button>
    </div>
);

/** The road of the day. It goes on from the clock: gold as far as we are, thin after that, and each prayer is a stop with what belongs to its time. */
export const DayRoad: React.FC<{ now: Date; city: City; tahajjud: { from: Date; running: boolean } }> = ({ now, city, tahajjud }) => {
    const [store, update] = useSalah();
    const [qada, updateQada] = useQada();
    const [th, updateTh] = useTahajjud();
    const [cal, setCal] = useState(loadCalendar);
    useEffect(() => {
        const on = () => setCal(loadCalendar());
        window.addEventListener('tdjamaat-calendar', on); window.addEventListener('tdjamaat-cloud', on);
        return () => { window.removeEventListener('tdjamaat-calendar', on); window.removeEventListener('tdjamaat-cloud', on); };
    }, []);
    const day = salahDay(city, now), times = prayerTimes(city, day), cur = currentSalah(city, now) as Five;
    const next = new Date(day); next.setDate(next.getDate() + 1);
    const [picked, setPicked] = useState<{ p: Five; edit: boolean } | null>(null);
    const of = (p: SalahPrayer) => markOn(store, day, p), put = (p: SalahPrayer, m: Mark) => { update(s => setMark(s, day, p, m)); if (p !== 'witr') setPicked(null); };
    const tasks = tasksOn(cal, day), toggle = (id: string) => { const s = toggleTask(loadCalendar(), id, day); saveCalendar(s); setCal(s); };
    const open = gaps(store, day), v = qadaView(qada, now), closed = !!closedNow(city, now);
    const fast = fastOn(cal, day), fasting = fast?.s === 'plan' || fast?.s === 'kept';
    const tonight = tonightKey(now), round = currentRound(th, tonight, cal.offset), joined = round?.status === 'on' ? round : null;
    const night = !!joined && (th.nights.includes(tonight) || joined.grid.some(g => g.key === tonight && g.done));
    const practice = loadPractice();
    const stops: Array<{ k: Five | 'night'; at: Date }> = [...FIVE.map(p => ({ k: p as Five, at: times[p as Five] })), ...(joined ? [{ k: 'night' as const, at: tahajjud.from }] : [])];
    const share = (i: number) => { const a = stops[i].at.getTime(), b = (stops[i + 1]?.at ?? prayerTimes(city, next).fajr).getTime(); return Math.max(0, Math.min(1, (now.getTime() - a) / Math.max(1, b - a))); };

    return (
        <Section eyebrow={t('Бүгүн')} action={<button type="button" className="eyebrow hit" style={{ color: 'var(--gold)' }} onClick={() => go(open.length ? `#/salah/${dayKey(open[0].d)}` : '#/salah')}>{open.length ? t('{0} намаз белгиленген жок', open.length) : t('Күндөлүк')}</button>}>
            <ol className="rd">
                {stops.map((s, i) => {
                    const road = { ['--f' as string]: share(i) } as React.CSSProperties;
                    if (s.k === 'night') return (
                        <li key="night" style={road} data-done={night || undefined} data-now={tahajjud.running || undefined} data-later={now < s.at || undefined}>
                            <div className="rd-head"><time className="tabular">{clock(s.at, city.tz)}</time><i className="rd-dot" />
                                <button type="button" className="rd-name" aria-pressed={night} onClick={() => updateTh(x => toggleNight(x, tonight))}><b className="font-display">{t('Тахажжуд')}</b><small className="tabular">{night ? t('окулду') : ''} {joined!.count} / {joined!.goal}</small></button></div>
                        </li>
                    );
                    const p = s.k, m = of(p), can = begun(city, day, p, now), isNow = p === cur, opened = picked?.p === p, ask = can && ((isNow && !m) || opened);
                    const mine = tasks.filter(x => stopOf(x, times) === p), said = tasbihatDone(practice, p, day);
                    const owed = v.rows.find(r => r.p === p)?.left ?? 0;
                    return (
                        <li key={p} style={road} data-now={(isNow && !(joined && tahajjud.running)) || undefined} data-done={m === 'j' || m === 'a' || undefined} data-m={m || undefined} data-later={!can || undefined}>
                            <div className="rd-head">
                                <time className="tabular">{clock(s.at, city.tz)}</time>
                                <i className="rd-dot" />
                                <button type="button" className="rd-name" disabled={!can} aria-expanded={can ? ask : undefined} onClick={() => setPicked(opened ? null : { p, edit: !!m })}>
                                    <b className="font-display">{PRAYER_NAMES[p]}</b>
                                    <small>{m ? SAID[m]() : p === 'maghrib' && fasting ? t('ифтар') : ''}</small>
                                    {m && <Pencil aria-label={t('Оңдоо')} />}
                                </button>
                            </div>
                            <div className="rd-body">
                                {ask && (
                                    <div className="rd-ask">
                                        <div className="sd-seg" role="radiogroup" aria-label={PRAYER_NAMES[p]}>
                                            <button type="button" role="radio" aria-checked={m === 'j'} data-m="j" onClick={() => put(p, 'j')}>{t('Жамаат менен')}</button>
                                            <button type="button" role="radio" aria-checked={m === 'a'} data-m="a" onClick={() => put(p, 'a')}>{t('Өзүм')}</button>
                                            {(!isNow || (p === 'fajr' && now >= times.sunrise)) && <button type="button" role="radio" aria-checked={m === 'q'} data-m="q" onClick={() => put(p, 'q')}>{t('Каза болду')}</button>}
                                        </div>
                                        {m && <button type="button" className="ch-del" onClick={() => put(p, '')}><X className="w-3.5 h-3.5" />{t('Белгини алуу')}</button>}
                                    </div>
                                )}
                                {p === 'isha' && can && withWitr(qada) && <Line label={t('Витир')} on={of('witr') === 'a'} onCheck={() => put('witr', of('witr') === 'a' ? '' : 'a')} />}
                                {isNow && <Line label={t('Тасбихат')} value={said ? t('окулду') : undefined} onClick={() => go(`#/tasbihat/${p}`)} />}
                                {isNow && <Line label={t('Тасбих')} value="33 · 33 · 34" onClick={() => go('#/zikr/namaz')} />}
                                {isNow && v.left > 0 && (
                                    <div className="rd-line">
                                        <button type="button" className="rd-go" onClick={() => go('#/kaza')}><span>{t('Каза')}</span><small className="tabular">{t('{0} калды', figure(v.left))}</small></button>
                                        {!closed && owed > 0 && <button type="button" className="rd-plus" onClick={() => updateQada(q => prayed(q, p))} aria-label={t('{0} казасын окудум', PRAYER_NAMES[p])}><Plus /></button>}
                                    </div>
                                )}
                                {mine.map(x => <Line key={x.id} label={x.text} on={isDone(x, day)} onCheck={() => toggle(x.id)} value={x.when?.includes(':') ? x.when : undefined} />)}
                            </div>
                        </li>
                    );
                })}
            </ol>
        </Section>
    );
};
