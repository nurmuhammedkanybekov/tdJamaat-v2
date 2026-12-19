// Зикир: choose what to count, then count with the whole screen as the
// button. Each zikr says why it is said (a hadith, with where to find it).
// Counts stay on this device (src/utils/zikr.ts) and add up into the jamaat
// week for the captain (MyWeek).
import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppContext } from './context';
import { useMemberData } from './memberData';
import { Check, ChevronDown, ChevronRight, Minus, Plus, RotateCcw, Star, Trash2, X } from 'lucide-react';
import type { Theme } from '../theme';
import type { Zikr, ZikrStore } from '../utils/zikr';
import { AFTER_PRAYER, ZIKRS, addCount, addCustom, allTime, allZikrs, dayKey, isFav, lastDays, loadZikr, planRows, removeCustom, resetCurrent, saveZikr, setPlan, setTarget, streak, targetOf, todayOf, todayTotal, toggleFav, weekCount } from '../utils/zikr';
import { SALAWAT_IDS } from './practice';
import { t, isEnglish } from '../i18n';
import { AppFrame, Section } from './AppFrame';
import { go } from './route';
import { useWakeLock } from './useWakeLock';
import { MyWeek } from './MyWeek';
import { CountFixer } from './CountFixer';
import { useSelf } from './self';
import { useWeekTotals } from './useWeekTotals';
import { toLatin } from './tasbihat/lang';
import type { CevsenStore } from '../utils/cevsen';
import { CEVSEN_PARTS, fillShare, setMine, setShareDay, toggleRead, cevsenOf, nextPart, parseCevsenSub, planState, readRange, setPlan as setCevsenPlan, readToday as cevsenToday, toggleCevsen, toggleMark } from '../utils/cevsen';
import { CevsenHome, CevsenRead } from './CevsenReader';
import { loadCevsenView } from './cevsenView';
import { Medallion } from '../components/Ornament';
import { NightSky } from '../components/NightSky';
// The counter's ring sits a little below the middle: no stars there.
// The week's salawat as the captain's СВТ counts it: every salawat dhikr.
const salawatWeek = (st: ReturnType<typeof loadZikr>) => [...SALAWAT_IDS].reduce((n, id) => n + weekCount(st, id), 0);
const salawatToday = (st: ReturnType<typeof loadZikr>) => [...SALAWAT_IDS].reduce((n, id) => n + todayOf(st, id), 0);

const RING_CLEAR = { x: 50, y: 52, rx: 42, ry: 24 };

/** Why it is said — one tap away, so the counting screen stays calm. */
const Virtue: React.FC<{ zikr: Zikr }> = ({ zikr }) => {
    const [open, setOpen] = useState(false);
    if (!zikr.virtue) return null;
    return (
        <div className="text-center">
            <button type="button" onClick={() => setOpen(v => !v)} aria-expanded={open} className="inline-flex items-center gap-1.5 py-1 text-[0.66rem] tracking-[0.18em] uppercase transition-colors hover:text-[var(--gold)]" style={{ color: open ? 'var(--gold)' : 'var(--text-muted)' }}>
                {t('Фазилети')}<ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>
            {open && (
                <p className="mx-auto max-w-[30rem] mt-2 text-[0.92rem] leading-relaxed animate-fade-up" style={{ color: 'var(--text-secondary)' }}>
                    {zikr.virtue} <span className="whitespace-nowrap text-[0.8rem] italic" style={{ color: 'var(--text-muted)' }}>— {zikr.source}</span>
                </p>
            )}
        </div>
    );
};

const TARGETS = [33, 99, 100, 1000, 0];
const buzz = (pattern: number | number[]) => { try { navigator.vibrate?.(pattern); } catch { /* no vibration on this device */ } };
const WEEKDAY = [t('Жк'), t('Дш'), t('Шш'), t('Шр'), t('Бш'), t('Жм'), t('Иш')];

// The ring as a tasbih: thirty-three beads that light one by one as the count
// goes round, a gold arc to the target with a bright bead at its tip, a soft
// ripple at each tap; behind it a warm halo and the slow medallion.
// One bead per count for a tasbih-sized target (33, 34…), else a round of 33.
const beadsFor = (target: number) => (target >= 3 && target <= 40 ? target : 33);

const Ring: React.FC<{ value: number; target: number; full?: boolean; pulse: number; children: React.ReactNode }> = ({ value, target, full, pulse, children }) => {
    const R = 136, C = 2 * Math.PI * R, BR = R - 15, BEADS = beadsFor(target);
    const part = full ? 1 : target > 0 ? (value % target) / target : 0;
    // Lit beads: the share of the target; with no target, the round of thirty-three.
    const lit = full ? BEADS : target > 0 ? Math.round(part * BEADS) : value % BEADS;
    const tip = part * 2 * Math.PI;
    return (
        <div className="zr" data-full={full || undefined} style={{ width: 'min(19.5rem, 80vw)' }}>
            <span className="zr-halo" aria-hidden="true" />
            <span className="zr-orn" aria-hidden="true"><Medallion size={420} className="spin-slow" /></span>
            {pulse > 0 && <span key={pulse} className="zr-ripple" aria-hidden="true" />}
            <svg viewBox="0 0 300 300" className="zr-svg" aria-hidden="true">
                <circle cx="150" cy="150" r="148" className="zr-hair" />
                <circle cx="150" cy="150" r={R} className="zr-track" />
                {target > 0 && <circle cx="150" cy="150" r={R} className="zr-arc" strokeDasharray={C} strokeDashoffset={C * (1 - part)} transform="rotate(-90 150 150)" />}
                {target > 0 && part > 0 && <circle cx={150 + R * Math.sin(tip)} cy={150 - R * Math.cos(tip)} r="5.5" className="zr-tip" />}
                {Array.from({ length: BEADS }, (_, i) => {
                    const a = (i / BEADS) * 2 * Math.PI;
                    return <circle key={i} cx={150 + BR * Math.sin(a)} cy={150 - BR * Math.cos(a)} r={i === 0 ? 3.2 : BEADS > 36 ? 2 : 2.3} className="zr-bead" data-on={i < lit || undefined} />;
                })}
                <circle cx="150" cy="150" r={R - 30} className="zr-inner" />
            </svg>
            <div className="zr-in">{children}</div>
        </div>
    );
};

const Counter: React.FC<{ zikr: Zikr; store: ZikrStore; update: (fn: (s: ZikrStore) => ZikrStore) => ZikrStore; sequence?: { index: number; onDone: () => void; onPick?: (i: number) => void } }> = ({ zikr, store, update, sequence }) => {
    const target = sequence ? AFTER_PRAYER[sequence.index].count : targetOf(store, zikr);
    // The after-prayer set counts in its own slot, so a count in progress on
    // the zikr's own page is left as it was.
    const slot = sequence ? `namaz:${sequence.index}` : zikr.id;
    const count = store.current[slot] ?? 0;
    // Set when the after-prayer step is complete: further taps wait for the next zikr.
    const finished = useRef(false);
    const rounds = target > 0 ? Math.floor(count / target) : 0;
    const inRound = target > 0 ? count % target : count;
    const [pulse, setPulse] = useState(0);
    const [done, setDone] = useState(false);

    useWakeLock();
    const doneTimer = useRef(0);
    useEffect(() => () => window.clearTimeout(doneTimer.current), []);

    const tap = useCallback(() => {
        if (finished.current) return;
        // Read the count from the store just written, not from the last
        // render: two quick taps must never see the same number.
        const next = update(s => addCount(s, zikr.id, 1, new Date(), slot)).current[slot] ?? 0;
        const reached = target > 0 && next % target === 0;
        setPulse(p => p + 1);
        window.clearTimeout(doneTimer.current);
        if (reached) {
            buzz([40, 60, 120]);
            setDone(true);
            if (sequence) { finished.current = true; doneTimer.current = window.setTimeout(sequence.onDone, 900); }
            else doneTimer.current = window.setTimeout(() => setDone(false), 1400);
        } else { setDone(false); buzz(12); }
    }, [target, update, zikr.id, slot, sequence]);

    // Space / Enter count too (a keyboard, or a Bluetooth clicker).
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if ((e.key === ' ' || e.key === 'Enter') && !(e.target as HTMLElement)?.closest('button, select')) { e.preventDefault(); tap(); } };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [tap]);

    return (
        <div className="flex flex-col lg:max-w-[40rem] lg:mx-auto zikr-stage">
            <NightSky clear={RING_CLEAR} glow={false} />
            {/* The set's three steps: tap one to go straight to it. */}
            {sequence?.onPick && (
                <div className="grid grid-cols-3 gap-3 px-4 pt-2 w-full max-w-[26rem] mx-auto" role="tablist" aria-label={t('Намаздан кийинки тасбих')}>
                    {AFTER_PRAYER.map((x, i) => {
                        const zx = ZIKRS.find(y => y.id === x.id);
                        const on = i === sequence.index;
                        return (
                            <button key={i} role="tab" aria-selected={on} onClick={() => sequence.onPick?.(i)} className="min-w-0 pb-2 text-center transition-colors"
                                style={{ borderBottom: `${on ? 2 : 1}px solid ${on ? 'var(--gold)' : i < sequence.index ? 'var(--gold-dim)' : 'var(--border)'}`, color: on ? 'var(--gold)' : 'var(--text-muted)' }}>
                                <span className="block truncate text-[0.78rem]">{zx?.reading ?? i + 1}</span>
                                <span className="block font-display tabular text-[0.95rem]">{x.count}</span>
                            </button>
                        );
                    })}
                </div>
            )}
            {/* The whole upper area is the button. */}
            <button onClick={tap} className="zikr-tap flex-1 flex flex-col items-center justify-center text-center select-none py-6 w-full" aria-label={t('Саноо: {0}', zikr.reading)}>
                {sequence && <div className="eyebrow mb-3" style={{ color: 'var(--gold)' }}>{t('Намаздан кийин · {0} / 3', sequence.index + 1)}</div>}
                {zikr.arabic && <div dir="rtl" lang="ar" className={`${zikr.naskh ? 'naskh-text is-long' : 'quran-text'} text-[2.4rem] sm:text-[2.9rem] leading-[1.8] px-2`} style={{ color: 'var(--text-primary)' }}>{zikr.arabic}</div>}
                <div className={`font-display leading-tight mt-1 px-2 ${zikr.arabic ? 'text-[1.5rem] sm:text-[1.7rem]' : 'text-[2rem] sm:text-[2.4rem]'}`} style={{ color: 'var(--gold)' }}>{zikr.reading}</div>
                <div className="text-[0.85rem] italic mt-0.5 mb-6 max-w-[26rem]" style={{ color: 'var(--text-muted)' }}>{zikr.meaning}</div>
                <Ring value={count} target={target} full={done} pulse={pulse}>
                    <span key={pulse} className="zikr-number font-display tabular leading-none" style={{ fontSize: 'clamp(4.5rem, 24vw, 7rem)', color: done ? 'var(--gold)' : 'var(--text-primary)' }}>{target > 0 && !done ? inRound : target > 0 ? target : count}</span>
                    <span className="text-[0.9rem] mt-2 tabular" style={{ color: 'var(--text-muted)' }}>
                        {done ? <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--gold)' }}><Check className="w-4 h-4" />{t('Толду')}</span>
                            : target > 0 ? <>/ {target}{rounds > 0 && <span style={{ color: 'var(--gold)' }}> · ×{rounds}</span>}</> : t('чексиз')}
                    </span>
                </Ring>
                <div className="text-[0.82rem] mt-6 lg:hidden" style={{ color: 'var(--text-muted)' }}>{t('Саноо үчүн экрандын каалаган жерин басыңыз')}</div>
                <div className="text-[0.82rem] mt-6 hidden lg:block" style={{ color: 'var(--text-muted)' }}>{t('Санаш үчүн басыңыз же Боштук баскычын басыңыз')}</div>
            </button>

            {/* Controls: small, at the bottom, away from the counting thumb. */}
            <div className="pb-2">
                {!sequence && (
                    <div className="pb-3 flex items-center justify-center gap-6">
                        <Virtue zikr={zikr} />
                        <button type="button" onClick={() => update(s => toggleFav(s, zikr.id))} aria-pressed={isFav(store, zikr.id)} className="z-fav" data-on={isFav(store, zikr.id) || undefined}>
                            <Star className="w-3.5 h-3.5" fill={isFav(store, zikr.id) ? 'currentColor' : 'none'} />{isFav(store, zikr.id) ? t('Тандалган') : t('Тандалгандарга кошуу')}
                        </button>
                        {zikr.id.startsWith('c-') && <button type="button" onClick={() => { if (window.confirm(t('Бул зикирди өчүрөсүзбү? Саналгандары калат.'))) { update(s => removeCustom(s, zikr.id)); go('#/zikr'); } }} className="z-fav" style={{ color: 'var(--danger)' }}><Trash2 className="w-3.5 h-3.5" />{t('Өчүрүү')}</button>}
                    </div>
                )}
                <div className="grid grid-cols-3 text-center py-3" style={{ borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)' }}>
                    <div><div className="eyebrow">{t('Азыр')}</div><div className="font-display text-[1.4rem] tabular" style={{ color: 'var(--text-primary)' }}>{count}</div></div>
                    <div><div className="eyebrow">{t('Бүгүн')}</div><div className="font-display text-[1.4rem] tabular" style={{ color: 'var(--gold)' }}>{todayOf(store, zikr.id)}</div></div>
                    <div><div className="eyebrow">{t('Жалпы')}</div><div className="font-display text-[1.4rem] tabular" style={{ color: 'var(--text-primary)' }}>{allTime(store, zikr.id)}</div></div>
                </div>
                {/* The counter's tools: three equal places, no boxes. */}
                <div className="ctools">
                    <button onClick={() => { if (finished.current) return; setDone(false); update(s => addCount(s, zikr.id, -1, new Date(), slot)); buzz(8); }} disabled={count === 0} aria-label={t('Бирди кайтаруу')}><Minus className="w-[1.1rem] h-[1.1rem]" strokeWidth={1.4} /><span>{t('Бирди кайтаруу')}</span></button>
                    {!sequence ? (
                        <label className="ctools-target">
                            <select value={target} onChange={e => update(s => setTarget(s, zikr.id, Number(e.target.value)))} className="font-display tabular" aria-label={t('Максат')}>
                                {[...new Set([...TARGETS, zikr.target, target])].sort((a, b) => (a || 1e9) - (b || 1e9)).map(n => <option key={n} value={n}>{n === 0 ? '∞' : n}</option>)}
                            </select>
                            <span>{t('Максат')}</span>
                        </label>
                    ) : <span />}
                    <button onClick={() => { if (count === 0 || window.confirm(t('Эсепти нөлдөн баштайбы? Бүгүнкү жалпы сан сакталат.'))) { setDone(false); update(s => resetCurrent(s, slot)); } }} disabled={count === 0} aria-label={t('Кайра баштоо')}><RotateCcw className="w-[1.1rem] h-[1.1rem]" strokeWidth={1.4} /><span>{t('Кайра')}</span></button>
                </div>
            </div>
        </div>
    );
};

/** One zikr in the list: its bead fills as today's count nears its number. */
const BeadRow: React.FC<{ z: Zikr; store: ZikrStore; onFav?: () => void }> = ({ z, store, onFav }) => {
    const today = todayOf(store, z.id), target = targetOf(store, z);
    const part = target > 0 ? Math.min(1, today / target) : today > 0 ? 1 : 0;
    return (
        <li>
            <button onClick={() => go(`#/zikr/${z.id}`)} className="bead-row">
                <span className={`bead ${part >= 1 ? 'is-full' : ''}`} style={{ ['--p' as string]: `${part * 360}deg` }} aria-hidden="true"><i /></span>
                <span className="flex-1 min-w-0">
                    {z.arabic && <span dir="rtl" lang="ar" className={`block ${z.naskh ? 'naskh-text' : 'quran-text'} bead-ar`} style={{ color: 'var(--text-primary)' }}>{z.arabic}</span>}
                    <span className="flex items-baseline justify-between gap-3 mt-1">
                        <span className="font-display text-[1.2rem] leading-tight min-w-0" style={{ color: 'var(--gold)' }}>{z.reading}</span>
                        <span className="tabular text-[0.85rem] flex-shrink-0" style={{ color: today > 0 ? 'var(--gold)' : 'var(--text-muted)' }} aria-label={t('Бүгүн: {0}', today)}>{today}<span style={{ color: 'var(--text-muted)' }}> / {target > 0 ? target : '∞'}</span></span>
                    </span>
                    {z.meaning && <span className="block text-[0.85rem] italic mt-0.5" style={{ color: 'var(--text-muted)' }}>{z.meaning}</span>}
                </span>
            </button>
            {onFav && (
                <button type="button" onClick={onFav} className="bead-fav" aria-pressed={isFav(store, z.id)} data-on={isFav(store, z.id) || undefined}
                    aria-label={isFav(store, z.id) ? t('Тандалгандардан алып салуу') : t('Тандалгандарга кошуу')} title={isFav(store, z.id) ? t('Тандалгандардан алып салуу') : t('Тандалгандарга кошуу')}>
                    <Star className="w-4 h-4" fill={isFav(store, z.id) ? 'currentColor' : 'none'} strokeWidth={1.5} />
                </button>
            )}
        </li>
    );
};

/** Add an own zikr: only how it is read is needed (as the person reads it);
 *  in English the site shows it in Latin letters by itself. Only this person
 *  sees it (it is kept in their own store). */
const NewZikr: React.FC<{ onAdd: (c: { reading: string; english: string; meaning?: string; arabic?: string; target: number }) => void }> = ({ onAdd }) => {
    const [open, setOpen] = useState(false);
    const [f, setF] = useState({ reading: '', english: '', meaning: '', arabic: '', target: 33 });
    const ok = f.reading.trim().length > 1;
    if (!open) return <button onClick={() => setOpen(true)} className="z-new"><Plus className="w-4 h-4" />{t('Жаңы зикир кошуу')}</button>;
    const field = (k: 'reading' | 'english' | 'meaning' | 'arabic', label: string, hint: string, req = false, rtl = false) => (
        <label className="block mt-4">
            <span className="eyebrow">{label}{req && <span style={{ color: 'var(--gold)' }}> *</span>}</span>
            <input value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} placeholder={hint} dir={rtl ? 'rtl' : undefined} lang={rtl ? 'ar' : undefined} maxLength={k === 'reading' || k === 'english' ? 160 : 240}
                className={`z-input ${rtl ? 'quran-text text-[1.5rem]' : ''}`} />
        </label>
    );
    return (
        <form className="z-form" onSubmit={e => { e.preventDefault(); if (!ok) return; onAdd({ ...f, english: f.english.trim() || toLatin(f.reading.trim()) }); setF({ reading: '', english: '', meaning: '', arabic: '', target: 33 }); setOpen(false); }}>
            <div className="flex items-center justify-between">
                <span className="font-display text-[1.3rem]" style={{ color: 'var(--text-primary)' }}>{t('Жаңы зикир')}</span>
                <button type="button" onClick={() => setOpen(false)} aria-label={t('Жабуу')} className="w-9 h-9 inline-flex items-center justify-center" style={{ color: 'var(--text-muted)' }}><X className="w-4 h-4" /></button>
            </div>
            {field('reading', t('Кантип окулат'), t('мис. Субханаллахи ва бихамдихи'), true)}
            {field('meaning', t('Мааниси (каалоо боюнча)'), '')}
            {field('arabic', t('Арабча (каалоо боюнча)'), '', false, true)}
            <div className="flex items-end justify-between gap-4 mt-5">
                <label className="flex items-center gap-2 text-[0.85rem]" style={{ color: 'var(--text-muted)' }}>{t('Максат')}
                    <input type="number" inputMode="numeric" min={0} max={100000} value={f.target} onChange={e => setF({ ...f, target: Number(e.target.value) || 0 })} className="z-input w-24 tabular" />
                </label>
                <button type="submit" disabled={!ok} className="btn btn-primary"><Check className="w-4 h-4" />{t('Кошуу')}</button>
            </div>
            <p className="mt-3 text-[0.8rem]" style={{ color: 'var(--text-muted)' }}>{t('Бул зикирди сиз гана көрөсүз. Арабча текстти өзүңүз текшерип жазыңыз.')}</p>
        </form>
    );
};

const PRESETS = [100, 300, 700, 1000, 3000];

/** The week's plan, per zikr: how far each has come since Thursday, and how
 *  many to say today to stay on pace. Members can take their jamaat plan for
 *  salawat and istighfar in one tap. */
const ZikrPlan: React.FC<{ store: ZikrStore; update: (fn: (s: ZikrStore) => ZikrStore) => ZikrStore; every: Zikr[]; jamaat: { salawat: number; zikr: number } | null }> = ({ store, update, every, jamaat }) => {
    const [editing, setEditing] = useState(false);
    const rows = planRows(store);
    // The long salawat reads by its short name here; the rest by their reading.
    const name = (id: string) => (id === 'salawat' ? t('Салават') : every.find(z => z.id === id)?.reading ?? id);
    // `done` counts each zikr up to its own number (extra of one does not fill another);
    // the figure shown is everything said, more than planned included.
    const total = rows.reduce((n, r) => n + r.target, 0), done = rows.reduce((n, r) => n + Math.min(r.done, r.target), 0);
    const said = rows.reduce((n, r) => n + r.done, 0);
    const left = rows[0]?.daysLeft ?? 7 - ((new Date().getDay() + 3) % 7);
    const todayLeft = rows.reduce((n, r) => n + r.todayPace, 0);
    const takeJamaat = () => jamaat && update(s => setPlan(setPlan(s, 'salawat', jamaat.salawat), 'istighfar', jamaat.zikr));
    const offerJamaat = jamaat && (jamaat.salawat > 0 || jamaat.zikr > 0) && ((store.weekPlan?.salawat ?? 0) !== jamaat.salawat || (store.weekPlan?.istighfar ?? 0) !== jamaat.zikr);
    // The week, Thursday to Wednesday: did each day carry its share of the plan?
    const now = new Date();
    const back = (now.getDay() + 3) % 7;
    const share = total / 7;
    const week = Array.from({ length: 7 }, (_, i) => {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back + i);
        const n = rows.reduce((m, r) => m + (store.days[dayKey(d)]?.[r.id] ?? 0), 0);
        // Today counts as met once today's own share (which follows what is left) is said.
        const metToday = i === back && n > 0 && rows.every(r => r.todayPace === 0);
        return { d, n, state: i > back ? 'ahead' : metToday || (i < back && n >= share * 0.95 && n > 0) ? 'met' : n > 0 ? 'part' : i < back ? 'miss' : 'today' };
    });
    const WD = [t('Жк'), t('Дш'), t('Шш'), t('Шр'), t('Бш'), t('Жм'), t('Иш')];
    const step = (z: Zikr, by: number) => update(s => setPlan(s, z.id, Math.max(0, (s.weekPlan?.[z.id] ?? 0) + by)));
    // No plan yet: an invitation, with the jamaat's own numbers one tap away.
    if (!rows.length && !editing) return (
        <section className="zp zp-empty">
            <h2 className="font-display">{t('Апталык план')}</h2>
            <p>{t('Ар бир зикирге апталык сан коюңуз: бүгүн канча калганын көрөсүз.')}</p>
            <div className="zp-acts">
                <button type="button" className="zp-go" onClick={() => setEditing(true)}>{t('План түзүү')}<ChevronRight className="w-4 h-4" /></button>
                {offerJamaat && <button type="button" className="zp-quiet" onClick={takeJamaat}>{t('Жамааттагы планымды алуу: салават {0}, истигфар {1}', jamaat!.salawat, jamaat!.zikr)}</button>}
            </div>
        </section>
    );
    return (
        <section className="zp">
            <header className="zp-head">
                <div className="min-w-0">
                    <div className="eyebrow" style={{ color: 'var(--gold)' }}>{t('Бул аптанын планы')}</div>
                    <h2 className="font-display">{t('Зикир планым')}</h2>
                </div>
                {rows.length > 0 && <div className="zp-total"><b className="font-display tabular">{said}</b><small className="tabular">/ {total}</small></div>}
            </header>

            {rows.length > 0 && !editing && (<>
                {/* The week as seven diamonds. */}
                <ol className="zp-week" aria-label={t('Бул апта')}>
                    {week.map((w, i) => <li key={i} data-state={w.state}><i /><small>{WD[w.d.getDay()]}</small></li>)}
                </ol>
                <p className="zp-say">{done >= total ? t('Аптанын планы толук аткарылды. Машаллах!')
                    : todayLeft > 0 ? (left <= 1 ? t('Бүгүн аптанын акыркы күнү, дагы {0} калды', todayLeft) : t('Бүгүн дагы {0} айтсаңыз, план өз убагында бүтөт', todayLeft))
                        : left <= 1 ? t('Бүгүнкү үлүшү аткарылды') : t('Бүгүнкү үлүшү аткарылды · аптанын бүтүшүнө {0} күн', left - 1)}</p>
                <ul className="zp-rows">
                    {rows.map(r => {
                        const met = r.done >= r.target;
                        // A thread: what is said in gold, and a small open diamond where
                        // the plan would have me by tonight — ahead of it, or behind.
                        const fill = Math.min(1, r.done / r.target);
                        const due = Math.min(1, (r.done + r.todayPace) / r.target);
                        return (
                            <li key={r.id}>
                                <button onClick={() => go(`#/zikr/${r.id}`)} className="zp-row" data-met={met || undefined}>
                                    <span className="zp-name" title={name(r.id)}>
                                        {/* The words in Arabic (as kept with each dhikr), the reading under them. */}
                                        {every.find(z => z.id === r.id)?.arabic && <span className={`zp-ar ${every.find(z => z.id === r.id)?.naskh ? 'naskh-text is-long' : 'quran-text'}${r.id === 'salawat' ? ' is-long' : ''}`} lang="ar" dir="rtl">{every.find(z => z.id === r.id)!.arabic}</span>}
                                        <span className="zp-read">{name(r.id)}</span>
                                    </span>
                                    <span className="zp-n tabular">{r.done.toLocaleString()}<small> / {r.target.toLocaleString()}</small></span>
                                    <span className="zp-thread" aria-hidden="true">
                                        <i className="zp-fill" style={{ width: `${fill * 100}%` }} />
                                        {!met && <i className="zp-due" style={{ left: `${due * 100}%` }} />}
                                        <i className="zp-bead" style={{ left: `${fill * 100}%` }} />
                                    </span>
                                    <span className="zp-today">{met ? t('аткарылды') : r.todayPace > 0 ? t('бүгүн дагы {0}', r.todayPace) : t('бүгүнкү үлүшү аткарылды')}</span>
                                </button>
                            </li>
                        );
                    })}
                </ul>
            </>)}

            {editing && (
                <ul className="zp-edit">
                    {every.map(z => {
                        const v = store.weekPlan?.[z.id] ?? 0;
                        return (
                            <li key={z.id} data-on={v > 0 || undefined}>
                                <span className="zp-name">{z.arabic && <span className={`zp-ar ${z.naskh ? 'naskh-text is-long' : 'quran-text'}${z.id === 'salawat' ? ' is-long' : ''}`} lang="ar" dir="rtl">{z.arabic}</span>}<span className="zp-read">{z.id === 'salawat' ? t('Салават') : z.reading}</span></span>
                                <span className="zp-step">
                                    <button type="button" onClick={() => step(z, -100)} aria-label="−100" disabled={v === 0}><Minus className="w-3.5 h-3.5" /></button>
                                    <input type="number" inputMode="numeric" min={0} value={v || ''} placeholder="0" onChange={e => update(s => setPlan(s, z.id, Number(e.target.value)))} aria-label={t('{0}: апталык сан', z.reading)} className="tabular font-display" />
                                    <button type="button" onClick={() => step(z, 100)} aria-label="+100"><Plus className="w-3.5 h-3.5" /></button>
                                </span>
                                <span className="zp-presets">{PRESETS.map(n => <button key={n} type="button" data-on={v === n || undefined} onClick={() => update(s => setPlan(s, z.id, v === n ? 0 : n))}>{n}</button>)}</span>
                            </li>
                        );
                    })}
                </ul>
            )}

            <div className="zp-acts">
                <button type="button" className="zp-go" onClick={() => setEditing(v => !v)}>{editing ? t('Даяр') : t('Планды өзгөртүү')}{!editing && <ChevronRight className="w-4 h-4" />}</button>
                {offerJamaat && <button type="button" className="zp-quiet" onClick={takeJamaat}>{t('Жамааттагы планымды алуу: салават {0}, истигфар {1}', jamaat!.salawat, jamaat!.zikr)}</button>}
            </div>
        </section>
    );
};

/** Today at the top: the day's count inside a fine ring (full at 500), what
 *  was said today beside it as a short list (each opens its counter), and
 *  the one I was saying, to go on with. */
const ZikrToday: React.FC<{ store: ZikrStore; every: Zikr[] }> = ({ store, every }) => {
    const total = todayTotal(store);
    const said = every.map(z => ({ z, n: todayOf(store, z.id) })).filter(x => x.n > 0).sort((a, b) => b.n - a.n);
    const last = said[0]?.z;
    const shown = said.slice(0, 3), more = said.length - shown.length;
    const f = Math.min(1, total / 500), R = 46, C = 2 * Math.PI * R;
    return (
        <section className="zt3">
            <div className="zt3-main">
                <span className="zt3-ring">
                    <svg viewBox="0 0 100 100" aria-hidden="true">
                        <circle cx="50" cy="50" r={R} className="zt3-track" />
                        <circle cx="50" cy="50" r={R} className="zt3-fill" strokeDasharray={`${f * C} ${C}`} transform="rotate(-90 50 50)" />
                        {[0, 90, 180, 270].map(a => <rect key={a} x="48.6" y="2.6" width="2.8" height="2.8" transform={`rotate(${a} 50 50) rotate(45 50 4)`} className="zt3-pin" />)}
                    </svg>
                    <b className="font-display tabular">{total}</b>
                    <small>{t('бүгүн')}</small>
                </span>
                {said.length > 0 ? (
                    <ul className="zt3-list">
                        {shown.map(x => (
                            <li key={x.z.id}><button type="button" onClick={() => go(`#/zikr/${x.z.id}`)}><span>{x.z.reading}</span><b className="font-display tabular">{x.n}</b></button></li>
                        ))}
                        {more > 0 && <li className="zt3-more">{t('дагы {0}', more)}</li>}
                    </ul>
                ) : <p className="zt3-empty">{t('Ар бир зикир ушул жерде саналат. Намаздан кийинки 33-33-34төн баштаңыз.')}</p>}
            </div>
            {last && (
                <button type="button" className="zt3-go" onClick={() => go(`#/zikr/${last.id}`)}>
                    <span className="zt3-go-k">{t('Улантуу')}</span>
                    <span className="zt3-go-n font-display">{last.reading}</span>
                    <ChevronRight className="w-4 h-4" />
                </button>
            )}
        </section>
    );
};

/** Жевшен: the hundred sections read in turn, one round a khatm. The text is
 *  read from the person's own book; here only what was read is marked. */
const CevsenSection: React.FC<{ store: ZikrStore }> = ({ store }) => {
    const c = cevsenOf(store);
    const next = nextPart(c);
    // With a khatm plan, the way in opens today's portion.
    const ps = planState(c);
    const portion = ps && !ps.done && ps.portion.read < ps.portion.to - ps.portion.from + 1 ? ps.portion : null;
    const to = portion ? `#/zikr/cevsen/${portion.from}-${portion.to}` : `#/zikr/cevsen/${next}`;
    return (
        <section className="cv2">
            <div className="kp3-h cv2-h">
                <h3 className="font-display">{t('Жевшен')}</h3>
                <button type="button" className="kp2-edit" onClick={() => go('#/zikr/cevsen')}>{t('Мазмуну')}</button>
            </div>
            <p className="cv2-lead">{t('Жүз бөлүм, кезеги менен. Жүзү окулганда бир хатм болот.')}</p>
            <div className="chg">
                <button type="button" className="chg-cell" onClick={() => go('#/zikr/cevsen')}>
                    <span className="chg-name">{t('Хатм')}</span>
                    <span className="chg-fig font-display tabular">{c.parts.length}<small>/{CEVSEN_PARTS}</small></span>
                    <span className="chg-bar" aria-hidden="true"><i style={{ width: `${(c.parts.length / CEVSEN_PARTS) * 100}%` }} /></span>
                    <small className="chg-line">{c.khatms.length ? t('{0} хатм бүттү', c.khatms.length) : t('{0} бөлүм калды', CEVSEN_PARTS - c.parts.length)}</small>
                </button>
                <button type="button" className="chg-cell" onClick={() => go(to)}>
                    <span className="chg-name">{t('Бүгүн')}</span>
                    <span className="chg-fig font-display tabular">{cevsenToday(c)}<small> {t('бөлүм')}</small></span>
                    <span className="chg-bar" aria-hidden="true"><i style={{ width: portion ? `${Math.min(1, portion.read / (portion.to - portion.from + 1)) * 100}%` : '0%' }} /></span>
                    <small className="chg-line cv2-go">{portion ? t('Бүгүнкү үлүш · {0}', portion.from === portion.to ? portion.from : `${portion.from}–${portion.to}`) : t('{0}-бөлүмдөн окуу', next)} <ChevronRight className="w-3.5 h-3.5" /></small>
                </button>
            </div>
        </section>
    );
};

export const ZikrPage: React.FC<{ arg: string | null; sub?: string | null; theme: Theme; onToggleTheme: () => void }> = ({ arg, sub = null, theme, onToggleTheme }) => {
    const [store, setStore] = useState<ZikrStore>(loadZikr);
    const ref = useRef(store);
    const update = useCallback((fn: (s: ZikrStore) => ZikrStore) => {
        // From the saved copy, not the one on screen: another device's counts
        // may have arrived meanwhile, and the camp is told only the true change.
        const next = fn(loadZikr());
        ref.current = next; saveZikr(next); setStore(next);
        window.dispatchEvent(new Event('tdjamaat-practice'));
        return next;
    }, []);
    // Counts that arrive from another device (or another page) show at once.
    useEffect(() => {
        const on = () => { const z = loadZikr(); ref.current = z; setStore(z); };
        window.addEventListener('tdjamaat-cloud', on);
        window.addEventListener('focus', on);
        return () => { window.removeEventListener('tdjamaat-cloud', on); window.removeEventListener('focus', on); };
    }, []);
    // This jamaat week, Thursday → Wednesday (days still ahead stay empty).
    const week = useMemo(() => { const now = new Date(); const back = (now.getDay() + 3) % 7; const wed = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back + 6); return lastDays(store, 7, wed); }, [store]);
    const totals = useWeekTotals();
    const [fixing, setFixing] = useState(false);
    const { self } = useSelf();
    const synced = !!self;
    const weekMax = Math.max(1, ...week.map(d => d.total));
    const month = useMemo(() => lastDays(store, 30), [store]);
    const monthMax = Math.max(1, ...month.map(d => d.total));
    const todayKey = dayKey(new Date());
    const every = allZikrs(store, isEnglish());
    const favs = every.filter(z => isFav(store, z.id));
    const rest = ZIKRS.filter(z => !isFav(store, z.id));
    const own = every.filter(z => z.id.startsWith('c-') && !isFav(store, z.id));
    // A member's jamaat plan for salawat (СВТ) and istighfar/zikr (ИСТГ), from the latest week.
    const ctx = useContext(AppContext);
    const { data: memberData } = useMemberData(!!self && !ctx.data);
    const jamaatPlan = useMemo(() => {
        const d = ctx.data ?? memberData;
        if (!self || !d) return null;
        for (const w of [...d.weeks].reverse()) {
            const m = w.teams.flatMap(tm => tm.members).find(x => x.id === self.memberId);
            if (m) return { salawat: m.target['СВТ'] ?? 0, zikr: m.target['ИСТГ'] ?? 0 };
        }
        return null;
    }, [ctx.data, memberData, self]);

    // The after-prayer set: three counters in a row.
    const [step, setStep] = useState(0);
    const startSet = useCallback(() => { update(s => AFTER_PRAYER.reduce((acc, _, i) => resetCurrent(acc, `namaz:${i}`), s)); setStep(0); }, [update]);
    // Every visit to the set starts it from the beginning.
    const inSet = arg === 'namaz';
    useEffect(() => { startSet(); }, [inSet, startSet]);
    if (arg === 'namaz') {
        if (step >= AFTER_PRAYER.length) {
            return (
                <AppFrame page="zikr" title={t('Намаздан кийинки тасбих')} back="#/zikr" theme={theme} onToggleTheme={onToggleTheme} ownBar>
                    <div className="text-center py-20">
                        <div className="mx-auto w-16 h-16 rounded-full inline-flex items-center justify-center pop-in" style={{ border: '1px solid var(--gold)', color: 'var(--gold)' }}><Check className="w-7 h-7" /></div>
                        <div className="font-display text-[2.2rem] mt-6" style={{ color: 'var(--text-primary)' }}>{t('Тасбих толду')}</div>
                        <div className="text-[0.95rem] mt-2 tabular" style={{ color: 'var(--text-muted)' }}>33 + 33 + 34 = 100</div>
                        <div className="flex flex-wrap justify-center gap-3 mt-8">
                            <button onClick={startSet} className="btn btn-ghost"><RotateCcw className="w-4 h-4" />{t('Кайра')}</button>
                            <button onClick={() => go('#/zikr')} className="btn btn-primary">{t('Даяр')}</button>
                        </div>
                    </div>
                </AppFrame>
            );
        }
        const z = ZIKRS.find(x => x.id === AFTER_PRAYER[step].id)!;
        return (
            <AppFrame page="zikr" backdrop="none" title={t('Намаздан кийинки тасбих')} back="#/zikr" theme={theme} onToggleTheme={onToggleTheme} ownBar>
                <Counter key={z.id + step} zikr={z} store={store} update={update} sequence={{ index: step, onDone: () => setStep(n => n + 1), onPick: setStep }} />
            </AppFrame>
        );
    }

    if (arg === 'cevsen') {
        const cv = cevsenOf(store);
        const set = (f: (c: CevsenStore) => CevsenStore) => update(s => ({ ...s, cevsen: f(cevsenOf(s)) }));
        const ps = planState(cv);
        const where = parseCevsenSub(sub, loadCevsenView().days, ps ? ps.perDay : 10);
        return (
            <AppFrame page="zikr" backdrop="lattice" title={t('Жевшен')} back={where ? '#/zikr/cevsen' : '#/zikr'} theme={theme} onToggleTheme={onToggleTheme}>
                {where
                    ? <CevsenRead from={where.from} to={where.to} store={cv} onToggle={k => set(c => (c.mine?.includes(k) ? toggleRead(c, k, dayKey(new Date())) : toggleCevsen(c, k)))} onMark={k => set(c => toggleMark(c, k))} onReadAll={(a, b) => set(c => readRange(c, a, b))} />
                    : <CevsenHome store={cv} onPlan={days => set(c => setCevsenPlan(c, days))} onShare={(l, sh, fillTo) => set(c => {
                        // The share set (or taken off); the days said to be read filled in.
                        const x = setMine(c, l, new Date(), l.length ? sh : null);
                        return fillTo && sh && l.length ? fillShare(x, sh.from, fillTo) : x;
                    })} onDay={(k, on) => set(c => setShareDay(c, k, on))} onRead={(n, k) => set(c => toggleRead(c, n, k))} />}
            </AppFrame>
        );
    }

    const zikr = allZikrs(store, isEnglish()).find(z => z.id === arg);
    if (zikr?.id === 'salawat') {
        // Salawat has a page of its own: the week's salawat against the plan
        // (the jamaat's СВТ), the counter, and the other salawat of the site.
        const week = salawatWeek(store), plan = store.weekPlan?.salawat ?? jamaatPlan?.salawat ?? 0;
        return (
            <AppFrame page="zikr" backdrop="none" title={t('Салават')} back="#/zikr" theme={theme} onToggleTheme={onToggleTheme} ownBar>
                <section className="salawat-head">
                    <div className="eyebrow" style={{ color: 'var(--gold)' }}>{t('Пайгамбарыбызга (с.а.в.) салават')}</div>
                    <div className="salawat-figs">
                        <div><b className="tabular">{salawatToday(store)}</b><span>{t('бүгүн')}</span></div>
                        <div><b className="tabular">{week}{plan > 0 && <small> / {plan}</small>}</b><span>{plan > 0 ? t('ушул аптада / план') : t('ушул аптада')}</span></div>
                    </div>
                    {plan > 0 && <div className="salawat-line" aria-hidden="true"><i style={{ width: `${Math.min(100, (week / plan) * 100)}%` }} /></div>}
                    <button type="button" className="fix-open" onClick={() => setFixing(true)}>{t('Эсепти оңдоо')}</button>
                    {fixing && <CountFixer store={store} update={update} onClose={() => setFixing(false)} />}
                </section>
                <Counter key={zikr.id} zikr={zikr} store={store} update={update} />
                <nav className="salawat-more">
                    <button onClick={() => go(`#/tasbihat/${'naaria'}`)}><span>{t('Ан-Наария салаваты')}</span><small>{t('тасбихаттагы салават, санагычы менен')}</small><ChevronRight className="w-4 h-4" /></button>
                    <button onClick={() => go('#/quran/33:56')}><span>{t('«Ахзаб» сүрөсү, 56-аят')}</span><small>{t('салават айтуу буйругу')}</small><ChevronRight className="w-4 h-4" /></button>
                </nav>
            </AppFrame>
        );
    }
    if (zikr) {
        return (
            <AppFrame page="zikr" backdrop="none" title={zikr.reading} back="#/zikr" theme={theme} onToggleTheme={onToggleTheme} ownBar>
                <Counter key={zikr.id} zikr={zikr} store={store} update={update} />
            </AppFrame>
        );
    }

    return (
        <AppFrame page="zikr" title={t('Зикир')} sub={streak(store) > 1 ? t('Катары менен {0} күн', streak(store)) : t('Бүгүн: {0}', todayTotal(store))} theme={theme} onToggleTheme={onToggleTheme}>
            <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-14 lg:items-start max-w-[64rem] mx-auto">
                <div>
                    <ZikrToday store={store} every={every} />
                    <ZikrPlan store={store} update={update} every={every} jamaat={jamaatPlan} />
                    {/* After every prayer: the three phrases and their counts, side by side. */}
                    <button onClick={() => go('#/zikr/namaz')} className="z-after">
                        <span className="eyebrow" style={{ color: 'var(--gold)' }}>{t('Ар бир намаздан кийин')}</span>
                        <span className="z-after-row">
                            {AFTER_PRAYER.map(x => {
                                const z = ZIKRS.find(k => k.id === x.id)!;
                                return (
                                    <span key={x.id} className="z-after-col">
                                        <span dir="rtl" lang="ar" className="quran-text z-after-ar">{z.arabic}</span>
                                        <span className="font-display tabular z-after-n">{x.count}</span>
                                        <span className="z-after-l">{z.reading}</span>
                                    </span>
                                );
                            })}
                        </span>
                        <span className="z-after-go">{t('Баштоо')}<ChevronRight className="w-3.5 h-3.5" /></span>
                    </button>
                    {/* Salawat: a page of its own. */}
                    <button onClick={() => go('#/zikr/salawat')} className="salawat-leaf">
                        <span className="eyebrow" style={{ color: 'var(--gold)' }}>{t('Салават')}</span>
                        <span className="salawat-leaf-n font-display tabular">{salawatWeek(store)}{(store.weekPlan?.salawat ?? jamaatPlan?.salawat ?? 0) > 0 && <small> / {store.weekPlan?.salawat ?? jamaatPlan?.salawat}</small>}</span>
                        <span className="salawat-leaf-l">{t('ушул аптада')}</span>
                        <ChevronRight className="w-4 h-4 salawat-leaf-go" />
                    </button>
                    <CevsenSection store={store} />
                    {favs.length > 0 && (
                        <Section eyebrow={t('Тандалгандар')}>
                            <ul className="bead-list">{favs.map(z => <BeadRow key={z.id} z={z} store={store} onFav={() => update(s => toggleFav(s, z.id))} />)}</ul>
                        </Section>
                    )}
                    <Section eyebrow={t('Зикирлер')}>
                        {/* The zikrs as beads on a thread: a bead fills as today's count nears its number. */}
                        <ul className="bead-list">{rest.map(z => <BeadRow key={z.id} z={z} store={store} onFav={() => update(s => toggleFav(s, z.id))} />)}</ul>
                    </Section>
                    <Section eyebrow={t('Өз зикирлерим')}>
                        {own.length > 0 && <ul className="bead-list">{own.map(z => <BeadRow key={z.id} z={z} store={store} onFav={() => update(s => toggleFav(s, z.id))} />)}</ul>}
                        <NewZikr onAdd={c => update(s => addCustom(s, c))} />
                    </Section>
                </div>
                <div className="lg:sticky lg:top-20">
                    <Section eyebrow={t('Бул апта')}>
                        <div className="zw-head">
                            <div><b className="font-display tabular">{week.reduce((n, d) => n + d.total, 0)}</b><span>{t('ушул аптада')}</span></div>
                            <div><b className="font-display tabular">{allTime(store)}</b><span>{t('баары болуп')}</span></div>
                        </div>
                        <div className="zw-bars" aria-label={t('Бул апта')}>
                            {week.map(d => (
                                <div key={d.key} className="zw-col" data-today={d.key === todayKey || undefined} data-on={d.total > 0 || undefined} title={`${d.total}`}>
                                    <small className="tabular">{d.total > 0 ? d.total : ''}</small>
                                    <span style={{ height: `${Math.max(d.total > 0 ? 8 : 3, (d.total / weekMax) * 100)}%` }} />
                                    <em>{WEEKDAY[d.date.getDay()]}</em>
                                </div>
                            ))}
                        </div>
                        {/* The last thirty days, as a strip of squares: darker for more. */}
                        <div className="zw-month-h"><span className="eyebrow">{t('Акыркы 30 күн')}</span><span className="tabular">{t('{0} күн зикир менен', month.filter(d => d.total > 0).length)}</span></div>
                        <div className="zw-month">
                            {month.map(d => <i key={d.key} title={`${d.date.getDate()}: ${d.total}`} data-l={d.total === 0 ? 0 : d.total < monthMax * 0.25 ? 1 : d.total < monthMax * 0.5 ? 2 : d.total < monthMax * 0.8 ? 3 : 4} data-today={d.key === todayKey || undefined} />)}
                        </div>
                        <button type="button" className="fix-open" onClick={() => setFixing(true)}>{t('Эсепти оңдоо')}</button>
                        {fixing && <CountFixer store={store} update={update} onClose={() => setFixing(false)} />}
                    </Section>
                    <Section eyebrow={t('Менин аптам')}>
                        <MyWeek totals={totals} synced={synced} />
                    </Section>
                    <p className="text-[0.8rem] italic mt-6" style={{ color: 'var(--text-muted)' }}>{synced ? t('Сандар капитандын формасына түшөт.') : t('Сандар ушул телефондо сакталат. Кирсеңиз, жоголбойт.')}</p>
                </div>
            </div>
        </AppFrame>
    );
};
