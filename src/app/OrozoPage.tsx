import React, { useEffect, useMemo, useState } from 'react';
import { Sunrise, Sunset } from 'lucide-react';
import type { Theme } from '../theme';
import { t } from '../i18n';
import { AppFrame, Section } from './AppFrame';
import type { CalendarStore } from './fasting';
import { fastOn, loadCalendar, qazaLedger, setFast, saveCalendar, tapDay, unconfirmedFasts } from './fasting';
import { FastMonth, FastQaza, FastRules, FastTimes } from './OrozoParts';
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
    const year = String(today.getFullYear());
    const kept = Object.entries(store.fasts).filter(([d, f]) => f.s === 'kept' && d.startsWith(year)).map(([, f]) => f.k);
    const of = (k: string) => kept.filter(x => x === k).length;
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

    const ramadanView = (
        <Section eyebrow={t('Рамазан')}>
            <RamadanView store={store} today={today} onOpen={d => saveCalendar(tapDay(loadCalendar(), d, today, false))} />
        </Section>
    );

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
                            <div className="eyebrow">{noFast(h) ? t('Бүгүн орозо кармалбайт') : (sunnahToday || inRamadan) && during ? t('Ифтарга чейин') : t('Бүгүн')}</div>
                            {(sunnahToday || inRamadan) && !noFast(h) && during
                                ? <div className="oz2-count font-display tabular">{untilText(magT - now.getTime())}</div>
                                : <div className="oz2-quiet font-display">{nextSunnah ? t('Кийинки сүннөт орозо: {0}', nextSunnah) : t('Орозо белгиленген жок')}</div>}
                        </>)}
                    </div>
                </section>

                {!noFast(h) && (
                    <section className="oz2-today">
                        {!fast || fast.s === 'off' ? (inRamadan || sunnahToday ? (<>
                            <span className="oz2-q">{inRamadan ? t('Рамазандын {0}-күнү', h?.day ?? '') : <><b>{t('Бүгүн сүннөт орозо күнү')}</b><small className="oz2-why">{sunnahToday}</small></>}</span>
                            <span className="oz2-btns">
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

                {waiting.length > 0 && (
                    <section className="fw">
                        {waiting.map(({ day, fast: f }) => (
                            <div key={day.toISOString()}>
                                <span><b>{KIND[f.k]}</b><small>{t('{0}, ниет кылган элеңиз. Кармадыңызбы?', `${WD[day.getDay()]} ${day.getDate()}`)}</small></span>
                                <span className="oz2-btns">
                                    <button type="button" className="is-main" onClick={() => set(f.k, 'kept', day)}>{t('Кармадым')}</button>
                                    <button type="button" onClick={() => set(f.k, f.k === 'ramadan' ? 'missed' : 'off', day)}>{t('Кармаган жокмун')}</button>
                                    <button type="button" onClick={() => set(f.k, 'broken', day)}>{t('Бузулду')}</button>
                                </span>
                            </div>
                        ))}
                    </section>
                )}

                {inRamadan && ramadanView}
                <FastMonth store={store} today={today} />
                <FastQaza store={store} today={today} />
                {kept.length > 0 && (
                    <Section eyebrow={t('{0}-жылы кармалды', year)}>
                        <dl className="fs-sum">
                            {[[t('баары'), kept.length], [t('Рамазан'), of('ramadan')], [t('сүннөт'), of('sunnah')], [t('нафил'), of('nafl')], [t('каза'), of('qaza')]].filter(([, n], i) => !i || n).map(([l, n]) => <div key={l}><dd className="font-display tabular">{n}</dd><dt>{l}</dt></div>)}
                        </dl>
                    </Section>
                )}
                <FastTimes today={today} city={city} />
                {!inRamadan && ramadanView}
                <FastRules />
            </div>
        </AppFrame>
    );
};
