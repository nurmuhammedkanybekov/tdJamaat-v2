import React, { memo, useMemo, useState } from 'react';
import { CalendarDays, ChartNoAxesColumn, ChevronLeft, ChevronRight, Clock3, History, Minus, Plus } from 'lucide-react';
import { dateLocale, t } from '../i18n';
import { Part } from './DayParts';
import type { CalendarStore, FastState } from './fasting';
import { fastOn, loadCalendar, plannedQaza, qazaDays, qazaLedger, saveCalendar, setFast, tapDay } from './fasting';
import { daysBetween, hijriOf, noFast, ramadanDays, shift, sunnahFast } from '../utils/islamicCalendar';
import { HIJRI_MONTHS } from '../utils/hijri';
import type { City } from '../utils/prayer';
import { clock, prayerTimes } from '../utils/prayer';
import { dayKey } from '../utils/zikr';

const save = (f: (s: CalendarStore) => CalendarStore) => { const was = loadCalendar(), next = f(was); if (next !== was) saveCalendar(next); };
const KY_MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const monthName = (d: Date) => { const x = dateLocale() ? d.toLocaleDateString(dateLocale()!, { month: 'long' }) : KY_MONTHS[d.getMonth()]; return `${x.charAt(0).toUpperCase()}${x.slice(1)} ${d.getFullYear()}`; };
const shortDay = (d: Date) => (dateLocale() ? d.toLocaleDateString(dateLocale()!, { day: 'numeric', month: 'short' }).replace('.', '') : `${d.getDate()}-${KY_MONTHS[d.getMonth()].slice(0, 3)}`);
const WEEK = () => [t('Дш'), t('Шш'), t('Шр'), t('Бш'), t('Жм'), t('Иш'), t('Жк')];
const STATE: Record<FastState, () => string> = { plan: () => t('пландалган'), kept: () => t('кармалды'), missed: () => t('кармаган жок'), excused: () => t('себептүү'), broken: () => t('бузулду'), off: () => '' };

/** The month of fasts. One tap marks a past day as kept or a coming day as planned. */
export const FastMonth = memo<{ store: CalendarStore; today: Date }>(({ store, today }) => {
    const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1, 12));
    const [qaza, setQaza] = useState(false);
    const left = qazaLedger(store).left;
    const cells = useMemo(() => {
        const lead = (month.getDay() + 6) % 7, days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
        return [...Array.from({ length: lead }, () => null), ...Array.from({ length: days }, (_, i) => { const d = new Date(month.getFullYear(), month.getMonth(), i + 1, 12), h = hijriOf(d, store.offset); return { d, h, no: noFast(h), sunnah: sunnahFast(d, h) }; })];
    }, [month, store.offset]);
    const spans = [...new Set(cells.filter(c => c?.h).map(c => HIJRI_MONTHS[c!.h!.month - 1]))].join(' – ');
    const go = (n: number) => setMonth(m => new Date(m.getFullYear(), m.getMonth() + n, 1, 12));
    const now = dayKey(today), asQaza = qaza && (left > 0 || plannedQaza(store, today) > 0);
    return (
        <Part icon={CalendarDays} title={t('Орозо күндөрү')}>
            <div className="fm-head">
                <button type="button" onClick={() => go(-1)} aria-label={t('Мурунку ай')}><ChevronLeft className="w-5 h-5" /></button>
                <span aria-live="polite"><b className="font-display">{monthName(month)}</b><small>{spans}</small></span>
                <button type="button" onClick={() => go(1)} aria-label={t('Кийинки ай')}><ChevronRight className="w-5 h-5" /></button>
            </div>
            {left > 0 && (
                <div className="fm-kind" role="radiogroup" aria-label={t('Кайсы орозо')}>
                    <button type="button" role="radio" aria-checked={!asQaza} data-on={!asQaza || undefined} onClick={() => setQaza(false)}>{t('Сүннөт же нафил')}</button>
                    <button type="button" role="radio" aria-checked={asQaza} data-on={asQaza || undefined} onClick={() => setQaza(true)}>{t('Каза')}</button>
                </div>
            )}
            <div className="fm-grid">
                {WEEK().map(w => <small key={w} aria-hidden="true">{w}</small>)}
                {cells.map((c, i) => {
                    if (!c) return <span key={`e${i}`} />;
                    const f = fastOn(store, c.d), key = dayKey(c.d);
                    return (
                        <button key={key} type="button" disabled={c.no && !f} data-state={f?.s} data-kind={f?.k} data-sunnah={c.sunnah ? '' : undefined} data-ram={c.h?.month === 9 || undefined} data-past={key < now || undefined} aria-current={key === now ? 'date' : undefined}
                            aria-label={[shortDay(c.d), c.sunnah, f ? STATE[f.s]() : ''].filter(Boolean).join(', ')} onClick={() => save(s => tapDay(s, c.d, today, asQaza))}>
                            <b className="font-display tabular">{c.d.getDate()}</b><em className="tabular">{c.h?.day ?? ''}</em>
                        </button>
                    );
                })}
            </div>
            <p className="fm-key"><span data-k="kept">{t('кармалды')}</span><span data-k="plan">{t('пландалган')}</span><span data-k="qaza">{t('каза')}</span><span data-k="sunnah">{t('сүннөт күн')}</span></p>
            {!Object.keys(store.fasts).length && <p className="qd-help">{t('Өткөн күндү бассаңыз кармалды деп, алдыдагысын бассаңыз пландалган деп белгиленет.')}</p>}
        </Part>
    );
});
FastMonth.displayName = 'FastMonth';

export const FastQaza = memo<{ store: CalendarStore; today: Date }>(({ store, today }) => {
    const l = qazaLedger(store), planned = plannedQaza(store, today);
    const days = useMemo(() => qazaDays(store, today), [store, today]);
    const [last, setLast] = useState<Date[]>([]);
    const ramadan = useMemo(() => ramadanDays(today, store.offset)[0], [today, store.offset]);
    const until = ramadan ? daysBetween(today, ramadan) : 0;
    const perWeek = until >= 7 ? Math.ceil(l.left / Math.floor(until / 7)) : 0;
    const undo = last.filter(d => { const f = fastOn(store, d); return f?.k === 'qaza' && f.s === 'plan'; });
    const pct = l.owed ? Math.min(100, (l.madeUp / l.owed) * 100) : 0;
    const from = [l.missed > 0 && t('Рамазандан {0}', l.missed), l.broken > 0 && t('бузулган нафилден {0}', l.broken)].filter(Boolean).join(', ');
    const put = (n: number) => save(s => ({ ...s, qazaOwed: Math.max(0, Math.min(9999, n)) }));
    return (
        <Part icon={History} title={t('Каза орозолор')}>
            {l.owed > 0 ? (<>
                <div className="fq-top">
                    <b className="font-display tabular" data-none={!l.left || undefined}>{l.left}</b>
                    <span>{l.left ? t('калды') : t('Каза калган жок')}<small>{[l.madeUp > 0 && t('{0} өтөлдү', l.madeUp), planned > 0 && t('{0} пландалган', planned)].filter(Boolean).join(' · ')}</small></span>
                </div>
                {l.owed <= 60 ? <div className="fq-beads" aria-hidden="true">{Array.from({ length: l.owed }, (_, i) => <svg key={i} viewBox="0 0 20 20" data-s={i < l.madeUp ? 'done' : i < l.madeUp + planned ? 'plan' : undefined}><path d="M13.5 2.2A8.3 8.3 0 1 0 13.5 17.8A9.6 9.6 0 0 1 13.5 2.2Z" /></svg>)}</div>
                    : <div className="qd-bar is-wide" aria-hidden="true"><i style={{ width: `${pct}%` }} /><b style={{ left: `${pct}%` }} /></div>}
                {l.left > 0 && perWeek > 0 && perWeek <= 6 && <p className="qd-line">{t('Рамазанга чейин {0} күн бар. Аптасына {1} күн кармасаңыз үлгүрөсүз.', until, perWeek)}</p>}
                {undo.length > 0 ? (
                    <p className="fq-done"><span>{t('Пландалды')} {undo.map(shortDay).join(', ')}</span><button type="button" onClick={() => { save(s => undo.reduce((x, d) => setFast(x, d, 'qaza', 'off'), s)); setLast([]); }}>{t('Кайтаруу')}</button></p>
                ) : days.length > 0 && (
                    <button type="button" className="fq-plan" onClick={() => { save(s => days.reduce((x, d) => setFast(x, d, 'qaza', 'plan'), s)); setLast(days); }}>{t('Дүйшөмбү менен бейшембиге пландоо')}<small>{days.slice(0, 4).map(shortDay).join(', ')}{days.length > 4 ? '…' : ''}</small></button>
                )}
            </>) : <p className="qd-line">{t('Каза карызыңыз жок. Мурунку жылдардан калса, төмөндө жазыңыз.')}</p>}
            <div className="qd-field fq-earlier">
                <span className="qd-field-l">{t('Мурунку жылдардан')}<small>{from ? t('Ушул жерде белгиленгендери өзү кошулат, {0}.', from) : t('Ушул жерде белгилене элек күндөр')}</small></span>
                <span className="qd-step">
                    <button type="button" onClick={() => put(l.earlier - 1)} disabled={!l.earlier} aria-label={t('Азайтуу')}><Minus className="w-4 h-4" /></button>
                    <input className="font-display tabular" inputMode="numeric" value={l.earlier || ''} placeholder="0" onFocus={e => e.target.select()} onChange={e => put(Number(e.target.value.replace(/\D/g, '').slice(0, 4)) || 0)} aria-label={t('Мурунку жылдардан калган каза')} />
                    <button type="button" onClick={() => put(l.earlier + 1)} aria-label={t('Көбөйтүү')}><Plus className="w-4 h-4" /></button>
                </span>
            </div>
        </Part>
    );
});
FastQaza.displayName = 'FastQaza';

/** The fasts of the year as twelve bays, each as full as its month was. */
export const FastYear = memo<{ store: CalendarStore; today: Date }>(({ store, today }) => {
    const year = today.getFullYear();
    const { kinds, months } = useMemo(() => {
        const kinds: Record<string, number> = {}, months = Array.from({ length: 12 }, () => 0);
        for (const [d, f] of Object.entries(store.fasts)) if (f.s === 'kept' && d.startsWith(`${year}-`)) { kinds[f.k] = (kinds[f.k] ?? 0) + 1; months[Number(d.slice(5, 7)) - 1]++; }
        return { kinds, months };
    }, [store.fasts, year]);
    const all = months.reduce((a, b) => a + b, 0), most = Math.max(8, ...months);
    if (!all) return null;
    const named = ([[t('Рамазан'), kinds.ramadan], [t('сүннөт'), kinds.sunnah], [t('нафил'), kinds.nafl], [t('каза'), kinds.qaza]] as Array<[string, number | undefined]>).filter(([, n]) => n);
    return (
        <Part icon={ChartNoAxesColumn} title={t('{0}-жылы кармалды', year)} note={<b className="fy-all font-display tabular">{all}</b>}>
            <div className="fy" role="img" aria-label={months.map((n, i) => (n ? `${monthName(new Date(year, i, 1, 12))} ${n}` : '')).filter(Boolean).join(', ')}>
                {months.map((n, i) => (
                    <span key={i} data-now={i === today.getMonth() || undefined} data-later={i > today.getMonth() || undefined}>
                        <svg viewBox="0 0 24 64" aria-hidden="true">
                            <clipPath id={`fy${i}`}><path d="M2 62V17C2 10 7 6 12 2C17 6 22 10 22 17V62Z" /></clipPath>
                            <rect x="0" y={62 - (60 * n) / most} width="24" height={(60 * n) / most} clipPath={`url(#fy${i})`} />
                            <path d="M2 62V17C2 10 7 6 12 2C17 6 22 10 22 17V62Z" />
                        </svg>
                        <b className="font-display tabular">{n || ''}</b>
                        <small>{monthName(new Date(year, i, 1, 12)).charAt(0)}</small>
                    </span>
                ))}
            </div>
            <p className="fy-kinds">{named.map(([l, n]) => <span key={l}><b className="font-display tabular">{n}</b> {l}</span>)}</p>
        </Part>
    );
});
FastYear.displayName = 'FastYear';

export const FastTimes = memo<{ today: Date; city: City }>(({ today, city }) => {
    const rows = useMemo(() => Array.from({ length: 7 }, (_, i) => { const d = shift(today, i), x = prayerTimes(city, d); return { d, a: x.fajr, b: x.maghrib, m: Math.round((x.maghrib.getTime() - x.fajr.getTime()) / 60000) }; }), [today, city]);
    return (
        <Part icon={Clock3} title={t('Сухур жана ифтар')} note={<span className="qd-goal">{city.name}</span>}>
            <table className="ft">
                <thead><tr><th scope="col">{t('Күн')}</th><th scope="col">{t('Сухур')}</th><th scope="col">{t('Ифтар')}</th><th scope="col">{t('Узактыгы')}</th></tr></thead>
                <tbody>{rows.map((r, i) => <tr key={dayKey(r.d)} data-now={!i || undefined}><th scope="row">{WEEK()[(r.d.getDay() + 6) % 7]}, {shortDay(r.d)}</th><td>{clock(r.a, city.tz)}</td><td>{clock(r.b, city.tz)}</td><td>{t('{0} с {1} м', Math.floor(r.m / 60), r.m % 60)}</td></tr>)}</tbody>
            </table>
        </Part>
    );
});
FastTimes.displayName = 'FastTimes';

export const FastRules: React.FC = () => (
    <details className="qd-more mt-10">
        <summary>{t('Орозонун эрежелери')}<ChevronRight className="w-4 h-4" /></summary>
        <p>{t('Каза орозого багымдатка чейин, түндөн ниет кылынат.')}</p>
        <p>{t('Нафил орозого таң менен ифтардын ортосуна чейин ниет кылса болот, эгер багымдаттан бери эч нерсе жебесе.')}</p>
        <p>{t('Бузулган нафилдин ордуна бир күн каза кармалат, каффарат жок.')}</p>
        <p>{t('Орозо айттын биринчи күнү жана Курман айттын төрт күнү орозо кармалбайт.')}</p>
        <p>{t('Каза орозону бөлүп кармаса болот.')}</p>
        <p>{t('Рамазанда атайылап бузулган орозонун каффаратын устаздан сураңыз.')}</p>
        <p className="qd-src">{t('Ханафи мазхабы боюнча.')} <a href="https://islamqa.org/hanafi/daruliftaa-birmingham/170438/can-you-make-intention-for-qadha-fast-before-dahwatul-kubra/" target="_blank" rel="noreferrer">Darul Iftaa Birmingham</a>, <a href="https://seekersguidance.org/answers/hanafi-fiqh/does-one-have-to-make-up-qada-for-an-optional-fast-nafl-after-breaking-it/" target="_blank" rel="noreferrer">SeekersGuidance</a>.</p>
    </details>
);
