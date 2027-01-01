import React, { useEffect, useMemo, useState } from 'react';
import { Pencil, Sunrise, Sunset, X } from 'lucide-react';
import type { Theme } from '../theme';
import { t } from '../i18n';
import { AppFrame } from './AppFrame';
import { Part } from './DayParts';
import type { CalendarStore } from './fasting';
import { fastOn, loadCalendar, qazaLedger, setFast, saveCalendar, tapDay, unconfirmedFasts } from './fasting';
import { FastMonth, FastQaza, FastRules, FastTimes, FastYear } from './OrozoParts';
import { loadCity } from '../utils/city';
import { clock, prayerTimes, untilText } from '../utils/prayer';
import { hijriOf, noFast, shift, sunnahFast } from '../utils/islamicCalendar';
import { RamadanView } from './CalendarPage';
import { useNow, useToday } from '../hooks/useNow';

const useStore = () => {
    const [store, setStore] = useState<CalendarStore>(loadCalendar);
    useEffect(() => {
        const on = () => setStore(loadCalendar());
        window.addEventListener('tdjamaat-calendar', on);
        window.addEventListener('tdjamaat-cloud', on);
        window.addEventListener('storage', on);
        return () => { window.removeEventListener('tdjamaat-calendar', on); window.removeEventListener('tdjamaat-cloud', on); window.removeEventListener('storage', on); };
    }, []);
    return store;
};
const noon = (d: Date) => { const x = new Date(d); x.setHours(12, 0, 0, 0); return x; };
type Pick = [string, () => void];
const Choice: React.FC<{ of: Pick[] }> = ({ of }) => <div className="sd-seg">{of.map(([label, on]) => <button key={label} type="button" onClick={on}>{label}</button>)}</div>;

export const OrozoPage: React.FC<{ theme: Theme; onToggleTheme: () => void }> = ({ theme, onToggleTheme }) => {
    const store = useStore();
    const now = useNow(15_000);
    const day0 = useToday();
    const today = useMemo(() => noon(day0), [day0]);
    const city = loadCity();
    const h = hijriOf(today, store.offset);
    const times = prayerTimes(city, now);
    const tomorrow = prayerTimes(city, shift(now, 1));
    const fast = fastOn(store, today);
    const inRamadan = h?.month === 9;
    const beforeFajr = now < times.fajr, beforeMaghrib = now < times.maghrib;
    const target = beforeFajr ? { at: times.fajr, label: t('Сухурдун акыры'), icon: Sunrise }
        : beforeMaghrib ? { at: times.maghrib, label: t('Ифтарга чейин'), icon: Sunset }
            : { at: tomorrow.fajr, label: t('Эртеңки сухурдун акыры'), icon: Sunrise };
    const ledger = qazaLedger(store);
    const waiting = unconfirmedFasts(store, today);
    const fastToday = fast?.s === 'plan' || fast?.s === 'kept';
    const kindToday: 'ramadan' | 'sunnah' | 'nafl' = inRamadan ? 'ramadan' : sunnahFast(today, h) ? 'sunnah' : 'nafl';
    const set = (k: 'ramadan' | 'sunnah' | 'nafl' | 'qaza', st: 'plan' | 'kept' | 'missed' | 'broken' | 'excused' | 'off', d: Date = today) => saveCalendar(setFast(loadCalendar(), d, k, st));
    const KIND: Record<string, string> = { ramadan: t('Рамазан орозосу'), sunnah: t('Сүннөт орозо'), nafl: t('Нафил орозо'), qaza: t('Каза орозо') };
    const fajrT = times.fajr.getTime(), magT = times.maghrib.getTime();
    const u = Math.min(1, Math.max(0, (now.getTime() - fajrT) / (magT - fajrT)));
    const P = (v: number) => ({ x: 150 - 130 * Math.cos(Math.PI * v), y: 140 - 120 * Math.sin(Math.PI * v) });
    const sun = P(u);
    const during = now.getTime() >= fajrT && now.getTime() <= magT;
    const WD = [t('жекшемби'), t('дүйшөмбү'), t('шейшемби'), t('шаршемби'), t('бейшемби'), t('жума'), t('ишемби')].map(x => x.charAt(0).toUpperCase() + x.slice(1));
    const nextSunnah = useMemo(() => { for (let i = 1; i < 60; i++) { const d = shift(today, i), hd = hijriOf(d, store.offset), why = sunnahFast(d, hd); if (why && !noFast(hd)) return `${why === WD[d.getDay()] ? why : `${why}, ${WD[d.getDay()]}`} · ${d.getDate()}`; } return null; }, [today, store.offset]); // eslint-disable-line react-hooks/exhaustive-deps
    const sunnahToday = sunnahFast(today, h);
    const over = now.getTime() > magT, yes = over ? 'kept' as const : 'plan' as const;

    const ramadanView = (
        <Part title={t('Рамазан')}>
            <RamadanView store={store} today={today} onOpen={d => saveCalendar(tapDay(loadCalendar(), d, today, false))} />
        </Part>
    );

    return (
        <AppFrame page="orozo" title={t('Орозо')} kicker={inRamadan && h ? t('Рамазан, {0}-күн', h.day) : undefined} sub={t('Сухур, ифтар, каза жана сүннөт орозолор')} theme={theme} onToggleTheme={onToggleTheme}>
            <div className="max-w-[46rem] mx-auto pt-4 oz-all">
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
                            <div className="oz2-state">{during ? t('Орозо кармап жатасыз. Аллах жеңил кылсын.') : over ? t('Бүгүн орозо кармадыңызбы?') : t('Бүгүн орозо кармоону ниет кылдыңыз.')}</div>
                        </>) : fast?.s === 'kept' ? (<>
                            <div className="oz2-count font-display">{t('Кармалды')}</div>
                            <div className="oz2-state">{t('Бүгүнкү орозо кармалды. Аллах кабыл кылсын.')}</div>
                        </>) : (<>
                            <div className="eyebrow">{noFast(h) ? t('Бүгүн орозо кармалбайт') : (sunnahToday || inRamadan) && during ? t('Ифтарга чейин') : nextSunnah ? t('Кийинки сүннөт орозо') : t('Бүгүн')}</div>
                            {(sunnahToday || inRamadan) && !noFast(h) && during
                                ? <div className="oz2-count font-display tabular">{untilText(magT - now.getTime())}</div>
                                : <div className="oz2-quiet font-display">{nextSunnah ? nextSunnah : t('Орозо белгиленген жок')}</div>}
                        </>)}
                    </div>
                </section>

                {!noFast(h) && (
                    <section className="oz2-pick">
                        {!fast || fast.s === 'off' ? (<>
                            <p className="oz2-ask font-display">{over ? t('Бүгүн орозо кармадыңызбы?') : t('Бүгүн орозо кармап жатасызбы?')}{(sunnahToday || inRamadan) && <small>{inRamadan ? t('Рамазандын {0}-күнү', h?.day ?? '') : `${t('Бүгүн сүннөт орозо күнү')}${sunnahToday && !WD.includes(sunnahToday) ? `, ${sunnahToday}` : ''}`}</small>}</p>
                            <Choice of={inRamadan ? [[t('Ооба'), () => set('ramadan', yes)], [t('Себептүүмүн'), () => set('ramadan', 'excused')]] : [[kindToday === 'sunnah' ? t('Ооба, сүннөт') : t('Ооба, нафил'), () => set(kindToday, yes)], ...(ledger.left > 0 ? [[t('Ооба, каза'), () => set('qaza', yes)] as Pick] : [])]} />
                        </>) : fast.s === 'plan' ? (<>
                            <p className="oz2-ask font-display">{KIND[fast.k]}<small>{t('ниет кылынды')}</small></p>
                            <Choice of={[[t('Кармадым'), () => set(fast.k, 'kept')], ...(fast.k === 'ramadan' ? [[t('Кармаган жокмун'), () => set('ramadan', 'missed')] as Pick] : []), [t('Бузулду'), () => set(fast.k, 'broken')]]} />
                            <button type="button" className="ch-del" onClick={() => set(fast.k, 'off')}><X className="w-3.5 h-3.5" />{t('Жокко чыгаруу')}</button>
                        </>) : (
                            <button type="button" className="oz2-ask font-display is-set" onClick={() => set(fast.k, 'plan')}>
                                <span>{KIND[fast.k]}<small>{fast.s === 'kept' ? t('кармалды') : fast.s === 'broken' ? t('бузулду') : fast.s === 'excused' ? t('себептүү') : t('кармаган жок')}</small></span><Pencil className="w-4 h-4" aria-label={t('Өзгөртүү')} />
                            </button>
                        )}
                    </section>
                )}

                {waiting.map(({ day, fast: f }) => (
                    <section key={day.toISOString()} className="oz2-pick is-late">
                        <p className="oz2-ask font-display">{`${WD[day.getDay()]} ${day.getDate()}`}<small>{KIND[f.k]}</small></p>
                        <Choice of={[[t('Кармадым'), () => set(f.k, 'kept', day)], [t('Кармаган жокмун'), () => set(f.k, f.k === 'ramadan' ? 'missed' : 'off', day)], [t('Бузулду'), () => set(f.k, 'broken', day)]]} />
                    </section>
                ))}

                {inRamadan && ramadanView}
                <FastMonth store={store} today={today} />
                <FastQaza store={store} today={today} />
                <FastYear store={store} today={today} />
                <FastTimes today={today} city={city} />
                {!inRamadan && ramadanView}
                <FastRules />
            </div>
        </AppFrame>
    );
};
