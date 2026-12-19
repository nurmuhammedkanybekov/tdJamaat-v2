// Choosing the city (from My Day): a search, "my location", the cities by
// country with today's Fajr and Maghrib beside each, and the way to the full
// timetable. The timetable itself lives on one page only (#/namaz).
import React, { useMemo, useState } from 'react';
import { Check, ChevronRight, LocateFixed, Loader2, Search } from 'lucide-react';
import type { City } from '../utils/prayer';
import { CITIES, clock, prayerTimes } from '../utils/prayer';
import { loadCity, locate, saveCity } from '../utils/city';
import { Sheet } from './ui';
import { t } from '../i18n';

const GROUPS: Array<[City['region'], () => string]> = [['hu', () => t('Венгрия')], ['kg', () => t('Кыргызстан')], ['world', () => t('Башка шаарлар')]];

export const CitySheet: React.FC<{ onClose: () => void; onCityChange?: (c: City) => void; onTimetable?: () => void }> = ({ onClose, onCityChange, onTimetable }) => {
    const [city, setCity] = useState<City>(loadCity);
    const [q, setQ] = useState('');
    const [finding, setFinding] = useState(false);
    const [failed, setFailed] = useState(false);
    const now = useMemo(() => new Date(), []);
    const pick = (c: City) => { setCity(c); saveCity(c); onCityChange?.(c); window.setTimeout(onClose, 180); };
    const here = async () => { setFinding(true); setFailed(false); const c = await locate(); setFinding(false); if (c) pick(c); else setFailed(true); };
    const needle = q.trim().toLowerCase();
    const shown = CITIES.filter(c => !needle || c.name.toLowerCase().includes(needle) || c.id.includes(needle));
    const row = (c: City) => {
        const tm = prayerTimes(c, now);
        const on = c.id === city.id;
        return (
            <li key={c.id}>
                <button type="button" className="cs-row" data-on={on || undefined} onClick={() => pick(c)} role="option" aria-selected={on}>
                    <span className="cs-gem" aria-hidden="true">{on && <Check className="w-3 h-3" strokeWidth={3} />}</span>
                    <span className="cs-name font-display">{c.name}</span>
                    <span className="cs-times tabular"><small>{t('Баг.')}</small> {clock(tm.fajr, c.tz)} <small>{t('Шам')}</small> {clock(tm.maghrib, c.tz)}</span>
                </button>
            </li>
        );
    };
    return (
        <Sheet title={t('Шаар')} onClose={onClose} width="32rem">
            <div className="cs px-5 sm:px-7 py-5">
                <p className="cs-now">{t('Азыр: {0}', city.name)}{city.id === 'here' && <span className="tabular"> · {city.lat.toFixed(2)}°, {city.lng.toFixed(2)}°</span>}</p>
                <label className="cs-search"><Search className="w-4 h-4" /><input value={q} onChange={e => setQ(e.target.value)} placeholder={t('Шаарды издөө')} aria-label={t('Шаарды издөө')} /></label>
                <button type="button" className="cs-here" onClick={here} disabled={finding}>
                    {finding ? <Loader2 className="w-4 h-4 animate-spin" /> : <LocateFixed className="w-4 h-4" />}
                    <span className="flex-1 text-left"><b>{t('Менин жайгашкан жерим')}</b><small>{t('телефондун өзү эсептейт, эч жакка жиберилбейт')}</small></span>
                </button>
                {failed && <p className="lg-error mt-2">{t('Жайгашкан жерди алуу мүмкүн болгон жок. Телефондун жөндөөсүнөн бул сайтка уруксат бериңиз же шаарды тизмеден тандаңыз.')}</p>}
                {GROUPS.map(([g, name]) => {
                    const list = shown.filter(c => c.region === g);
                    if (!list.length) return null;
                    return (
                        <section key={g} className="cs-group">
                            <div className="eyebrow">{name()}</div>
                            <ul role="listbox" aria-label={name()}>{list.map(row)}</ul>
                        </section>
                    );
                })}
                {shown.length === 0 && <p className="text-center italic py-6" style={{ color: 'var(--text-muted)' }}>{t('Табылган жок')}</p>}
                {onTimetable && <button type="button" className="cs-more" onClick={onTimetable}>{t('Бүгүнкү жана жети күндүк толук жадыбал')}<ChevronRight className="w-4 h-4" /></button>}
            </div>
        </Sheet>
    );
};
