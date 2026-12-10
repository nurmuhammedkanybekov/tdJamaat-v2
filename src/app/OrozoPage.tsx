// #/orozo — fasting, on a page of its own: today's suhoor and iftar with a
// live countdown, today's fast to mark, the year in numbers, the fasts owed,
// the sunnah days ahead, Ramadan. The marks live in the calendar's store
// (src/app/fasting.ts), so the calendar and this page always agree.
import React, { useEffect, useMemo, useState } from 'react';
import { Check, Sunrise, Sunset, Flame } from 'lucide-react';
import type { Theme } from '../theme';
import { t } from '../i18n';
import { AppFrame, Section } from './AppFrame';
import { go } from './route';
import type { CalendarStore } from './fasting';
import { fastOn, loadCalendar, qazaLedger, setFast, saveCalendar } from './fasting';
import { loadCity } from '../utils/city';
import { clock, prayerTimes, untilText } from '../utils/prayer';
import { hijriOf, noFast, shift, sunnahFast } from '../utils/islamicCalendar';
import { dayKey } from '../utils/zikr';
import { FastRecord, RamadanView } from './CalendarPage';
import { useNow, useToday } from '../hooks/useNow';

const useStore = () => {
    const [store, setStore] = useState<CalendarStore>(loadCalendar);
    useEffect(() => {
        const on = () => setStore(loadCalendar());
        window.addEventListener('tdjamaat-calendar', on);
        window.addEventListener('storage', on);
        return () => { window.removeEventListener('tdjamaat-calendar', on); window.removeEventListener('storage', on); };
    }, []);
    return store;
};
const noon = (d: Date) => { const x = new Date(d); x.setHours(12, 0, 0, 0); return x; };
/** The calendar opens on this day (from "open the day" here). */
const openInCalendar = (d: Date) => { try { sessionStorage.setItem('tdjamaat-cal-open', dayKey(d)); } catch { /* not critical */ } go('#/calendar'); };

/** Days in a row, up to today (or yesterday), on which a fast was kept. */
const streakOf = (s: CalendarStore, today: Date) => {
    let n = 0;
    let d = new Date(today);
    if (s.fasts[dayKey(d)]?.s !== 'kept') d = shift(d, -1);
    while (s.fasts[dayKey(d)]?.s === 'kept') { n++; d = shift(d, -1); }
    return n;
};

export const OrozoPage: React.FC<{ theme: Theme; onToggleTheme: () => void }> = ({ theme, onToggleTheme }) => {
    const store = useStore();
    const now = useNow(1000);
    const day0 = useToday();
    const today = useMemo(() => noon(day0), [day0]);
    const city = loadCity();
    const h = hijriOf(today, store.offset);
    const times = prayerTimes(city, now);
    const tomorrow = prayerTimes(city, shift(now, 1));
    const fast = fastOn(store, today);
    const inRamadan = h?.month === 9;
    // The moment that matters now: the end of suhoor (Fajr) or iftar (Maghrib).
    const beforeFajr = now < times.fajr, beforeMaghrib = now < times.maghrib;
    const target = beforeFajr ? { at: times.fajr, label: t('Сухурдун акыры'), icon: Sunrise }
        : beforeMaghrib ? { at: times.maghrib, label: t('Ифтарга чейин'), icon: Sunset }
            : { at: tomorrow.fajr, label: t('Эртеңки сухурдун акыры'), icon: Sunrise };
    const ledger = qazaLedger(store);
    const year = today.getFullYear();
    const keptYear = Object.entries(store.fasts).filter(([d, f]) => f.s === 'kept' && d.startsWith(String(year))).length;
    const streak = streakOf(store, today);

    const fastToday = fast?.s === 'plan' || fast?.s === 'kept';
    const kindToday: 'ramadan' | 'sunnah' | 'nafl' = inRamadan ? 'ramadan' : sunnahFast(today, h) ? 'sunnah' : 'nafl';
    const set = (k: 'ramadan' | 'sunnah' | 'nafl' | 'qaza', st: 'plan' | 'kept' | 'missed' | 'broken' | 'excused' | 'off', d: Date = today) => saveCalendar(setFast(loadCalendar(), d, k, st));
    const KIND: Record<string, string> = { ramadan: t('Рамазан орозосу'), sunnah: t('Сүннөт орозо'), nafl: t('Нафил орозо'), qaza: t('Каза орозо') };
    // The fasting day as an arc, Fajr to Maghrib; the sun on it; gold only while fasting.
    const fajrT = times.fajr.getTime(), magT = times.maghrib.getTime();
    const u = Math.min(1, Math.max(0, (now.getTime() - fajrT) / (magT - fajrT)));
    const P = (v: number) => ({ x: 150 - 130 * Math.cos(Math.PI * v), y: 140 - 120 * Math.sin(Math.PI * v) });
    const sun = P(u);
    const during = now.getTime() >= fajrT && now.getTime() <= magT;
    // The next two weeks: each day a diamond; the sunnah days marked; a tap intends it.
    const ahead = Array.from({ length: 14 }, (_, i) => { const d = shift(today, i + 1); const hd = hijriOf(d, store.offset); return { d, hd, sunnah: sunnahFast(d, hd), f: fastOn(store, d), no: noFast(hd) }; });
    const WD = [t('Жш'), t('Дш'), t('Шш'), t('Шр'), t('Бш'), t('Жм'), t('Иш')];

    const ns = ahead.find(x => x.sunnah && !x.no);
    // the sunnah's own name already says the weekday (Дүйшөмбү): the date beside it, once
    const nextSunnah = ns ? `${ns.sunnah} · ${ns.d.getDate()}` : null;
    const sunnahToday = sunnahFast(today, h);

    return (
        <AppFrame page="orozo" title={t('Орозо')} kicker={inRamadan && h ? t('Рамазан, {0}-күн', h.day) : undefined} theme={theme} onToggleTheme={onToggleTheme}>
            <div className="max-w-[46rem] mx-auto pt-4">
                <section className={`oz2 ${fastToday ? 'is-fasting' : ''}`}>
                    <svg viewBox="0 0 300 160" className="oz2-arc" aria-hidden="true">
                        <line x1="6" x2="294" y1="140" y2="140" className="oz2-horizon" />
                        <path d="M20 140 A130 120 0 0 1 280 140" className="oz2-path" />
                        {fastToday && during && <path d={`M20 140 A130 120 0 0 1 ${sun.x.toFixed(1)} ${sun.y.toFixed(1)}`} className="oz2-done" />}
                        <rect x="15.5" y="135.5" width="9" height="9" transform="rotate(45 20 140)" className="oz2-gem" />
                        <rect x="275.5" y="135.5" width="9" height="9" transform="rotate(45 280 140)" className="oz2-gem" />
                        {during ? <g className="oz2-sun"><circle cx={sun.x} cy={sun.y} r="12" className="halo" /><circle cx={sun.x} cy={sun.y} r="6" /></g>
                            : <g className="oz2-moon" transform="translate(266 34)"><circle r="9" /><circle r="8" cx="4.5" cy="-3.5" className="cut" /></g>}
                    </svg>
                    <div className="oz2-ends">
                        <span><small>{t('Сухур')}</small><b className="font-display tabular">{clock(times.fajr, city.tz)}</b></span>
                        <span><small>{t('Ифтар')}</small><b className="font-display tabular">{clock(times.maghrib, city.tz)}</b></span>
                    </div>
                    <div className="oz2-mid">
                        {fastToday && fast!.s !== 'kept' ? (<>
                            <div className="eyebrow" style={{ color: 'var(--gold)' }}><target.icon className="w-3.5 h-3.5 inline -mt-0.5 mr-1" />{target.label}</div>
                            <div className="oz2-count font-display tabular">{untilText(target.at.getTime() - now.getTime())}</div>
                            <div className="oz2-state">{during ? t('Орозо кармап жатасыз. Аллах жеңил кылсын.') : t('Бүгүн орозо кармоону ниет кылдыңыз.')}</div>
                        </>) : fast?.s === 'kept' ? (<>
                            <div className="oz2-count font-display">{t('Кармалды')}</div>
                            <div className="oz2-state">{t('Бүгүнкү орозо кармалды. Аллах кабыл кылсын.')}</div>
                        </>) : (<>
                            <div className="eyebrow">{noFast(h) ? t('Бүгүн орозо кармалбайт') : sunnahToday && during ? t('Ифтарга чейин') : t('Бүгүн')}</div>
                            {sunnahToday && !noFast(h) && during
                                ? <div className="oz2-count font-display tabular">{untilText(magT - now.getTime())}</div>
                                : <div className="oz2-quiet font-display">{nextSunnah ? t('Кийинки сүннөт орозо: {0}', nextSunnah) : t('Орозо белгиленген жок')}</div>}
                        </>)}
                    </div>
                </section>

                {/* Today, said in one line, with what can be done about it now. */}
                {!noFast(h) && (
                    <section className="oz2-today">
                        {!fast || fast.s === 'off' ? (inRamadan || sunnahToday ? (<>
                            <span className="oz2-q">{inRamadan ? t('Рамазандын {0}-күнү', h?.day ?? '') : <><b>{t('Бүгүн сүннөт орозо күнү')}</b><small className="oz2-why">{sunnahToday}</small></>}</span>
                            <span className="oz2-btns">
                                {/* After iftar the day is over: it is recorded as kept, not intended. */}
                                <button type="button" className="is-main" onClick={() => set(kindToday, now.getTime() > magT ? 'kept' : 'plan')}>{now.getTime() > magT ? t('Кармадым') : t('Кармап жатам')}</button>
                                {!inRamadan && ledger.left > 0 && <button type="button" onClick={() => set('qaza', 'plan')}>{t('Каза катары')}</button>}
                                {inRamadan && <button type="button" onClick={() => set('ramadan', 'excused')}>{t('Себептүүмүн')}</button>}
                            </span>
                        </>) : (<>
                            <span className="oz2-q is-quiet">{t('Бүгүн кадимки күн.')}</span>
                            <span className="oz2-btns">
                                <button type="button" onClick={() => set('nafl', now.getTime() > magT ? 'kept' : 'plan')}>{now.getTime() > magT ? t('Нафил орозо кармадым') : t('Нафил орозо кармап жатам')}</button>
                                {ledger.left > 0 && <button type="button" onClick={() => set('qaza', 'plan')}>{t('Каза кармап жатам')}</button>}
                            </span>
                        </>)) : fast.s === 'plan' ? (<>
                            <span className="oz2-q"><b>{KIND[fast.k]}</b> · {t('ниет кылынды')}</span>
                            <span className="oz2-btns">
                                <button type="button" className="is-main" onClick={() => set(fast.k, 'kept')}>{t('Кармадым')}</button>
                                <button type="button" onClick={() => set(fast.k, 'broken')}>{t('Бузулду')}</button>
                                {fast.k === 'ramadan' && <button type="button" onClick={() => set('ramadan', 'missed')}>{t('Кармаган жокмун')}</button>}
                                <button type="button" className="is-undo" onClick={() => set(fast.k, 'off')}>{t('Жокко чыгаруу')}</button>
                            </span>
                        </>) : (<>
                            <span className="oz2-q"><b>{KIND[fast.k]}</b> · {fast.s === 'kept' ? t('кармалды') : fast.s === 'broken' ? t('бузулду') : fast.s === 'excused' ? t('себептүү') : t('кармаган жок')}</span>
                            <span className="oz2-btns">
                                <button type="button" onClick={() => set(fast.k, 'plan')}>{t('Өзгөртүү')}</button>
                                <button type="button" className="is-undo" onClick={() => set(fast.k, 'off')}>{t('Белгини алуу')}</button>
                            </span>
                        </>)}
                    </section>
                )}

                {/* Two weeks ahead: one tap to intend a fast; the sunnah days are marked. */}
                <section className="oz2-ahead">
                    <div className="oz2-h"><span className="eyebrow" style={{ color: 'var(--gold)' }}>{t('Алдыдагы эки апта')}</span><small className="oz2-key"><i aria-hidden="true" />{t('сүннөт күн')}</small></div>
                    <ol>
                        {ahead.map(x => {
                            const on = x.f && x.f.s !== 'off';
                            return (
                                <li key={x.d.toISOString()}>
                                    <button type="button" disabled={x.no} data-on={on || undefined} data-sunnah={x.sunnah ? '' : undefined} title={x.sunnah ?? ''}
                                        onClick={() => set(on ? x.f!.k : inRamadan || x.hd?.month === 9 ? 'ramadan' : x.sunnah ? 'sunnah' : 'nafl', on ? 'off' : 'plan', x.d)}>
                                        <small>{WD[x.d.getDay()]}</small><i>{on && <Check className="w-2.5 h-2.5" strokeWidth={3} />}</i><em className="tabular">{x.d.getDate()}</em>
                                    </button>
                                </li>
                            );
                        })}
                    </ol>
                    <p className="oz2-note">{ahead.filter(x => x.f && x.f.s !== 'off').length ? t('{0} күнгө ниет кылдыңыз. Ал күндөр «Менин күнүмдө» көрүнөт.', ahead.filter(x => x.f && x.f.s !== 'off').length) : t('Белгиленген күн «Менин күнүмдө» эскертилет.')}</p>
                </section>

                <div className="oz-stats">
                    <div><b className="font-display tabular">{keptYear}</b><span>{t('{0}-жылы кармалды', year)}</span></div>
                    <div><b className="font-display tabular">{streak}</b><span><Flame className="w-3.5 h-3.5 inline -mt-0.5" /> {t('катары менен')}</span></div>
                    <div><b className="font-display tabular" style={{ color: ledger.left ? 'var(--danger)' : 'var(--success)' }}>{ledger.left}</b><span>{t('каза калды')}</span></div>
                </div>
                {(inRamadan || Object.values(store.fasts).some(f => f.k === 'ramadan')) && (
                    <Section eyebrow={t('Рамазан')}>
                        <RamadanView store={store} today={today} onOpen={openInCalendar} />
                    </Section>
                )}
                <FastRecord store={store} today={today} />
                {!inRamadan && !Object.values(store.fasts).some(f => f.k === 'ramadan') && (
                    <Section eyebrow={t('Рамазан')}>
                        <RamadanView store={store} today={today} onOpen={openInCalendar} />
                    </Section>
                )}
            </div>
        </AppFrame>
    );
};
