import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Minus, Plus, Undo2 } from 'lucide-react';
import type { Theme } from '../theme';
import { dateLocale, figure, t } from '../i18n';
import { AppFrame, Section } from './AppFrame';
import { go } from './route';
import { Horn } from '../components/Ornament';
import { Sheet } from '../components/ui';
import { useNow } from '../hooks/useNow';
import { loadCity } from '../utils/city';
import { PRAYER_NAMES, clock } from '../utils/prayer';
import { currentPrayer } from './tasbihat';
import { dayKey } from '../utils/zikr';
import type { Counts, QadaPrayer, QadaStore } from '../utils/qada';
import type { QadaView, Road } from '../utils/qada';
import { FARD, MAX_OWED, QADA_PRAYERS, closedNow, closedTimes, daysDone, daysToFinish, estimate, missedOne, prayed, prayedDay, qadaView, realPace, roadOf, setLeft, withWitr } from '../utils/qada';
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
    return (
        <div className="qd-setup">
            <div className="qd-how" role="radiogroup" aria-label={t('Кантип эсептейбиз')}>
                <button type="button" role="radio" aria-checked={how === 'guess'} data-on={how === 'guess' || undefined} onClick={() => setHow('guess')}><b>{t('Болжолдоп')}</b><small>{t('канча жыл окубаганым боюнча')}</small></button>
                <button type="button" role="radio" aria-checked={how === 'know'} data-on={how === 'know' || undefined} onClick={() => setHow('know')}><b>{t('Санын билем')}</b><small>{t('ар бир намаздын санын жазам')}</small></button>
            </div>
            {how === 'guess' ? (<>
                <NumberField label={t('Жылдар')} value={years} max={80} onChange={setYears} hint={t('балагатка жеткенден намазды үзбөй окуй баштаганга чейин')} />
                <NumberField label={t('Айлар')} value={months} max={11} onChange={setMonths} />
                <NumberField label={t('Айына намаз окулбаган күндөр')} value={off} max={15} onChange={setOff} hint={t('Аялдар үчүн. Ал күндөрдүн намазы каза болбойт')} />
                {days > 0 && <p className="qd-sum">{t('Болжол менен {0} күндүк каза', figure(days))}</p>}
                {view.started && view.left > 0 && days > 0 && <p className="qd-warn">{t('Азыркы сандын ордуна ушул сан жазылат. Окугандарыңыздын тарыхы сакталат.')}</p>}
            </>) : list.map(p => <NumberField key={p} label={qadaName(p)} value={n[p] ?? 0} onChange={v => setN(x => ({ ...x, [p]: v }))} />)}
            <button type="button" className="qd-witr" role="switch" aria-checked={witr} onClick={() => setWitr(w => !w)}>
                <span><b>{t('Витирди да эсептөө')}</b><small>{t('Ханафи мазхабында витирдин казасы окулат')}</small></span>
                <i className="note-switch" data-on={witr || undefined} />
            </button>
            <button type="button" className="btn btn-gold qd-save" disabled={!ready} onClick={() => onSave(how === 'guess' ? Object.fromEntries(QADA_PRAYERS.map(p => [p, p === 'witr' && !witr ? 0 : days])) : n, witr)}>
                {total > 0 ? t('Сактоо, {0} намаз', figure(total)) : t('Сактоо')}
            </button>
        </div>
    );
};

/** The day as a wheel: one arc for each prayer, filled as it is prayed. */
const Wheel: React.FC<{ v: QadaView; pace: number; now: QadaPrayer | null }> = ({ v, pace, now }) => {
    const n = v.rows.length, R = 92, gap = 5, span = 360 / n;
    const at = (a: number, r = R) => { const x = ((a - 90) * Math.PI) / 180; return `${(100 + r * Math.cos(x)).toFixed(2)} ${(100 + r * Math.sin(x)).toFixed(2)}`; };
    const arc = (a: number, b: number) => `M${at(a)} A${R} ${R} 0 ${b - a > 180 ? 1 : 0} 1 ${at(b)}`;
    return (
        <svg viewBox="0 0 200 200" className="qd-wheel" aria-hidden="true">
            <circle cx="100" cy="100" r="80" className="qd-w-in" />
            {v.rows.map((r, i) => {
                const a = i * span + gap / 2, b = (i + 1) * span - gap / 2, goal = Math.min(pace, r.left + r.today), k = goal ? Math.min(1, r.today / goal) : 1;
                const [x, y] = at((a + b) / 2, 80).split(' ').map(Number);
                return (
                    <g key={r.p} data-now={r.p === now || undefined}>
                        <path d={arc(a, b)} className="qd-w-bed" />
                        {k > 0 && <path d={arc(a, a + (b - a) * k)} className="qd-w-fill" />}
                        {r.p === now && <rect x={x - 2.6} y={y - 2.6} width="5.2" height="5.2" transform={`rotate(45 ${x} ${y})`} className="qd-w-gem" />}
                    </g>
                );
            })}
        </svg>
    );
};

const RoadMap: React.FC<{ road: Road }> = ({ road }) => (
    <Section eyebrow={t('Жол')} action={<span className="qd-goal tabular">{road.unit === 'month' ? t('{0} айдын {1} бүттү', road.all, road.full) : t('{0} күндүн {1} бүттү', road.all, road.full)}</span>}>
        <div className="qd-road" data-many={road.all > 72 || undefined} role="img" aria-label={road.unit === 'month' ? t('{0} айдын {1} бүттү', road.all, road.full) : t('{0} күндүн {1} бүттү', road.all, road.full)}>
            {Array.from({ length: Math.min(road.all, 720) }, (_, i) => <i key={i} data-full={i < road.full || undefined} data-next={i === road.full || undefined} style={i === road.full ? { ['--k' as string]: `${Math.round(road.part * 100)}%` } : undefined} />)}
        </div>
        {road.toNext > 0 && <p className="qd-line">{road.unit === 'month' ? t('Ар бир арка бир айлык намаз. Кийинкиси толгонго {0} намаз калды.', figure(road.toNext)) : t('Ар бир арка бир күндүк намаз. Кийинкиси толгонго {0} намаз калды.', figure(road.toNext))}</p>}
    </Section>
);

const CLOSED: Record<string, () => string> = { sunrise: () => t('Күн чыгып жатканда'), zenith: () => t('Күн төбөгө келгенде'), sunset: () => t('Күн батып жатканда') };

const Rules: React.FC<{ now: Date }> = ({ now }) => {
    const city = loadCity();
    return (
        <Section eyebrow={t('Билип алыңыз')}>
            <dl className="qd-rules">
                <div><dt>{t('Кайсы намаздар')}</dt><dd>{t('Беш парз намаздын жана витирдин казасы окулат. Сүннөттөрдүн казасы жок. Ошол күнкү багымдаттын сүннөтү гана бешимге чейин парзы менен кошо окулат.')}</dd></div>
                <div><dt>{t('Качан окулбайт')}</dt><dd>
                    {t('Күндүн үч учурунда каза окулбайт.')}
                    <ul>{closedTimes(city, now).map(c => <li key={c.k}><span>{CLOSED[c.k]()}</span><b className="tabular">{clock(c.from, city.tz)}–{clock(c.to, city.tz)}</b></li>)}</ul>
                    {t('Калган убакыттын баарында, багымдаттан жана асрдан кийин да окуса болот.')}
                </dd></div>
                <div><dt>{t('Ниет')}</dt><dd>{t('Кайсы намаз экени айтылат. Күнүн эстебесеңиз «окубай калган биринчи багымдатым» же «акыркы багымдатым» деп ниет кыласыз.')}</dd></div>
                <div><dt>{t('Ырааты')}</dt><dd>{t('Казасы алты парздан аз адам аларды ирети менен, кезектеги намаздан мурун окуйт. Алтыга жеткенде ырааттын милдети түшөт, каалаганынан баштаса болот.')}</dd></div>
                <div><dt>{t('Сапардагы каза')}</dt><dd>{t('Сапарда калган төрт рекеттүү намаз үйдө да эки рекет болуп окулат. Үйдө калганы сапарда да төрт рекет.')}</dd></div>
            </dl>
            <p className="qd-src">{t('Ханафи мазхабы боюнча.')} <a href="https://islamqa.org/hanafi/seekersguidance-hanafi/167810/making-up-years-of-missed-prayers/" target="_blank" rel="noreferrer">SeekersGuidance</a>, <a href="https://www.islamveihsan.com/kaza-namazi-nasil-kilinir.html" target="_blank" rel="noreferrer">İslam ve İhsan</a>. {t('Өз абалыңыз боюнча устаздан сураңыз.')}</p>
        </Section>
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
    const prayer = currentPrayer(city, now) as QadaPrayer;
    const nowRow = today && !closed ? v.rows.find(r => r.p === prayer && r.left > 0)?.p ?? null : null;
    const daysLeft = Math.ceil(v.left / v.rows.length), span = daysLeft >= 60 ? t('болжол менен {0} айлык', figure(Math.round(daysLeft / 30))) : daysLeft > 0 ? t('{0} күндүк', daysLeft) : '';
    const canDay = v.rows.filter(r => r.left > 0);
    const save = (left: Counts, witr: boolean) => { update(s => ({ ...setLeft(s, left), witr: { on: witr, at: Date.now() } })); setEditing(false); window.scrollTo(0, 0); };

    return (
        <AppFrame page="kaza" title={t('Каза намаздар')} theme={theme} onToggleTheme={onToggleTheme}>
            <div className="max-w-[40rem] mx-auto pt-4 qd">
                {!v.started ? (<>
                    <header className="qd-intro">
                        <Horn size={34} strokeWidth={3} />
                        <p>{t('Окулбай калган намаздардын санын бир жолу жазып коюңуз. Андан кийин ар бир окуганыңызды белгилейсиз, калганын барак эсептейт.')}</p>
                    </header>
                    <Setup store={store} onSave={save} />
                </>) : (<>
                    <section className="qd-hero" data-left={v.left > 0 || undefined} aria-live="polite">
                        {v.left > 0 ? (
                            <div className="qd-round">
                                <Wheel v={v} pace={pace} now={nowRow} />
                                <div>
                                    <span className="eyebrow" style={{ color: 'var(--gold)' }}>{today ? t('Бүгүн') : `${WD[picked.getDay()]}, ${picked.getDate()}`}</span>
                                    <b className="font-display tabular">{v.today}<small>/{goal}</small></b>
                                    <span className="qd-round-s">{v.today >= goal ? t('максат аткарылды') : t('{0} калды', goal - v.today)}</span>
                                </div>
                            </div>
                        ) : (<>
                            <Horn size={40} strokeWidth={3} />
                            <div className="qd-n is-done font-display">{t('Каза калган жок')}</div>
                            <p className="qd-line">{t('Аллах кабыл кылсын.')}</p>
                        </>)}
                        <dl className="qd-sums">
                            <div><dt>{t('Калганы')}</dt><dd className="font-display tabular">{figure(v.left)}</dd>{span && <small>{span}</small>}</div>
                            <div><dt>{t('Окулганы')}</dt><dd className="font-display tabular">{figure(v.done)}</dd>{v.done > 0 && <small>{v.pct >= 1 ? `${Math.floor(v.pct)}%` : t('жол башталды')}</small>}</div>
                        </dl>
                    </section>

                    <div className="qd-week" role="radiogroup" aria-label={t('Күн')}>
                        {week.map((x, i) => <button key={dayKey(x.d)} type="button" role="radio" aria-checked={6 - i === dayAt} data-on={6 - i === dayAt || undefined} data-full={x.n >= pace * v.rows.length || undefined} data-some={x.n > 0 || undefined} onClick={() => setDayAt(6 - i)} aria-label={t('{0}-күнү {1} каза', x.d.getDate(), x.n)}><small>{WD[x.d.getDay()]}</small><b className="tabular">{x.d.getDate()}</b><i className="tabular">{x.n || ''}</i></button>)}
                    </div>
                    {!today && <p className="qd-past"><span>{t('Өткөн күндү белгилеп жатасыз.')}</span><button type="button" onClick={() => setDayAt(0)}>{t('Бүгүнгө кайтуу')}</button></p>}

                    {closed && today && v.left > 0 && <p className="qd-closed" role="status"><b>{t('Азыр каза окулбайт')}</b><span>{t('{0}. Саат {1} кийин окусаңыз болот.', CLOSED[closed.k](), clock(closed.to, city.tz))}</span></p>}

                    <ul className="qd-rows">
                        {v.rows.map(r => (
                            <li key={r.p} data-none={!r.left || undefined} data-now={r.p === nowRow || undefined}>
                                <span className="qd-name"><b className="font-display">{qadaName(r.p)}</b><span className="qd-beads" aria-label={t('{0} окулду', r.today)}>{Array.from({ length: Math.max(1, Math.min(pace, r.left + r.today), Math.min(8, r.today)) }, (_, i) => <i key={i} data-on={i < r.today || undefined} />)}{r.today > 8 && <em className="tabular">{r.today}</em>}</span></span>
                                <span className="qd-left font-display tabular">{figure(r.left)}</span>
                                <button type="button" className="qd-less" disabled={!r.today} onClick={() => update(s => prayed(s, r.p, -1, on))} aria-label={t('{0}, бүгүнкүнү бирге азайтуу', qadaName(r.p))}><Minus className="w-4 h-4" /></button>
                                <button type="button" className="qd-did" disabled={!r.left} onClick={() => act(t('{0} казасы окулду', qadaName(r.p)), s => prayed(s, r.p, 1, on), s => prayed(s, r.p, -1, on))} aria-label={t('{0} казасын окудум', qadaName(r.p))}><Plus className="w-4 h-4" /><span>{t('Окуп койдум')}</span></button>
                            </li>
                        ))}
                    </ul>
                    {canDay.length > 1 && <button type="button" className="qd-day" onClick={() => act(t('Бир күндүк каза окулду'), s => prayedDay(s, on), s => canDay.reduce((x, r) => prayed(x, r.p, -1, on), s))}>{t('Бир күндүк каза окудум')}<small>{t('ар биринен бирден')}</small></button>}

                    {v.fardLeft > 0 && v.fardLeft < 6 && <p className="qd-tip">{t('Казаңыз алты парздан аз. Аларды ирети менен, кезектеги намаздан мурун окуңуз.')}</p>}

                    {v.left > 0 && (
                        <Section eyebrow={t('Күндүк максат')} action={<span className="qd-goal tabular">{t('бүгүн {0} / {1}', v.today, goal)}</span>}>
                            <div className="qd-paces" role="radiogroup" aria-label={t('Күндүк максат')}>
                                {PACES.map(n => <button key={n} type="button" role="radio" aria-checked={pace === n} data-on={pace === n || undefined} onClick={() => update(s => ({ ...s, plan: { days: n, at: Date.now() } }))}><b className="font-display tabular">{t('{0|күндүк|күндүк}', n)}</b></button>)}
                            </div>
                            <p className="qd-line">{t('Ушундай окусаңыз {0} бүтөт.', longDate(finish))}</p>
                            {real > 0 && Math.abs(real - pace * v.rows.length) >= 1 && <p className="qd-line">{t('Акыркы күндөрү күнүнө орточо {0} каза окудуңуз. Ушул темп менен {1} бүтөт.', Math.round(real), longDate(new Date(now.getTime() + (v.left / real) * 86400000)))}</p>}
                            <p className="qd-help">{pace === 1 ? t('Ар бир намаздан кийин ошол эле намаздын бир казасын окусаңыз, бир күндүк каза чыгат.') : t('Ар бир намаздан кийин ошол эле намаздын {0} казасын окуңуз.', pace)}</p>
                        </Section>
                    )}

                    <RoadMap road={road} />

                    <Section eyebrow={t('Намаз окулбай калдыбы?')}>
                        <div className="qd-miss">{v.rows.map(r => <button key={r.p} type="button" onClick={() => act(t('{0} казага кошулду', qadaName(r.p)), s => missedOne(s, r.p, 1, on), s => missedOne(s, r.p, -1, on))}><Plus className="w-3.5 h-3.5" />{qadaName(r.p)}</button>)}</div>
                        <button type="button" className="qd-edit" onClick={() => go('#/salah')}><span>{t('Намаз күндөлүгү')}<small className="sp-sub">{t('Күндөлүктө окулбай калган деп белгиленген намаз бул жерге өзү кошулат')}</small></span><ChevronRight className="w-4 h-4" /></button>
                        <button type="button" className="qd-edit is-next" onClick={() => setEditing(true)}>{t('Калган санды өзгөртүү')}<ChevronRight className="w-4 h-4" /></button>
                    </Section>
                </>)}
                <Rules now={now} />
                <button type="button" className="qd-edit" onClick={() => go('#/orozo')}>{t('Каза орозолор')}<ChevronRight className="w-4 h-4" /></button>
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
