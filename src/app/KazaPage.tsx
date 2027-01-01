import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { CalendarCheck2, ChevronRight, Minus, MoonStar, Pencil, Plus, Undo2 } from 'lucide-react';
import type { Theme } from '../theme';
import { dateLocale, figure, t } from '../i18n';
import { AppFrame } from './AppFrame';
import { Part } from './DayParts';
import { go } from './route';
import { Lamp } from './Lamp';
import { Horn } from '../components/Ornament';
import { Sheet } from '../components/ui';
import { useNow } from '../hooks/useNow';
import { loadCity } from '../utils/city';
import { PRAYER_NAMES, clock } from '../utils/prayer';
import { currentPrayer } from './tasbihat';
import { dayKey } from '../utils/zikr';
import type { Counts, QadaPrayer, QadaStore } from '../utils/qada';
import type { QadaView, Road } from '../utils/qada';
import { FARD, MAX_OWED, QADA_PRAYERS, closedNow, closedTimes, daysDone, daysToFinish, estimate, prayed, prayedDay, qadaView, realPace, roadOf, setLeft, withWitr } from '../utils/qada';
import { useQada } from './qadaStore';

const KY_IN = ['январында', 'февралында', 'мартында', 'апрелинде', 'майында', 'июнунда', 'июлунда', 'августунда', 'сентябрында', 'октябрында', 'ноябрында', 'декабрында'];
const longDate = (d: Date) => (dateLocale() ? d.toLocaleDateString(dateLocale()!, { day: 'numeric', month: 'long', year: 'numeric' }).replace(/\s*г\.$/, ' года') : `${d.getFullYear()}-жылдын ${d.getDate()}-${KY_IN[d.getMonth()]}`);
const qadaName = (p: QadaPrayer) => (p === 'witr' ? t('Витир') : PRAYER_NAMES[p]);
const PACES = [1, 2, 3, 5];

const NumberField: React.FC<{ label: string; value: number; onChange: (n: number) => void; max?: number; hint?: string }> = ({ label, value, onChange, max = MAX_OWED, hint }) => {
    const set = (n: number) => onChange(Math.max(0, Math.min(max, n)));
    return (
        <div className="qd-field">
            <span className="qd-field-l">{label}{hint && <small>{hint}</small>}</span>
            <span className="qd-step">
                <button type="button" onClick={() => set(value - 1)} disabled={value <= 0} aria-label={t('{0}, бирге азайтуу', label)}><Minus className="w-4 h-4" /></button>
                <input inputMode="numeric" className="font-display tabular" value={value || ''} placeholder="0" aria-label={label} onFocus={e => e.target.select()} onChange={e => set(Number(e.target.value.replace(/\D/g, '').slice(0, 5)) || 0)} />
                <button type="button" onClick={() => set(value + 1)} disabled={value >= max} aria-label={t('{0}, бирге көбөйтүү', label)}><Plus className="w-4 h-4" /></button>
            </span>
        </div>
    );
};

const Setup: React.FC<{ store: QadaStore; onSave: (left: Counts, witr: boolean) => void }> = ({ store, onSave }) => {
    const view = useMemo(() => qadaView({ ...store, witr: { on: true, at: 0 } }), [store]);
    const [how, setHow] = useState<'guess' | 'know'>(view.started ? 'know' : 'guess');
    const [witr, setWitr] = useState(withWitr(store));
    const [years, setYears] = useState(0), [months, setMonths] = useState(0), [off, setOff] = useState(0);
    const [n, setN] = useState<Counts>(() => Object.fromEntries(view.rows.map(r => [r.p, r.left])));
    const list = witr ? QADA_PRAYERS : FARD;
    const days = estimate(years, months, off);
    const total = how === 'guess' ? days * list.length : list.reduce((s, p) => s + (n[p] ?? 0), 0);
    const ready = how === 'know' ? view.started || total > 0 : days > 0;
    const crown: QadaView = { ...view, rows: list.map(p => ({ p, left: how === 'guess' ? days : n[p] ?? 0, done: 0, today: 0 })), left: total, today: 0 };
    return (
        <div className="qd-setup">
            {!view.started && <Wheel v={crown} pace={1} now={null} sel={null} goal={0} label="" still />}
            <div className="qd-how" role="radiogroup" aria-label={t('Кантип эсептейбиз')}>
                <button type="button" role="radio" aria-checked={how === 'guess'} data-on={how === 'guess' || undefined} onClick={() => setHow('guess')}><b>{t('Болжолдоп')}</b></button>
                <button type="button" role="radio" aria-checked={how === 'know'} data-on={how === 'know' || undefined} onClick={() => setHow('know')}><b>{t('Санын билем')}</b></button>
            </div>
            {how === 'guess' ? (<>
                <NumberField label={t('Жылдар')} value={years} max={80} onChange={setYears} hint={t('балагаттан намаз баштаганга чейин')} />
                <NumberField label={t('Айлар')} value={months} max={11} onChange={setMonths} />
                <NumberField label={t('Айына намаз окулбаган күндөр')} value={off} max={15} onChange={setOff} hint={t('аялдар үчүн')} />
                {days > 0 && <p className="qd-sum">{t('Болжол менен {0} күндүк каза', figure(days))}</p>}
            </>) : list.map(p => <NumberField key={p} label={qadaName(p)} value={n[p] ?? 0} onChange={v => setN(x => ({ ...x, [p]: v }))} />)}
            <button type="button" className="qd-witr" role="switch" aria-checked={witr} onClick={() => setWitr(w => !w)}>
                <span><b>{t('Витирди да эсептөө')}</b></span>
                <i className="note-switch" data-on={witr || undefined} />
            </button>
            <button type="button" className="btn btn-gold qd-save" disabled={!ready} onClick={() => onSave(how === 'guess' ? Object.fromEntries(QADA_PRAYERS.map(p => [p, p === 'witr' && !witr ? 0 : days])) : n, witr)}>
                {total > 0 ? t('Сактоо, {0} намаз', figure(total)) : t('Сактоо')}
            </button>
        </div>
    );
};

// the poles of the yurt that meet the crown from outside
const POLES = Array.from({ length: 72 }, (_, i) => { const x = (i * 5 * Math.PI) / 180, c = Math.cos(x), n = Math.sin(x), far = i % 3 ? 191 : 197; return `M${(200 + 183 * c).toFixed(1)} ${(200 + 183 * n).toFixed(1)}L${(200 + far * c).toFixed(1)} ${(200 + far * n).toFixed(1)}`; }).join('');

/** The crown of a yurt with a sector for each prayer. A tap on a sector is one prayer made up, and a piece of its rim lights up. */
const Wheel: React.FC<{ v: QadaView; pace: number; now: QadaPrayer | null; sel: QadaPrayer | null; goal: number; label: string; still?: boolean; onTap?: (p: QadaPrayer) => void }> = ({ v, pace, now, sel, goal, label, still, onTap }) => {
    const n = v.rows.length, span = 360 / n, id = useId();
    const at = (r: number, deg: number) => { const x = ((deg - 90) * Math.PI) / 180; return [200 + r * Math.cos(x), 200 + r * Math.sin(x)] as const; };
    const P = (r: number, deg: number) => at(r, deg).map(k => k.toFixed(2)).join(' ');
    const arc = (r: number, a: number, b: number) => `M${P(r, a)}A${r} ${r} 0 0 1 ${P(r, b)}`;
    return (
        <svg viewBox="0 0 400 400" className={`wh ${still ? 'is-still' : ''}`} role={still ? undefined : 'group'} aria-hidden={still || undefined} aria-label={still ? undefined : t('Каза намаздар')}>
            <defs>
                <radialGradient id={`${id}l`}><stop offset=".3" stopColor="var(--gold)" stopOpacity=".5" /><stop offset="1" stopColor="var(--gold)" stopOpacity="0" /></radialGradient>
            </defs>
            <path d={POLES} className="wh-poles" />
            <circle cx="200" cy="200" r="180" className="wh-hoop" />
            <circle cx="200" cy="200" r="153" className="wh-hoop is-thin" />
            <circle cx="200" cy="200" r="152" fill={`url(#${id}l)`} className="wh-light" style={{ opacity: still ? 0.35 : 0.22 + 0.78 * Math.min(1, goal ? v.today / goal : 0) }} />
            {v.rows.map((r, i) => {
                const a = i * span, b = a + span, mid = a + span / 2, pieces = Math.max(1, Math.min(pace, r.left + r.today)), step = (span - 7) / pieces, [x, y] = at(114, mid);
                const tap = () => { if (r.left) onTap?.(r.p); };
                return (
                    <g key={r.p} className="wh-sector" role={still ? undefined : 'button'} tabIndex={r.left && !still ? 0 : -1} aria-disabled={!r.left || undefined} aria-label={t('{0} казасын окудум', qadaName(r.p))} data-now={r.p === now || undefined} data-sel={r.p === sel || undefined} data-none={!r.left || undefined}
                        onClick={tap} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(); } }}>
                        <path d={`M${P(66, a)}L${P(180, a)}A180 180 0 0 1 ${P(180, b)}L${P(66, b)}A66 66 0 0 0 ${P(66, a)}Z`} className="wh-field" />
                        {Array.from({ length: pieces }, (_, k) => <path key={k} d={arc(166.5, a + 3.5 + k * step + (k ? 1.8 : 0), a + 3.5 + (k + 1) * step - (k < pieces - 1 ? 1.8 : 0))} className="wh-piece" data-full={k < r.today || undefined} />)}
                        <text x={x} y={y - 8} className="wh-name">{qadaName(r.p)}</text>
                        <text x={x} y={y + 24} className="wh-n">{figure(r.left)}</text>
                    </g>
                );
            })}
            {v.rows.map((r, i) => <g key={r.p} className="wh-rib" transform={`rotate(${i * span} 200 200)`}><path d="M196.5 135C197.5 105 195 75 191 47M203.5 135C202.5 105 205 75 209 47" /><path className="is-horn" d="M200 72V56C200 49.5 190 48.5 188.5 55C187.6 59.5 193.5 61 194 57M200 56C200 49.5 210 48.5 211.5 55C212.4 59.5 206.5 61 206 57" /></g>)}
            <circle cx="200" cy="200" r="66" className="wh-heart" />
            <circle cx="200" cy="200" r="60.5" className="wh-hoop is-thin" />
            {still ? <><text x="200" y="212" className="wh-all">{figure(v.left)}</text><text x="200" y="238" className="wh-goal">{t('намаз калды')}</text></> : <>
                <text x="200" y="172" className="wh-day">{label}</text>
                <text x="200" y="219" className="wh-today">{v.today}</text>
                <text x="200" y="242" className="wh-goal">{v.today >= goal ? t('максат толду') : t('{0} ичинен', goal)}</text>
            </>}
        </svg>
    );
};

const ARCH = 'M0 28V12C0 7 5 3.6 10 0.8C15 3.6 20 7 20 12V28';
/** Every arch is a month of missed prayers, and a finished one has its lamp lit. The last arch carries the crescent. */
const RoadMap: React.FC<{ road: Road; end: string | null; children?: React.ReactNode }> = ({ road, end, children }) => {
    const many = road.all > 72, shown = Math.min(road.all, 720), done = road.unit === 'month' ? t('{0} айдын {1} бүттү', road.all, road.full) : t('{0} күндүн {1} бүттү', road.all, road.full);
    return (
        <Part title={t('План')}>
            {children}
            {end && <p className="qd-end">{t('{0} бүтөт', end)}</p>}
            <div className="qd-road" data-many={many || undefined} role="img" aria-label={done}>
                {Array.from({ length: shown }, (_, i) => {
                    const k = i < road.full ? 1 : i === road.full ? road.part : 0;
                    return (
                        <svg key={i} viewBox="0 0 20 28" data-next={i === road.full || undefined} data-full={k === 1 || undefined}>
                            <path className="rd-in" d={`${ARCH}Z`} />
                            {k > 0 && k < 1 && <rect x="1" width="18" y={27 - 19 * k} height={19 * k} />}
                            {k === 1 && !many && <Lamp x={10} y={14} size={0.36} chain={9} lit />}
                            <path d={`${ARCH}M0 27.5H20`} />
                            {i === shown - 1 && <path className="rd-moon" d="M11.6 -6.6A3 3 0 1 0 11.6 -1.4A3.5 3.5 0 0 1 11.6 -6.6Z" />}
                        </svg>
                    );
                })}
            </div>
            <p className="qd-ends"><span>{road.unit === 'month' ? t('Ар бир арка бир айлык каза') : t('Ар бир арка бир күндүк каза')}</span><span>{done}</span></p>
        </Part>
    );
};

const CLOSED: Record<string, () => string> = { sunrise: () => t('Күн чыгып жатканда'), zenith: () => t('Күн төбөгө келгенде'), sunset: () => t('Күн батып жатканда') };

const Rules: React.FC<{ now: Date }> = ({ now }) => {
    const city = loadCity();
    return (
        <details className="gp qd-more">
            <summary>{t('Казанын эрежелери')}<ChevronRight className="w-4 h-4" /></summary>
            <ul className="qd-times">{closedTimes(city, now).map(c => <li key={c.k}><span>{CLOSED[c.k]()}</span><b className="tabular">{clock(c.from, city.tz)}–{clock(c.to, city.tz)}</b></li>)}</ul>
            <p>{t('Ушул үч учурда каза окулбайт, калган убакытта окулат.')}</p>
            <p>{t('Беш парз менен витирдин казасы окулат, сүннөттүкү окулбайт.')}</p>
            <p>{t('Күнүн билбесеңиз, «окубай калган биринчи багымдатым» деп ниет кыласыз.')}</p>
            <p>{t('Алты парздан азы ирети менен, кезектеги намаздан мурун окулат.')}</p>
            <p>{t('Сапарда калган төрт рекет үйдө да эки рекет окулат.')}</p>
            <p className="qd-src">{t('Ханафи мазхабы боюнча.')} <a href="https://islamqa.org/hanafi/seekersguidance-hanafi/167810/making-up-years-of-missed-prayers/" target="_blank" rel="noreferrer">SeekersGuidance</a>, <a href="https://www.islamveihsan.com/kaza-namazi-nasil-kilinir.html" target="_blank" rel="noreferrer">İslam ve İhsan</a></p>
        </details>
    );
};

export const KazaPage: React.FC<{ theme: Theme; onToggleTheme: () => void }> = ({ theme, onToggleTheme }) => {
    const [store, update] = useQada();
    const now = useNow(30_000);
    const [dayAt, setDayAt] = useState(0);
    const WD = [t('Жк'), t('Дш'), t('Шш'), t('Шр'), t('Бш'), t('Жм'), t('Иш')];
    const week = daysDone(store, 7, now), picked = week[6 - dayAt].d, today = dayAt === 0;
    const on = today ? now : picked;
    const v = qadaView(store, on);
    const [editing, setEditing] = useState(false);
    const [chosen, setChosen] = useState<QadaPrayer | null>(null);
    const [last, setLast] = useState<{ text: string; back: (s: QadaStore) => QadaStore } | null>(null);
    const timer = useRef(0);
    useEffect(() => () => window.clearTimeout(timer.current), []);
    const act = (text: string, f: (s: QadaStore) => QadaStore, back: (s: QadaStore) => QadaStore) => {
        update(f); setLast({ text, back });
        window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setLast(null), 7000);
    };
    const city = loadCity();
    const closed = closedNow(city, now);
    const pace = store.plan?.days ?? 1;
    const goal = Math.min(v.today + v.left, pace * v.rows.length);
    const finish = new Date(now.getTime() + Math.max(0, daysToFinish(v, pace) - 1) * 86400000);
    const road = roadOf(v), real = realPace(store, now);
    const nowRow = today && !closed ? v.rows.find(r => r.p === (currentPrayer(city, now) as QadaPrayer) && r.left > 0)?.p ?? null : null;
    const row = v.rows.find(r => r.p === chosen) ?? v.rows.find(r => r.p === nowRow) ?? v.rows.find(r => r.left > 0) ?? v.rows[0];
    const speed = real > 0 && Math.abs(real - pace * v.rows.length) >= 1 ? real : 0;
    const end = speed ? new Date(now.getTime() + (v.left / speed) * 86400000) : finish;
    const tap = (p: QadaPrayer) => { setChosen(p); act(t('{0} казасы окулду', qadaName(p)), s => prayed(s, p, 1, on), s => prayed(s, p, -1, on)); };
    const canDay = v.rows.filter(r => r.left > 0);
    const save = (left: Counts, witr: boolean) => { update(s => ({ ...setLeft(s, left), witr: { on: witr, at: Date.now() } })); setEditing(false); window.scrollTo(0, 0); };

    return (
        <AppFrame page="kaza" title={t('Каза намаздар')} sub={t('Калган намаздардын эсеби жана күндүк максат')} theme={theme} onToggleTheme={onToggleTheme}>
            <div className="max-w-[42rem] mx-auto pt-4 qd sheets">
                {!v.started ? <Setup store={store} onSave={save} /> : (<>
                    {v.left > 0 ? (<>
                        <p className="qd-total"><b className="font-display tabular">{figure(v.left)}</b><span>{t('намаз калды')}</span></p>
                        {!(closed && today) && <p className="qd-tip">{t('Окудуңузбу? Намаздын атын басыңыз.')}</p>}
                        {closed && today && <p className="qd-shut" role="status">{t('{0}. {1} кийин окулат', CLOSED[closed.k](), clock(closed.to, city.tz))}</p>}
                        <Wheel v={v} pace={pace} now={nowRow} sel={row.p} goal={goal} label={today ? t('БҮГҮН') : `${WD[picked.getDay()]} ${picked.getDate()}`} onTap={tap} />
                        <div className="gp qd-row">
                            <span className="qd-row-t"><b className="font-display">{qadaName(row.p)}</b><small>{today ? t('бүгүн окулганы') : t('ушул күнү окулганы')}</small></span>
                            <span className="ch-step">
                                <button type="button" disabled={!row.today} onClick={() => { setChosen(row.p); update(s => prayed(s, row.p, -1, on)); }} aria-label={t('{0}, бүгүнкүнү бирге азайтуу', qadaName(row.p))}><Minus className="w-4 h-4" /></button>
                                <em className="font-display tabular" aria-live="polite">{row.today}</em>
                                <button type="button" disabled={!row.left} onClick={() => tap(row.p)} aria-label={t('{0} казасын окудум', qadaName(row.p))}><Plus className="w-4 h-4" /></button>
                            </span>
                        </div>
                        {canDay.length > 1 && <button type="button" className="qd-all" onClick={() => act(t('Бир күндүк каза окулду'), s => prayedDay(s, on), s => canDay.reduce((x, r) => prayed(x, r.p, -1, on), s))}><Plus className="w-4 h-4" />{t('Бир күндүн баары, {0} намаз', canDay.length)}</button>}
                    </>) : (
                        <section className="qd-hero"><Horn size={40} strokeWidth={3} /><div className="qd-n is-done font-display">{t('Каза калган жок')}</div><p className="qd-line">{t('Аллах кабыл кылсын.')}</p></section>
                    )}
                    <Part title={t('Акыркы жети күн')} hint={t('Белгилебей калган күнүңүздү тандаңыз.')}>
                    <div className="qd-week" role="radiogroup" aria-label={t('Күн')}>
                        {week.map((x, i) => <button key={dayKey(x.d)} type="button" role="radio" aria-checked={6 - i === dayAt} data-on={6 - i === dayAt || undefined} data-full={x.n >= pace * v.rows.length || undefined} data-some={x.n > 0 || undefined} onClick={() => setDayAt(6 - i)} aria-label={t('{0}-күнү {1} каза', x.d.getDate(), x.n)}><small>{WD[x.d.getDay()]}</small><b className="tabular">{x.d.getDate()}</b><i className="tabular">{x.n || ''}</i></button>)}
                    </div>
                    </Part>

                    <RoadMap road={road} end={v.left > 0 ? longDate(end) : null}>
                        {v.left > 0 && (
                            <div className="qd-pace">
                                <span>{t('Күнүнө канча күндүк каза окуйсуз?')}</span>
                                <div className="sd-seg" role="radiogroup" aria-label={t('Күндүк максат')}>
                                    {PACES.map(n => <button key={n} type="button" role="radio" aria-checked={pace === n} onClick={() => update(s => ({ ...s, plan: { days: n, at: Date.now() } }))}>{t('{0|күндүк|күндүк}', n)}</button>)}
                                </div>
                            </div>
                        )}
                    </RoadMap>
                    <nav className="gp qd-doors">
                        <button type="button" onClick={() => go('#/salah')}><CalendarCheck2 strokeWidth={1.3} /><span>{t('Намаз күндөлүгү')}</span></button>
                        <button type="button" onClick={() => go('#/orozo')}><MoonStar strokeWidth={1.3} /><span>{t('Каза орозолор')}</span></button>
                        <button type="button" onClick={() => setEditing(true)}><Pencil strokeWidth={1.3} /><span>{t('Санды оңдоо')}</span></button>
                    </nav>
                </>)}
                <Rules now={now} />
            </div>
            {last && (
                <div className="notes-undo pop-in" role="status">
                    <span>{last.text}</span>
                    <button type="button" onClick={() => { update(last.back); setLast(null); }}><Undo2 className="w-4 h-4" />{t('Кайтарып алуу')}</button>
                </div>
            )}
            {editing && <Sheet title={t('Калган каза')} onClose={() => setEditing(false)} width="32rem"><div className="px-5 sm:px-7 py-4"><Setup store={store} onSave={save} /></div></Sheet>}
        </AppFrame>
    );
};
