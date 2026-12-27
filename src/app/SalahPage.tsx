import React, { memo, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Lock } from 'lucide-react';
import type { Theme } from '../theme';
import { dateLocale, figure, t } from '../i18n';
import { AppFrame, Section } from './AppFrame';
import { go } from './route';
import { SalahDay } from './SalahDay';
import { useSalah } from './salahStore';
import { useNow } from '../hooks/useNow';
import { loadCity } from '../utils/city';
import { PRAYER_NAMES } from '../utils/prayer';
import type { Mark, SalahStore } from '../utils/salah';
import { FIVE, fullRow, markOn, missedIn, salahDay, sumOf } from '../utils/salah';
import { dayKey } from '../utils/zikr';

const KY_MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
const monthName = (d: Date) => `${cap(dateLocale() ? d.toLocaleDateString(dateLocale()!, { month: 'long' }) : KY_MONTHS[d.getMonth()])} ${d.getFullYear()}`;
const WEEK = () => [t('Дш'), t('Шш'), t('Шр'), t('Бш'), t('Жм'), t('Иш'), t('Жк')];
const WD = () => [t('жекшемби'), t('дүйшөмбү'), t('шейшемби'), t('шаршемби'), t('бейшемби'), t('жума'), t('ишемби')];
const dayName = (d: Date) => cap(dateLocale() ? d.toLocaleDateString(dateLocale()!, { weekday: 'long', day: 'numeric', month: 'long' }) : `${d.getDate()}-${KY_MONTHS[d.getMonth()]}, ${WD()[d.getDay()]}`);

const ARCS = FIVE.map((_, i) => {
    const at = (deg: number) => { const a = ((deg - 90) * Math.PI) / 180; return `${(20 + 16 * Math.cos(a)).toFixed(2)} ${(20 + 16 * Math.sin(a)).toFixed(2)}`; };
    return `M${at(i * 72 + 9)} A16 16 0 0 1 ${at(i * 72 + 63)}`;
});
/** A day as five arcs, the first prayer at the top and on clockwise. */
const Ring = memo<{ marks: string; n: number }>(({ marks, n }) => (
    <svg viewBox="0 0 40 40" aria-hidden="true">{ARCS.map((d, i) => <path key={i} d={d} data-m={marks[i]} />)}<text x="20" y="24.6" textAnchor="middle">{n}</text></svg>
));
Ring.displayName = 'Ring';
const marksOf = (s: SalahStore, d: Date) => FIVE.map(p => (markOn(s, d, p) || '-') as Mark | '-').join('');

export const SalahPage: React.FC<{ arg: string | null; theme: Theme; onToggleTheme: () => void }> = ({ arg, theme, onToggleTheme }) => {
    const [store] = useSalah();
    const now = useNow(30_000), city = loadCity();
    const todayK = dayKey(salahDay(city, now)), today = useMemo(() => new Date(`${todayK}T12:00:00`), [todayK]);
    const [day, setDay] = useState(() => (arg && /^\d{4}-\d{2}-\d{2}$/.test(arg) && arg < todayK ? new Date(`${arg}T12:00:00`) : today));
    const [month, setMonth] = useState(() => new Date(day.getFullYear(), day.getMonth(), 1, 12));
    const top = useRef<HTMLElement>(null);
    const days = useMemo(() => Array.from({ length: new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate() }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1, 12)), [month]);
    const sum = sumOf(store, days), row = fullRow(store, today), owed = Object.values(missedIn(store)).reduce((a, b) => a + b, 0);
    const pick = (d: Date) => { setDay(d); top.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); };
    const move = (n: number) => { const d = new Date(day.getFullYear(), day.getMonth(), day.getDate() + n, 12); if (dayKey(d) <= todayK) { setDay(d); setMonth(new Date(d.getFullYear(), d.getMonth(), 1, 12)); } };
    const last = month.getFullYear() === today.getFullYear() && month.getMonth() === today.getMonth();
    const key = dayKey(day);
    return (
        <AppFrame page="salah" title={t('Намаз күндөлүгү')} theme={theme} onToggleTheme={onToggleTheme}>
            <div className="max-w-[40rem] mx-auto pt-4">
                <section ref={top} style={{ scrollMarginTop: '5rem' }}>
                    <div className="fm-head">
                        <button type="button" onClick={() => move(-1)} aria-label={t('Мурунку күн')}><ChevronLeft className="w-5 h-5" /></button>
                        <span aria-live="polite"><b className="font-display">{key === todayK ? t('Бүгүн') : dayName(day)}</b>{key === todayK ? <small>{dayName(day)}</small> : <button type="button" className="sp-back" onClick={() => { setDay(today); setMonth(new Date(today.getFullYear(), today.getMonth(), 1, 12)); }}>{t('Бүгүнгө кайтуу')}</button>}</span>
                        <button type="button" onClick={() => move(1)} disabled={key >= todayK} aria-label={t('Кийинки күн')}><ChevronRight className="w-5 h-5" /></button>
                    </div>
                    <SalahDay key={key} day={day} now={now} city={city} journal />
                </section>

                <Section eyebrow={t('Ай')}>
                    <div className="fm-head">
                        <button type="button" onClick={() => setMonth(m => new Date(m.getFullYear(), m.getMonth() - 1, 1, 12))} aria-label={t('Мурунку ай')}><ChevronLeft className="w-5 h-5" /></button>
                        <span aria-live="polite"><b className="font-display">{monthName(month)}</b></span>
                        <button type="button" disabled={last} onClick={() => setMonth(m => new Date(m.getFullYear(), m.getMonth() + 1, 1, 12))} aria-label={t('Кийинки ай')}><ChevronRight className="w-5 h-5" /></button>
                    </div>
                    <div className="sp-grid">
                        {WEEK().map(w => <small key={w} aria-hidden="true">{w}</small>)}
                        {days.map((d, i) => { const k = dayKey(d), m = marksOf(store, d), n = [...m].filter(x => x === 'j' || x === 'a').length; return <button key={k} type="button" disabled={k > todayK} data-on={k === key || undefined} data-full={n === 5 || undefined} style={i ? undefined : { gridColumnStart: ((d.getDay() + 6) % 7) + 1 }} onClick={() => pick(d)} aria-label={t('{0}, 5 намаздан {1} окулду', dayName(d), n)} aria-pressed={k === key}><Ring marks={m} n={d.getDate()} /></button>; })}
                    </div>
                    <p className="sp-key"><span data-m="j">{t('жамаат менен')}</span><span data-m="a">{t('өзүм')}</span><span data-m="q">{t('каза болду')}</span></p>
                </Section>

                {(sum.marked > 0 || row > 0) && (
                    <Section eyebrow={t('Кандай баратам')}>
                        <dl className="sp-sums">
                            <div><dd className="font-display tabular">{row}</dd><dt>{t('күн катары беш намаз тең')}</dt></div>
                            <div><dd className="font-display tabular">{sum.marked ? Math.round((sum.kept / sum.marked) * 100) : 0}<small>%</small></dd><dt>{t('убагында окулду')}</dt></div>
                            <div><dd className="font-display tabular">{sum.jamaat}</dd><dt>{t('жамаат менен')}</dt></div>
                        </dl>
                        {sum.weak && <p className="qd-line">{t('Бул айда көбүнчө {0} калып жатат. Ошол намазга ойготкуч же эскертүү коюп көрүңүз.', PRAYER_NAMES[sum.weak as 'fajr'])}</p>}
                    </Section>
                )}

                <button type="button" className="qd-edit" onClick={() => go('#/kaza')}><span>{t('Каза намаздар')}<small className="sp-sub">{owed ? t('Ушул күндөлүктөн {0} намаз кошулду', figure(owed)) : t('Окулбай калган намаз ошол жакка өзү кошулат')}</small></span><ChevronRight className="w-4 h-4" /></button>
                <p className="sp-lock"><Lock className="w-3.5 h-3.5" />{t('Колдонмодо бул күндөлүктү сизден башка эч ким көрбөйт. Капитан да, админ да.')}</p>
            </div>
        </AppFrame>
    );
};
