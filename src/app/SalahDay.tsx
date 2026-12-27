import React, { useState } from 'react';
import { Check, CheckCheck, ChevronRight, Minus, Undo2 } from 'lucide-react';
import { t } from '../i18n';
import { go } from './route';
import type { City } from '../utils/prayer';
import { PRAYER_NAMES, clock, prayerTimes } from '../utils/prayer';
import type { Mark, SalahPrayer } from '../utils/salah';
import { FIVE, SALAH, begun, currentSalah, markOn, salahDay, setMark } from '../utils/salah';
import { dayKey } from '../utils/zikr';
import { withWitr } from '../utils/qada';
import { loadQada } from './qadaStore';
import { loadPractice, tasbihatDone } from './practice';
import { useSalah } from './salahStore';

const nameOf = (p: SalahPrayer) => (p === 'witr' ? t('Витир') : PRAYER_NAMES[p]);
const SAID: Record<Exclude<Mark, ''>, () => string> = { j: () => t('жамаат менен окулду'), a: () => t('намаз окулду'), q: () => t('окулбай калды, казага кошулду'), x: () => t('намаз окулбаган күн') };

/** Five arches, one for each prayer. The one that is on now is already chosen, so a prayer is one tap. */
export const SalahDay: React.FC<{ day: Date; now: Date; city: City; journal?: boolean }> = ({ day, now, city, journal }) => {
    const [store, update] = useSalah();
    const [chosen, setChosen] = useState<SalahPrayer | null>(null);
    const [changing, setChanging] = useState(false);
    const list = withWitr(loadQada()) ? SALAH : FIVE;
    const times = prayerTimes(city, day), isToday = dayKey(day) === dayKey(salahDay(city, now));
    const open = (p: SalahPrayer) => begun(city, day, p, now), of = (p: SalahPrayer) => markOn(store, day, p);
    const cur = isToday ? currentSalah(city, now) : null;
    const auto = (cur && !of(cur) ? cur : list.find(p => open(p) && !of(p))) ?? cur ?? 'isha';
    const p = chosen && open(chosen) ? chosen : auto, mark = of(p);
    const put = (m: Mark) => { update(s => setMark(s, day, p, m)); setChosen(p); setChanging(false); };
    const all = FIVE.every(x => of(x) === 'j' || of(x) === 'a');
    const empty = FIVE.filter(x => open(x) && !of(x));
    const fill = (m: Mark) => { update(s => empty.reduce((a, x) => setMark(a, day, x, m), s)); setChosen(null); };
    // the time of the current prayer has not run out, so it cannot be missed yet
    const canMiss = p !== cur && !(p === 'witr' && cur === 'isha');
    const steps = isToday && (mark === 'j' || mark === 'a') && p !== 'witr' && !tasbihatDone(loadPractice(), p, day);
    return (
        <div className="sd">
            <div className="sd-row" data-six={list.length > 5 || undefined} role="radiogroup" aria-label={t('Намаздар')} style={{ gridTemplateColumns: `minmax(0, 1.34fr) repeat(${list.length - 1}, minmax(0, 1fr))` }}>
                {list.map(x => {
                    const m = of(x);
                    return (
                        <button key={x} type="button" role="radio" aria-checked={x === p} disabled={!open(x)} data-m={m || undefined} data-on={x === p || undefined} data-now={x === cur || undefined} onClick={() => { setChosen(x); setChanging(false); }}
                            aria-label={`${nameOf(x)}${m ? `, ${SAID[m]()}` : ''}`}>
                            <i aria-hidden="true">{m === 'j' ? <CheckCheck className="w-5 h-5" strokeWidth={1.8} /> : m === 'a' ? <Check className="w-5 h-5" strokeWidth={1.8} /> : m === 'q' || m === 'x' ? <Minus className="w-4 h-4" strokeWidth={1.8} /> : null}</i>
                            <b>{nameOf(x)}</b>
                            <small className="tabular">{clock(times[x === 'witr' ? 'isha' : x], city.tz)}</small>
                        </button>
                    );
                })}
            </div>
            <div className="sd-panel" aria-live="polite">
                {open(p) && (!mark || changing) ? (<>
                    <span className="sd-q"><b className="font-display">{nameOf(p)}</b></span>
                    <span className="sd-acts">
                        {p !== 'witr' && <button type="button" className="is-main" onClick={() => put('j')}><CheckCheck className="w-4 h-4" />{t('Жамаат менен')}</button>}
                        <button type="button" className={p === 'witr' ? 'is-main' : ''} onClick={() => put('a')}><Check className="w-4 h-4" />{p === 'witr' ? t('Окуп койдум') : t('Өзүм окудум')}</button>
                        {canMiss && <button type="button" className="is-miss" onClick={() => put('q')}>{t('Окулбай калды')}</button>}
                        {changing && <button type="button" className="is-miss" onClick={() => put('')}>{t('Белгини алуу')}</button>}
                    </span>
                </>) : mark ? (<>
                    <span className="sd-q"><b className="font-display">{nameOf(p)}</b><small>{SAID[mark]()}</small></span>
                    <span className="sd-acts">
                        {steps && <button type="button" onClick={() => go(`#/tasbihat/${p}`)}>{t('Эми тасбихат')}<ChevronRight className="w-4 h-4" /></button>}
                        <button type="button" className="is-miss" onClick={() => setChanging(true)}><Undo2 className="w-4 h-4" />{t('Өзгөртүү')}</button>
                    </span>
                </>) : <span className="sd-q"><small>{t('Бул күндүн намазы кире элек')}</small></span>}
            </div>
            {all && <p className="sd-all">{t('Беш намаз тең окулду. Аллах кабыл кылсын.')}</p>}
            {journal && !isToday && empty.length > 1 && (
                <div className="sd-fill">
                    <button type="button" onClick={() => fill('a')}>{t('Калганын да окугам')}</button>
                    <button type="button" onClick={() => fill('x')}>{t('Намаз окулбаган күн')}<small>{t('аялдар үчүн, каза болбойт')}</small></button>
                </div>
            )}
        </div>
    );
};
