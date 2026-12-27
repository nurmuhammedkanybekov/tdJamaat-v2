import React, { useState } from 'react';
import { ChevronRight, Pencil, X } from 'lucide-react';
import { t } from '../i18n';
import { go } from './route';
import { Lamp } from './Lamp';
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
const SAID: Record<Exclude<Mark, ''>, () => string> = { j: () => t('жамаат менен'), a: () => t('өзүм окудум'), q: () => t('каза болду'), x: () => t('намаз окулбаган күн') };

/** One bay of the arcade. Its columns meet the neighbour's, so the five prayers stand under one roof. A prayer lights the lamp, a prayer with the jamaat lights three. */
const Bay: React.FC<{ m: Mark; open: boolean }> = ({ m, open }) => {
    const lit = m === 'j' || m === 'a';
    return (
        <svg viewBox="0 0 100 138" aria-hidden="true">
            <path className="bay-in" d="M7 131V62C7 39 27 24 50 11C73 24 93 39 93 62V131Z" />
            <path className="bay-line" d="M0 131V60C0 34 24 18 50 3C76 18 100 34 100 60V131" />
            <path className="bay-line is-thin" d="M7 131V62C7 39 27 24 50 11C73 24 93 39 93 62V131" />
            <path className="bay-line" d="M0 60h7M93 60h7M0 131h100M0 135.5h100" />
            {(open || m) && m !== 'x' && <Lamp x={50} y={68} size={1.05} chain={45} lit={lit} glow={lit} />}
            {m === 'j' && <><Lamp x={22} y={98} size={0.55} chain={50} lit /><Lamp x={78} y={98} size={0.55} chain={50} lit /></>}
        </svg>
    );
};

export const SalahDay: React.FC<{ day: Date; now: Date; city: City; journal?: boolean }> = ({ day, now, city, journal }) => {
    const [store, update] = useSalah();
    const [chosen, setChosen] = useState<SalahPrayer | null>(null);
    const [edit, setEdit] = useState(false);
    const list = withWitr(loadQada()) ? SALAH : FIVE;
    const times = prayerTimes(city, day), isToday = dayKey(day) === dayKey(salahDay(city, now));
    const open = (p: SalahPrayer) => begun(city, day, p, now), of = (p: SalahPrayer) => markOn(store, day, p);
    const cur = isToday ? currentSalah(city, now) : null;
    const auto = (cur && !of(cur) ? cur : list.find(p => open(p) && !of(p))) ?? cur ?? 'isha';
    const p = chosen && open(chosen) ? chosen : auto, mark = of(p), editing = open(p) && (!mark || edit);
    const lit = (m: Mark) => m === 'j' || m === 'a';
    const put = (m: Mark) => { update(s => setMark(s, day, p, m)); setChosen(!journal && FIVE.every(x => lit(x === p ? m : of(x))) ? null : p); setEdit(false); };
    const empty = FIVE.filter(x => open(x) && !of(x));
    const fill = (m: Mark) => { update(s => empty.reduce((a, x) => setMark(a, day, x, m), s)); setChosen(null); };
    // the time of the current prayer has not run out, so it cannot be missed yet
    const canMiss = p !== cur && !(p === 'witr' && cur === 'isha');
    const next = journal && isToday && (mark === 'j' || mark === 'a') && p !== 'witr' && !tasbihatDone(loadPractice(), p, day);
    const whole = FIVE.every(x => lit(of(x)));
    const choices: Array<[Mark, string]> = [...(p === 'witr' ? [] : [['j', t('Жамаат менен')] as [Mark, string]]), ['a', p === 'witr' ? t('Окудум') : t('Өзүм')], ...(canMiss ? [['q', t('Каза болду')] as [Mark, string]] : [])];
    return (
        <div className={journal ? 'sd' : 'sd is-hero'}>
            <div className="sd-row" data-six={list.length > 5 || undefined} data-all={whole || undefined} role="radiogroup" aria-label={t('Намаздар')}>
                {list.map(x => {
                    const m = of(x);
                    return (
                        <button key={x} type="button" role="radio" aria-checked={x === p} disabled={!open(x)} data-m={m || undefined} data-on={x === p || undefined} data-now={x === cur || undefined} onClick={() => { setEdit(x === p && !!m && !edit); setChosen(x); }}
                            aria-label={[nameOf(x), x !== 'witr' && clock(times[x], city.tz), m && SAID[m]()].filter(Boolean).join(', ')}>
                            <Bay m={m} open={open(x)} />
                            <b className="font-display">{nameOf(x)}</b>
                            {!journal && <time className="tabular">{x === 'witr' ? '' : clock(times[x], city.tz)}</time>}
                        </button>
                    );
                })}
            </div>
            <div className="sd-line" data-many={choices.length > 2 || !!mark || undefined} data-edit={editing || undefined} aria-live="polite">
                <button type="button" className="ch-row" disabled={!mark} aria-expanded={mark ? editing : undefined} onClick={() => setEdit(e => !e)}>
                    {journal && <span className="ch-time tabular">{clock(times[p === 'witr' ? 'isha' : p], city.tz)}</span>}
                    <span className="ch-what"><b className="font-display">{nameOf(p)}</b>{mark && <small>{whole && !journal && !chosen ? t('беш намаз тең окулду') : SAID[mark]()}</small>}</span>
                    {mark ? <Pencil className="ch-pen w-3.5 h-3.5" aria-label={t('Оңдоо')} /> : <i aria-hidden="true" />}
                </button>
                {editing && (
                    <div className="sd-edit">
                        <div className="sd-seg" role="radiogroup" aria-label={nameOf(p)}>
                            {choices.map(([m, label]) => <button key={m} type="button" role="radio" aria-checked={mark === m} data-m={m} onClick={() => put(m)}>{label}</button>)}
                        </div>
                        {mark && <button type="button" className="ch-del" onClick={() => put('')}><X className="w-3.5 h-3.5" />{t('Белгини алуу')}</button>}
                    </div>
                )}
                {next && !editing && <button type="button" className="sd-next" onClick={() => go(`#/tasbihat/${p}`)}>{t('Тасбихат')}<ChevronRight className="w-4 h-4" /></button>}
            </div>
            {journal && !isToday && empty.length > 1 && (
                <div className="sd-fill">
                    <button type="button" onClick={() => fill('a')}>{t('Калганын да окугам')}</button>
                    <button type="button" onClick={() => fill('x')}>{t('Намаз окулбаган күн')}</button>
                </div>
            )}
        </div>
    );
};
