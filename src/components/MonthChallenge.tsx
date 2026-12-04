// The month challenge on "My plans": Rajab, Sha'ban, Ramadan. Before it is
// chosen, the three levels side by side and what each one asks; once chosen,
// the month's deeds as a ruled list, each with its line and one tap for
// today. What the app already knows (fasts, Qur'an pages, istighfar and
// salawat) fills in by itself.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Minus, Plus } from 'lucide-react';
import { dateLocale, t } from '../i18n';
import type { Challenge, ItemKey, Level, Line, MonthSpan } from '../utils/challenges';
import { ITEMS, LEVELS, LEVEL_NAME, MONTH_NAME, PLANS, WHOLE, addAmount, currentChallenge, expectedPct, linesOf, overall, toggleDay } from '../utils/challenges';
import { ChallengesMissing, adjustChallenge, fetchChallenges, fetchMyChallenge, localChallenge, saveChallenge } from '../services/challengeService';
import { autoProgress } from '../app/challengeAuto';
import { loadCalendar } from '../app/fasting';

const KY_MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const dm = (d: Date) => (dateLocale() ? d.toLocaleDateString(dateLocale()!, { day: 'numeric', month: 'long' }) : `${d.getDate()}-${KY_MONTHS[d.getMonth()]}`);
/** The level can still be changed in the first ten days of the month (and any time before it). */
const CHANGE_UNTIL = 10;

/** A level's mark: a diamond in its own metal. */
export const LevelMark: React.FC<{ level: Level; size?: number; on?: boolean }> = ({ level, size = 14, on = true }) => (
    <i className="lvl-mark" data-level={level} data-on={on || undefined} style={{ width: size, height: size }} aria-hidden="true" />
);

/** The same data, whatever the order of its keys (the database reorders them). */
const same = (a: unknown, b: unknown): boolean => {
    const norm = (v: unknown): unknown => (Array.isArray(v) ? v.map(norm) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([, x]) => !(Array.isArray(x) && x.length === 0)).sort(([x], [y]) => x.localeCompare(y)).map(([k, x]) => [k, norm(x)])) : v);
    return JSON.stringify(norm(a)) === JSON.stringify(norm(b));
};

const amountText = (l: Line) => {
    if (l.def.mode === 'daily') return l.def.unit(l.target);
    if (l.def.key === 'tarawih') return t('бүт ай');
    return l.def.unit(l.target);
};

export const MonthChallenge: React.FC<{ memberId: string; now?: Date }> = ({ memberId, now: at }) => {
    const now = useMemo(() => at ?? new Date(), [at]);
    const offset = useMemo(() => loadCalendar().offset, []);
    const cur = useMemo(() => currentChallenge(now, offset), [now, offset]);
    const span = cur?.span ?? null;
    const [c, setC] = useState<Challenge | null>(() => (span ? localChallenge(memberId, span.key) : null));
    const [missing, setMissing] = useState(false);
    const [loaded, setLoaded] = useState(false);
    const [picking, setPicking] = useState<Level | null>(null);
    const [err, setErr] = useState('');

    useEffect(() => {
        if (!span) return;
        let live = true;
        fetchMyChallenge(memberId, span.key).then(x => { if (live) { setC(x); setLoaded(true); } })
            .catch(e => { if (!live) return; if (e instanceof ChallengesMissing) setMissing(true); setLoaded(true); });
        return () => { live = false; };
    }, [memberId, span]);

    // Saving: a moment after the last tap, so a row of taps is one write.
    const pending = useRef<Challenge | null>(null);
    const timer = useRef(0);
    const save = useCallback((next: Challenge) => {
        setC(next);
        pending.current = next;
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => {
            const p = pending.current; pending.current = null;
            if (p) saveChallenge(p).then(() => setErr('')).catch(e => setErr(e instanceof ChallengesMissing ? '' : t('Сакталбай калды: интернет келгенде кайра аракет кылат.')));
        }, 700);
    }, []);
    useEffect(() => () => { window.clearTimeout(timer.current); if (pending.current) saveChallenge(pending.current).catch(() => undefined); }, []);

    // What the app knows by itself, kept fresh as the person fasts, reads and counts.
    useEffect(() => {
        if (!span || !c || cur?.state !== 'now') return;
        const refresh = () => {
            const daily: Partial<Record<ItemKey, number>> = {};
            for (const l of linesOf(c, span)) if (l.def.mode === 'daily') daily[l.def.key] = l.target;
            const auto = autoProgress(span, daily);
            if (!same(auto, c.progress.auto ?? {})) save({ ...c, progress: { ...c.progress, auto } });
        };
        refresh();
        const evs = ['tdjamaat-calendar', 'tdjamaat-practice', 'tdjamaat-zikr', 'focus'];
        evs.forEach(e => window.addEventListener(e, refresh));
        return () => evs.forEach(e => window.removeEventListener(e, refresh));
    }, [span, c, cur?.state, save]);

    if (!cur || !span || missing) return null;
    const canChange = cur.state === 'soon' || cur.day <= CHANGE_UNTIL;
    const choose = (level: Level) => {
        const next: Challenge = c ? { ...c, level } : { memberId, month: span.key, level, targets: {}, progress: {}, note: null, chosenAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
        setPicking(null);
        save(next);
    };

    const head = (
        <header className="mc-head">
            <span className="eyebrow" style={{ color: 'var(--gold)' }}>{t('Ай чакырыгы')}</span>
            <h3 className="font-display">{MONTH_NAME[span.month]()} <small className="tabular">{span.year}</small></h3>
            <p className="mc-when">
                <span>{dm(span.start)} – {dm(span.end)}</span>
                <span>{cur.state === 'soon' ? (cur.daysLeft === 0 ? t('эртең башталат') : t('{0} күндөн кийин башталат', cur.daysLeft)) : t('{0}-күн · {1} күн калды', cur.day, cur.daysLeft)}</span>
            </p>
        </header>
    );

    if (!loaded && !c) return <section className="mc">{head}</section>;

    // Choosing: the three levels, and what the one in view asks.
    if (!c || picking) {
        const view = picking ?? c?.level ?? 'silver';
        return (
            <section className="mc">
                {head}
                <p className="mc-lead">{t('Айдын деңгээлин өзүңүз тандайсыз. Тизме бирдей, сандары гана башка.')}</p>
                <div className="mc-levels" role="radiogroup" aria-label={t('Деңгээл')}>
                    {LEVELS.map(l => (
                        <button key={l} type="button" role="radio" aria-checked={view === l} data-on={view === l || undefined} data-level={l} onClick={() => setPicking(l)}>
                            <LevelMark level={l} size={18} on={view === l} />
                            <b className="font-display">{LEVEL_NAME[l]()}</b>
                            {c?.level === l && <small>{t('азыркы')}</small>}
                        </button>
                    ))}
                </div>
                <ol className="mc-preview" data-level={view}>
                    {PLANS[span.month].map(([key, ...vals]) => {
                        const n = vals[LEVELS.indexOf(view)];
                        return <li key={key}><span>{ITEMS[key].name()}</span><i aria-hidden="true" /><b className="tabular">{n === WHOLE ? t('бүт ай') : ITEMS[key].unit(n)}</b></li>;
                    })}
                </ol>
                <div className="mc-choose">
                    <button type="button" className="btn btn-primary" onClick={() => choose(view)}>{c ? t('{0} деңгээлине өтүү', LEVEL_NAME[view]()) : t('{0} деңгээлин тандоо', LEVEL_NAME[view]())}</button>
                    {c && <button type="button" className="btn btn-ghost" onClick={() => setPicking(null)}>{t('Жок')}</button>}
                </div>
                {cur.state === 'now' && <p className="mc-foot">{t('Деңгээлди айдын {0}-күнүнө чейин алмаштырса болот.', CHANGE_UNTIL)}</p>}
            </section>
        );
    }

    const lines = linesOf(c, span, cur.state === 'now' ? cur.day : 0);
    const total = overall(lines);
    const should = cur.state === 'now' ? expectedPct(cur.day, span.days) : 0;
    const live = cur.state === 'now';
    const tap = (l: Line, dir = 1) => {
        if (!live) return;
        const key = l.def.key;
        if (l.def.mode === 'day' || l.def.mode === 'daily') save({ ...c, progress: toggleDay(c.progress, key, cur.day) });
        else save({ ...c, progress: addAmount(c.progress, key, dir * l.def.step) });
    };
    return (
        <section className="mc">
            {head}
            <div className="mc-sum">
                <LevelMark level={c.level} size={16} />
                <span className="mc-lvl font-display">{LEVEL_NAME[c.level]()}</span>
                {canChange && <button type="button" className="mc-change" onClick={() => setPicking(c.level)}>{t('алмаштыруу')}</button>}
                <b className="mc-pct font-display tabular">{total}<small>%</small></b>
            </div>
            {live && (
                <div className="mc-line" aria-label={t('Айдын {0}% аткарылды', total)}>
                    <i style={{ width: `${total}%` }} />
                    <u style={{ left: `${should}%` }} title={t('Бүгүнкү күнгө чейин: {0}%', should)} />
                </div>
            )}
            {live && <p className="mc-pace">{total >= should ? t('Мөөнөттөн алдыдасыз') : t('Бүгүнкү күнгө чейин {0}% болушу керек эле', should)}</p>}
            {c.note && <p className="mc-note">{c.note}</p>}
            <ul className="mc-list">
                {lines.map(l => {
                    const k = l.def.key;
                    const dayish = l.def.mode === 'day' || l.def.mode === 'daily';
                    const goal = l.def.mode === 'daily' ? span.days : l.target;
                    const auto = !!l.def.auto && (l.def.mode !== 'amount');
                    const autoToday = auto && live && (c.progress.auto?.d?.[k] ?? []).includes(cur.day);
                    return (
                        <li key={k} data-full={l.pct >= 100 || undefined}>
                            <div className="mc-row">
                                <span className="mc-name">
                                    <b className="font-display">{l.def.name()}</b>
                                    <small>{amountText(l)}{l.changed && <em> · {t('капитан өзгөрткөн')}</em>}</small>
                                </span>
                                <span className="mc-count tabular">{k === 'quran' ? l.done.toFixed(1).replace(/\.0$/, '') : l.done}<small> / {goal}{l.def.mode === 'daily' ? ` ${t('күн')}` : ''}</small></span>
                                {live && (dayish ? (
                                    <button type="button" className="mc-tick" aria-pressed={l.today} disabled={autoToday}
                                        title={autoToday ? t('Эсептегичтен өзү белгиленди') : l.today ? t('Бүгүнкүнү алып салуу') : t('Бүгүн аткардым')}
                                        aria-label={`${l.def.name()}: ${t('бүгүн')}`} onClick={() => tap(l)}>{l.today && <Check className="w-3.5 h-3.5" strokeWidth={3} />}</button>
                                ) : (
                                    <span className="mc-step">
                                        <button type="button" aria-label={t('Азайтуу')} onClick={() => tap(l, -1)}><Minus className="w-3.5 h-3.5" /></button>
                                        <button type="button" aria-label={t('Кошуу')} onClick={() => tap(l, 1)}><Plus className="w-3.5 h-3.5" />{k === 'quran' ? t('пара') : l.def.step > 1 ? l.def.step : ''}</button>
                                    </span>
                                ))}
                            </div>
                            <span className="mc-bar" aria-hidden="true"><i style={{ width: `${l.pct}%` }} /></span>
                        </li>
                    );
                })}
            </ul>
            <p className="mc-foot">
                {live ? t('Орозо, Куран барактары, истигфар жана салават колдонмодон өзү эсептелет. Калганын ушул жерден белгилеңиз.') : t('Ай башталганда ушул жерден белгилей баштайсыз.')}
            </p>
            {err && <p className="mc-foot" style={{ color: 'var(--danger)' }}>{err}</p>}
        </section>
    );
};

export type { MonthSpan };

/* ── the captain's view: the house's challenges ────────────────────────── */

/** Everyone in a house for the month: their level and how far they are; a
 *  tap opens their list. The captain of the house (and the admin) may change
 *  one person's targets and leave them a word; anyone else at the desk only looks. */
export const ChallengeDesk: React.FC<{ people: Array<{ id: string; name: string }>; canAct: boolean }> = ({ people, canAct }) => {
    const offset = useMemo(() => loadCalendar().offset, []);
    const cur = useMemo(() => currentChallenge(new Date(), offset), [offset]);
    const span = cur?.span ?? null;
    const [all, setAll] = useState<Challenge[] | null>(null);
    const [open, setOpen] = useState<string | null>(null);
    const reload = useCallback(() => {
        if (!span) return;
        fetchChallenges([span.key]).then(x => setAll(x ?? null)).catch(() => setAll(null));
    }, [span]);
    useEffect(() => { reload(); }, [reload]);
    if (!cur || !span || all === null) return null;
    const day = cur.state === 'now' ? cur.day : 0;
    const rows = people.map(p => {
        const c = all.find(x => x.memberId === p.id) ?? null;
        const lines = c ? linesOf(c, span, day) : [];
        return { p, c, lines, pct: c ? overall(lines) : -1 };
    }).sort((a, b) => b.pct - a.pct || a.p.name.localeCompare(b.p.name));
    const chosen = rows.filter(r => r.c).length;
    const should = day ? expectedPct(day, span.days) : 0;
    return (
        <section className="mcd">
            <div className="mcd-h">
                <span className="eyebrow" style={{ color: 'var(--gold)' }}>{t('{0} чакырыгы', MONTH_NAME[span.month]())}</span>
                <span className="mcd-sum tabular">{t('{0} / {1} тандады', chosen, rows.length)}{day ? ` · ${t('{0}-күн', day)}` : ` · ${t('{0} күндөн кийин', cur.daysLeft)}`}</span>
            </div>
            <ul className="mcd-list">
                {rows.map(({ p, c, lines, pct }) => (
                    <li key={p.id} data-open={open === p.id || undefined}>
                        <button type="button" className="mcd-row" disabled={!c} onClick={() => setOpen(open === p.id ? null : p.id)} aria-expanded={open === p.id}>
                            {c ? <LevelMark level={c.level} size={11} /> : <i className="lvl-mark is-none" aria-hidden="true" style={{ width: 11, height: 11 }} />}
                            <span className="mcd-name">{p.name}</span>
                            {c ? <>
                                <span className="mcd-bar" aria-hidden="true"><i style={{ width: `${pct}%` }} />{day > 0 && <u style={{ left: `${should}%` }} />}</span>
                                <b className="tabular" data-behind={(day > 0 && pct < should) || undefined}>{pct}%</b>
                            </> : <em>{t('тандай элек')}</em>}
                        </button>
                        {open === p.id && c && <DeskPerson c={c} span={span} lines={lines} canAct={canAct} onSaved={reload} />}
                    </li>
                ))}
            </ul>
        </section>
    );
};

const DeskPerson: React.FC<{ c: Challenge; span: MonthSpan; lines: Line[]; canAct: boolean; onSaved: () => void }> = ({ c, span, lines, canAct, onSaved }) => {
    const [edit, setEdit] = useState(false);
    const [vals, setVals] = useState<Partial<Record<ItemKey, number>>>(() => Object.fromEntries(lines.map(l => [l.def.key, l.target])));
    const [note, setNote] = useState(c.note ?? '');
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState('');
    const save = async () => {
        setBusy(true); setErr('');
        // Only what differs from the level is kept as a change.
        const targets: Partial<Record<ItemKey, number>> = {};
        for (const l of lines) { const v = vals[l.def.key]; if (typeof v === 'number' && v !== l.base) targets[l.def.key] = v; }
        try { await adjustChallenge(c.memberId, span.key, targets, note); setEdit(false); onSaved(); }
        catch (e) { setErr((e as Error)?.message === 'no-access' ? t('Бул адамдын планын өзгөртүүгө укук жок.') : (e as Error)?.message ?? String(e)); }
        setBusy(false);
    };
    return (
        <div className="mcd-open">
            <p className="mcd-lvl"><LevelMark level={c.level} size={12} />{LEVEL_NAME[c.level]()}</p>
            <ul>
                {lines.map(l => (
                    <li key={l.def.key}>
                        <span>{l.def.name()}{l.changed && !edit && <em> · {t('өзгөртүлгөн')}</em>}</span>
                        {edit && l.def.key !== 'tarawih' ? (
                            <input type="number" inputMode="numeric" min={0} max={10000} value={vals[l.def.key] ?? ''} aria-label={l.def.name()}
                                onChange={e => setVals(v => ({ ...v, [l.def.key]: Math.max(0, Math.round(Number(e.target.value) || 0)) }))} />
                        ) : (
                            <b className="tabular">{l.def.key === 'quran' ? l.done.toFixed(1).replace(/\.0$/, '') : l.done}<small> / {l.def.mode === 'daily' ? span.days : l.target}</small></b>
                        )}
                    </li>
                ))}
            </ul>
            {edit ? (
                <>
                    <textarea value={note} onChange={e => setNote(e.target.value.slice(0, 400))} rows={2} placeholder={t('Бир ооз сөз (милдеттүү эмес)')} aria-label={t('Бир ооз сөз')} />
                    <div className="mcd-acts">
                        <button type="button" className="btn btn-primary" disabled={busy} onClick={save}>{t('Сактоо')}</button>
                        <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setEdit(false)}>{t('Жок')}</button>
                    </div>
                    <p className="mc-foot">{t('Күнүмдүк зикирде сан — бир күндө айтыла турган сан.')}</p>
                </>
            ) : (
                <>
                    {c.note && <p className="mc-note">{c.note}</p>}
                    {canAct && <div className="mcd-acts"><button type="button" className="btn btn-ghost" onClick={() => setEdit(true)}>{t('Максатты өзгөртүү')}</button></div>}
                </>
            )}
            {err && <p className="mc-foot" style={{ color: 'var(--danger)' }}>{err}</p>}
        </div>
    );
};

/* ── one line elsewhere (My Day, the calendar): the month and where I am ── */

/** "Rajab challenge · Gold · 34%" (or "choose your level"), a tap to the plans. */
export const ChallengeLink: React.FC<{ memberId: string; now?: Date; onOpen: () => void }> = ({ memberId, now: at, onOpen }) => {
    const now = useMemo(() => at ?? new Date(), [at]);
    const cur = useMemo(() => currentChallenge(now, loadCalendar().offset), [now]);
    const [c, setC] = useState<Challenge | null>(() => (cur ? localChallenge(memberId, cur.span.key) : null));
    // Before the setup file has run, nothing to show.
    const [off, setOff] = useState(false);
    useEffect(() => {
        if (!cur) return;
        let live = true;
        fetchMyChallenge(memberId, cur.span.key).then(x => { if (live) setC(x); }).catch(e => { if (live && e instanceof ChallengesMissing) setOff(true); });
        return () => { live = false; };
    }, [memberId, cur]);
    if (!cur || off) return null;
    const name = MONTH_NAME[cur.span.month]();
    const pct = c ? overall(linesOf(c, cur.span, cur.state === 'now' ? cur.day : 0)) : 0;
    return (
        <button type="button" className="mc-link" onClick={onOpen} data-level={c?.level}>
            {c ? <LevelMark level={c.level} size={10} /> : <i className="lvl-mark is-none" aria-hidden="true" style={{ width: 10, height: 10 }} />}
            <span className="min-w-0 flex-1">
                <b>{t('{0} чакырыгы', name)}</b>
                <small>{c
                    ? (cur.state === 'now' ? `${LEVEL_NAME[c.level]()} · ${t('{0}% аткарылды', pct)}` : t('{0} · {1} күндөн кийин башталат', LEVEL_NAME[c.level](), cur.daysLeft))
                    : (cur.state === 'now' ? t('Деңгээлиңизди тандаңыз') : t('{0} күндөн кийин башталат · деңгээлиңизди тандаңыз', cur.daysLeft))}</small>
            </span>
            <span className="mc-link-go" aria-hidden="true">→</span>
        </button>
    );
};
