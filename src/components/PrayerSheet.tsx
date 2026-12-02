import React, { useMemo, useState } from 'react';
import type { City } from '../utils/prayer';
import { SunArc } from '../app/SunArc';
import { PRAYER_NAMES, PRAYER_ORDER, clock, nextPrayer, prayerNow, prayerTimes, tahajjudFor, untilText } from '../utils/prayer';
import { formatHijri, isRamadan, toHijri } from '../utils/hijri';
import { Sheet } from './ui';
import { loadCity, saveCity } from '../utils/city';
import { useNow } from '../hooks/useNow';
import { CitySheet } from './CitySheet';
import { ChevronDown, MapPin } from 'lucide-react';
import { t } from '../i18n';


const WEEKDAYS = [t('Жш'), t('Дш'), t('Шш'), t('Шр'), t('Бш'), t('Жм'), t('Иш')];
// Short column heads so the week table fits a phone without scrolling.
const SHORT: Record<string, string> = { fajr: t('Баг.'), sunrise: t('Күн ч.'), dhuhr: t('Беш.'), asr: t('Аср'), maghrib: t('Шам'), isha: t('Куп.') };
const CELL: React.CSSProperties = { paddingLeft: '0.3rem', paddingRight: '0.3rem', textAlign: 'right' };

export const PrayerSheet: React.FC<{ onClose: () => void; onCityChange?: (c: City) => void }> = ({ onClose, onCityChange }) => (
    <Sheet title={t('Намаз убактылары')} onClose={onClose} width="36rem">
        <div className="px-5 sm:px-7 py-6"><PrayerTimetable onCityChange={onCityChange} /></div>
    </Sheet>
);

/** Today's times, the next prayer, the week ahead and the city: the sheet on
 *  the results site and the #/namaz page of the app. */
export const PrayerTimetable: React.FC<{ onCityChange?: (c: City) => void; arc?: boolean }> = ({ onCityChange, arc }) => {
    const [city, setCity] = useState<City>(loadCity);
    const now = useNow();
    const times = useMemo(() => prayerTimes(city, now), [city, now]);
    const tahajjud = useMemo(() => tahajjudFor(city, now), [city, now]);
    const next = nextPrayer(city, now);
    const active = prayerNow(city, now).active;
    const hijri = toHijri(now);
    const ramadan = isRamadan(hijri);
    const week = useMemo(() => Array.from({ length: 7 }).map((_, i) => {
        const d = new Date(now.getTime() + i * 86400000);
        return { d, t: prayerTimes(city, d), h: toHijri(d) };
    }), [city, now]);
    const pick = (c: City) => { setCity(c); saveCity(c); onCityChange?.(c); };
    const [choosing, setChoosing] = useState(false);

    return (
            <div className="space-y-8">
                <div className="text-center">
                    <div className="eyebrow">{hijri ? formatHijri(hijri) : ''}</div>
                    <button type="button" className="city-pick-now" onClick={() => setChoosing(true)}><MapPin className="w-4 h-4" strokeWidth={1.5} /><span className="font-display">{city.name}</span><ChevronDown className="w-4 h-4" /></button>
                    {choosing && <CitySheet onClose={() => setChoosing(false)} onCityChange={pick} />}
                </div>

                {ramadan && (
                    <div className="grid grid-cols-2 text-center py-4" style={{ borderTop: '1px solid var(--gold)', borderBottom: '1px solid var(--gold)' }}>
                        <div>
                            <div className="eyebrow">{t('Саар')}</div>
                            <div className="text-[0.75rem] italic mt-0.5" style={{ color: 'var(--text-muted)' }}>{t('ооз бекитүү')}</div>
                            <div className="font-display text-[2.4rem] leading-none mt-2 tabular" style={{ color: 'var(--gold)' }}>{clock(times.fajr, city.tz)}</div>
                        </div>
                        <div style={{ borderLeft: '1px solid var(--border)' }}>
                            <div className="eyebrow">{t('Ифтар')}</div>
                            <div className="text-[0.75rem] italic mt-0.5" style={{ color: 'var(--text-muted)' }}>{t('ооз ачуу')}</div>
                            <div className="font-display text-[2.4rem] leading-none mt-2 tabular" style={{ color: 'var(--gold)' }}>{clock(times.maghrib, city.tz)}</div>
                        </div>
                    </div>
                )}

                <div className="text-center">
                    <div className="eyebrow">{active ? t('Азыр') : t('Кийинки намаз')}</div>
                    <div className="font-display text-[2.6rem] leading-none mt-2" style={{ color: 'var(--text-primary)' }}>{PRAYER_NAMES[active ? active.key : next.key]} <span className="tabular" style={{ color: 'var(--gold)' }}>{clock(active ? active.at : next.at, city.tz)}</span></div>
                    <div className="text-[0.9rem] italic mt-2" style={{ color: 'var(--text-muted)' }}>
                        {active
                            ? <>{PRAYER_NAMES[active.endsKey]} {clock(active.endsAt, city.tz)} · {t('{0} калды', untilText(active.endsAt.getTime() - now.getTime()))}</>
                            : t('{0} калды', untilText(next.at.getTime() - now.getTime()))}
                    </div>
                </div>

                {arc ? <SunArc times={times} now={now} tz={city.tz} current={active?.key ?? null} /> : (
                <ol>
                        {PRAYER_ORDER.map(k => {
                            const isNext = active ? k === active.key && active.at.toDateString() === now.toDateString() : k === next.key && next.at.toDateString() === now.toDateString();
                            return (
                                <li key={k} className="flex items-baseline gap-3 py-3" style={{ borderBottom: '1px solid var(--border)' }}>
                                    <span className="font-display text-[1.35rem]" style={{ color: isNext ? 'var(--gold)' : k === 'sunrise' ? 'var(--text-muted)' : 'var(--text-primary)' }}>{PRAYER_NAMES[k]}</span>
                                    <span className="leader" />
                                    <span className="font-display text-[1.45rem] tabular" style={{ color: isNext ? 'var(--gold)' : 'var(--text-primary)' }}>{clock(times[k], city.tz)}</span>
                                </li>
                            );
                        })}
                    </ol>
                )}
                {/* Тахажжуд beside the obligatory times, the way Sunrise is: muted. */}
                <div className="tahajjud-row">
                    <span className="font-display text-[1.35rem]" style={{ color: tahajjud.running ? 'var(--gold)' : 'var(--text-muted)' }}>{t('Тахажжуд')}</span>
                    <span className="leader" />
                    <span className="font-display text-[1.35rem] tabular whitespace-nowrap" style={{ color: tahajjud.running ? 'var(--gold)' : 'var(--text-secondary)' }}>{clock(tahajjud.from, city.tz)} – {clock(tahajjud.to, city.tz)}</span>
                </div>

                <div className="overflow-x-auto -mx-1">
                    <table className="data-table w-full" style={{ minWidth: 330 }}>
                        <thead>
                            <tr>
                                <th style={{ paddingLeft: "0.3rem" }}><span className="sr-only">{t('Күн')}</span></th>
                                {PRAYER_ORDER.map(k => <th key={k} style={{ ...CELL, letterSpacing: '0.06em' }} title={PRAYER_NAMES[k]} aria-label={PRAYER_NAMES[k]}>{SHORT[k] ?? PRAYER_NAMES[k]}</th>)}
                            </tr>
                        </thead>
                        <tbody>
                            {week.map(({ d, t, h }, i) => (
                                <tr key={i} style={i === 0 ? { color: 'var(--gold)' } : undefined}>
                                    <td className="whitespace-nowrap" style={{ paddingLeft: "0.3rem" }}>{WEEKDAYS[d.getDay()]} <span className="text-[0.75rem]" style={{ color: 'var(--text-muted)' }}>{h ? h.day : ''}</span></td>
                                    {PRAYER_ORDER.map(k => <td key={k} className="tabular text-[0.88rem]" style={CELL}>{clock(t[k], city.tz)}</td>)}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <p className="text-[0.8rem] italic" style={{ color: 'var(--text-muted)' }}>
                    
                    {t('Убакыттар телефондун өзүндө эсептелет (Дүйнөлүк мусулман лигасы, Ханафи мазхабы, интернетсиз да иштейт). Жергиликтүү мечиттин жадыбалынан 1–2 мүнөткө айырмаланышы мүмкүн. Хижрий датасы Умм аль-Кура календары боюнча.')}
                </p>
            </div>
    );
};
