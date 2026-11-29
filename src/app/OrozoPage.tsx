// #/orozo — fasting, on a page of its own: today's suhoor and iftar with a
// live countdown, today's fast to mark, the year in numbers, the fasts owed,
// the sunnah days ahead, Ramadan. The marks live in the calendar's store
// (src/app/fasting.ts), so the calendar and this page always agree.
import React, { useEffect, useMemo, useState } from 'react';
import { Moon, Sunrise, Sunset, CalendarDays, Flame } from 'lucide-react';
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
import { FastControl, FastPlanner, FastRecord, RamadanView } from './CalendarPage';
import { useNow } from '../hooks/useNow';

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
    const today = useMemo(() => noon(new Date()), []);
    const city = loadCity();
    const h = hijriOf(today, store.offset);
    const times = prayerTimes(city, now);
    const tomorrow = prayerTimes(city, shift(now, 1));
    const fast = fastOn(store, today);
    const fastingToday = !!fast && (fast.s === 'plan' || fast.s === 'kept');
    const inRamadan = h?.month === 9;
    // The moment that matters now: the end of suhoor (Fajr) or iftar (Maghrib).
    const beforeFajr = now < times.fajr, beforeMaghrib = now < times.maghrib;
    const target = beforeFajr ? { at: times.fajr, label: t('Сухурдун акыры'), icon: Sunrise }
        : beforeMaghrib ? { at: times.maghrib, label: t('Ифтарга чейин'), icon: Sunset }
            : { at: tomorrow.fajr, label: t('Эртеңки сухурдун акыры'), icon: Sunrise };
    const span = beforeMaghrib && !beforeFajr ? times.maghrib.getTime() - times.fajr.getTime() : 0;
    const part = span ? Math.min(1, Math.max(0, (now.getTime() - times.fajr.getTime()) / span)) : 0;
    const ledger = qazaLedger(store);
    const year = today.getFullYear();
    const keptYear = Object.entries(store.fasts).filter(([d, f]) => f.s === 'kept' && d.startsWith(String(year))).length;
    const streak = streakOf(store, today);
    const tomorrowDay = shift(today, 1);
    const tomorrowFast = fastOn(store, tomorrowDay);
    const tomorrowSunnah = sunnahFast(tomorrowDay, hijriOf(tomorrowDay, store.offset));

    return (
        <AppFrame page="orozo" title={t('Орозо')} kicker={inRamadan && h ? t('Рамазан, {0}-күн', h.day) : t('Сухур, ифтар жана эсеп')} theme={theme} onToggleTheme={onToggleTheme}>
            <div className="max-w-[46rem] mx-auto pt-6">
                {/* The day's two moments, and the countdown to the one ahead. */}
                <section className={`oz-hero ${fastingToday || inRamadan ? 'is-fasting' : ''}`}>
                    <div className="oz-ring" style={{ ['--p' as string]: `${part * 360}deg` }} aria-hidden="true"><i /></div>
                    <div className="oz-hero-in">
                        <div className="eyebrow" style={{ color: 'var(--gold)' }}><target.icon className="w-3.5 h-3.5 inline -mt-0.5 mr-1" />{target.label}</div>
                        <div className="oz-count font-display tabular">{untilText(target.at.getTime() - now.getTime())}</div>
                        <div className="oz-at tabular">{clock(target.at, city.tz)}</div>
                        {(fastingToday || inRamadan) && beforeMaghrib && !beforeFajr && <div className="oz-state">{t('Орозо кармап жатасыз. Аллах жеңил кылсын.')}</div>}
                    </div>
                </section>
                <div className="oz-times">
                    <div><Sunrise className="w-4 h-4" /><span>{t('Сухур (багымдатка чейин)')}</span><b className="tabular">{clock(times.fajr, city.tz)}</b></div>
                    <div><Sunset className="w-4 h-4" /><span>{t('Ифтар (шам)')}</span><b className="tabular">{clock(times.maghrib, city.tz)}</b></div>
                    <div><Moon className="w-4 h-4" /><span>{t('Эртеңки сухур')}</span><b className="tabular">{clock(tomorrow.fajr, city.tz)}</b></div>
                </div>

                {/* Today's own fast, to mark. */}
                {!noFast(h) && <div className="oz-today"><FastControl store={store} day={today} today={today} h={h} /></div>}

                {/* Tomorrow: one tap to intend it. */}
                {!tomorrowFast && !noFast(hijriOf(tomorrowDay, store.offset)) && (
                    <button type="button" className="oz-tomorrow" onClick={() => saveCalendar(setFast(loadCalendar(), tomorrowDay, inRamadan ? 'ramadan' : tomorrowSunnah ? 'sunnah' : 'nafl', 'plan'))}>
                        <CalendarDays className="w-4 h-4" />
                        <span><b>{t('Эртең орозо кармайм')}</b>{tomorrowSunnah ? <small>{t('Эртең кармоо сүннөт: {0}', tomorrowSunnah)}</small> : <small>{t('ниетиңизди белгилеп коюңуз')}</small>}</span>
                    </button>
                )}

                {/* The year in three numbers. */}
                <div className="oz-stats">
                    <div><b className="font-display tabular">{keptYear}</b><span>{t('{0}-жылы кармалды', year)}</span></div>
                    <div><b className="font-display tabular">{streak}</b><span><Flame className="w-3.5 h-3.5 inline -mt-0.5" /> {t('катары менен')}</span></div>
                    <div><b className="font-display tabular" style={{ color: ledger.left ? 'var(--danger)' : 'var(--success)' }}>{ledger.left}</b><span>{t('каза калды')}</span></div>
                </div>

                <Section eyebrow={t('Алдыдагы сүннөт орозолор')}>
                    <FastPlanner store={store} today={today} onOpen={openInCalendar} />
                </Section>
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
