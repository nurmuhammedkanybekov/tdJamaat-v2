// The month challenge on "My plans": Rajab, Sha'ban, Ramadan, drawn the way
// the week's result is. Before it is chosen: the three levels on the stage,
// as the week's top three stand (silver, gold, bronze), and what the one in
// view asks. Once chosen: the level's seal in the turning medallion with the
// month's ring around it, one gold number, the meter with today's mark, three
// figures; then the deeds against their goals, in three families, each with
// one quiet action. What the app already knows (fasts, Qur'an pages,
// istighfar and salawat) fills in by itself.
import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useToday } from '../hooks/useNow';
import { Check } from 'lucide-react';
import { Medallion } from './Ornament';
import { HornBand } from './motion';
import { dateLocale, t } from '../i18n';
import type { Challenge, ItemKey, Level, Line, MonthSpan } from '../utils/challenges';
import { fromOf, fullStreak, handOn, setHand, ITEMS, LEVELS, LEVEL_NAME, MONTH_NAME, PLANS, WHOLE, addAmount, currentChallenge, linesOf, markable, monthSpan, overall, ownDays, paceOf, parseMonthKey, resultOf, scaled, setTotal, toggleDay } from '../utils/challenges';
import { ChallengesMissing, LevelLocked, PERSONAL, adjustChallenge, leaveChallenge, fetchChallenges, fetchMyChallenge, fetchMyChallenges, localChallenge, saveChallenge } from '../services/challengeService';
import { AppContext } from '../app/context';
import { dayKey } from '../utils/zikr';
import { autoProgress } from '../app/challengeAuto';
import { loadCalendar } from '../app/fasting';

const KY_MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const dm = (d: Date) => (dateLocale() ? d.toLocaleDateString(dateLocale()!, { day: 'numeric', month: 'long' }) : `${d.getDate()}-${KY_MONTHS[d.getMonth()]}`);

/** A level's mark: a diamond in its own metal. */
export const LevelMark: React.FC<{ level: Level; size?: number; on?: boolean }> = ({ level, size = 14, on = true }) => (
    <i className="lvl-mark" data-level={level} data-on={on || undefined} style={{ width: size, height: size }} aria-hidden="true" />
);

/** The same data, whatever the order of its keys (the database reorders them). */
const same = (a: unknown, b: unknown): boolean => {
    const norm = (v: unknown): unknown => (Array.isArray(v) ? v.map(norm) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([, x]) => !(Array.isArray(x) && x.length === 0)).sort(([x], [y]) => x.localeCompare(y)).map(([k, x]) => [k, norm(x)])) : v);
    return JSON.stringify(norm(a)) === JSON.stringify(norm(b));
};

/** Whole days since a person's challenge last changed (their own marks, or the
 *  app's counts when they open it): a captain sees who has gone quiet. */
const quietDays = (iso: string) => { const t0 = Date.parse(iso); return Number.isFinite(t0) ? Math.floor((Date.now() - t0) / 86400000) : 0; };

const ROMAN: Record<Level, string> = { gold: 'I', silver: 'II', bronze: 'III' };
const METAL: Record<Level, string> = { gold: 'var(--metal-gold)', silver: 'var(--metal-silver)', bronze: 'var(--metal-bronze)' };
/** The deeds in three families, as the jamaat reads them. */
const FAMILIES: Array<{ title: () => string; keys: ItemKey[] }> = [
    { title: () => t('Намаз жана орозо'), keys: ['fast', 'tarawih', 'tahajjud', 'qaza', 'nafl'] },
    { title: () => t('Окуу'), keys: ['quran', 'cevsen', 'risale', 'pirlanta'] },
    { title: () => t('Зикир'), keys: ['istighfar', 'salawat', 'yunus'] }
];

/** A deed's unit without its number: "5 күн" → "күн", "күнүнө 33" → "күнүнө". */
const unitWord = (key: ItemKey, n: number): string => {
    const s = ITEMS[key].unit(n), k = String(n), i = s.indexOf(k);
    return i < 0 ? s : `${s.slice(0, i)}${s.slice(i + k.length)}`.trim();
};

/** A level's seal: an engraved ring in its metal, a diamond inside, its numeral. */
export const LevelSeal: React.FC<{ level: Level; size?: number; on?: boolean; pct?: number; should?: number }> = ({ level, size = 96, on = true, pct, should }) => {
    const m = METAL[level];
    const R = 44, C = 2 * Math.PI * R;
    const at = (p: number) => { const a = (p / 100) * 2 * Math.PI - Math.PI / 2; return [50 + Math.cos(a) * R, 50 + Math.sin(a) * R]; };
    return (
        <svg viewBox="0 0 100 100" width={size} height={size} className="lvl-seal" data-on={on || undefined} aria-hidden="true" style={{ color: m }}>
            <circle cx="50" cy="50" r="49" fill="none" stroke="currentColor" strokeWidth=".4" strokeDasharray=".6 2.4" opacity=".8" />
            <circle cx="50" cy="50" r={R} fill="none" stroke="currentColor" strokeWidth={pct === undefined ? .8 : .6} opacity={pct === undefined ? .9 : .28} />
            {pct !== undefined && (
                <circle cx="50" cy="50" r={R} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"
                    strokeDasharray={`${(Math.min(100, pct) / 100) * C} ${C}`} transform="rotate(-90 50 50)" className="lvl-seal-arc" />
            )}
            {should !== undefined && should > 0 && (() => { const [x, y] = at(should); return <circle cx={x} cy={y} r="2.4" fill="var(--page-plane)" stroke="currentColor" strokeWidth=".8" />; })()}
            <circle cx="50" cy="50" r="33" fill="none" stroke="currentColor" strokeWidth=".4" opacity=".5" />
            <circle cx="50" cy="50" r="17" fill={on ? 'currentColor' : 'none'} fillOpacity={on ? .16 : 0} stroke="currentColor" strokeWidth=".9" />
            <text x="50" y="55.5" textAnchor="middle" className="lvl-seal-n" fill="currentColor">{ROMAN[level]}</text>
        </svg>
    );
};

/** A deed opened: the whole month as a row of days (to mark a day forgotten,
 *  or take one back), or the exact total for an amount. */
const DeedDays: React.FC<{ c: Challenge; l: Line; span: MonthSpan; today: number; onToggle: (day: number) => void }> = ({ c, l, span, today, onToggle }) => {
    const k = l.def.key;
    const mine = new Set(c.progress.d?.[k] ?? []), auto = new Set(c.progress.auto?.d?.[k] ?? []);
    return (
        <div className="mc2-open">
            <ol className="mc2-days" aria-label={t('Айдын күндөрү')}>
                {Array.from({ length: span.days }, (_, i) => i + 1).map(d => {
                    const isAuto = auto.has(d), on = isAuto || mine.has(d), can = markable(d, today) && !isAuto && d >= fromOf(c.progress);
                    return (
                        <li key={d}>
                            <button type="button" disabled={!can} aria-pressed={on} data-on={on || undefined} data-auto={isAuto || undefined} data-today={d === today || undefined}
                                title={isAuto ? t('Колдонмо белгиледи') : !markable(d, today) ? t('Бул күн али келе элек') : undefined}
                                aria-label={t('{0}-күн', d)} onClick={() => onToggle(d)}><i aria-hidden="true" /><small className="tabular">{d}</small></button>
                        </li>
                    );
                })}
            </ol>
            <p className="mc2-open-note">{l.def.auto ? t('Толук белги — колдонмо эсептеген күн.') : t('Унутуп калган күндү ушул жерден белгилеңиз.')}</p>
        </div>
    );
};
const DeedTotal: React.FC<{ c: Challenge; l: Line; onSet: (total: number) => void }> = ({ c, l, onSet }) => {
    const k = l.def.key;
    const pages = k === 'quran';
    const auto = c.progress.auto?.n?.[k] ?? 0;
    const now = (c.progress.n?.[k] ?? 0) + auto;
    const [v, setV] = useState(String(now));
    useEffect(() => { setV(String(now)); }, [now]);
    const commit = () => { const n = Number(v); if (Number.isFinite(n) && n >= 0 && n !== now) onSet(n); };
    return (
        <div className="mc2-open">
            <label className="mc2-total">
                <span>{t('Жалпы')}</span>
                <input type="number" inputMode="numeric" min={0} max={100000} value={v} onChange={e => setV(e.target.value)} onBlur={commit} onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />
                <span>{pages ? t('бет') : k === 'cevsen' ? t('бөлүм') : k === 'nafl' ? t('жолу') : t('бет')}</span>
            </label>
            <p className="mc2-open-note">{pages ? (auto ? t('Куран окугучтан {0} бет кошулду. 20 бет — бир пара.', auto) : t('20 бет — бир пара. Куран окугучта окугандарыңыз кошулат.')) : k === 'cevsen' ? (auto ? t('Жевшен окугучтан {0} бөлүм кошулду. 100 бөлүм — бир хатм.', auto) : t('Зикир бетинде окуган бөлүмдөрүңүз кошулат.')) : t('Ушул айдагы жалпысын жазыңыз.')}</p>
        </div>
    );
};

/** The months gone: the level and how each ended. */
const PastMonths: React.FC<{ list: Challenge[]; offset: number }> = ({ list, offset }) => {
    const rows = list.map(c => { const m = parseMonthKey(c.month); const sp = m ? monthSpan(m.year, m.month, offset) : null; return m && sp ? { c, m, r: resultOf(c, sp) } : null; }).filter((x): x is NonNullable<typeof x> => !!x);
    if (!rows.length) return null;
    return (
        <div className="mc2-fam">
            <div className="mc2-sec"><span className="eyebrow" style={{ color: 'var(--gold)' }}>{t('Мурунку айлар')}</span><i aria-hidden="true" /></div>
            <ul className="plan-rows">
                {rows.map(({ c, m, r }) => (
                    <li key={c.month} className={r.pct >= 100 ? 'is-met' : ''}>
                        <div className="flex items-center gap-3 min-w-0">
                            <LevelSeal level={c.level} size={34} />
                            <span className="font-display text-[1.12rem] truncate" style={{ color: 'var(--text-primary)' }}>{MONTH_NAME[m.month]()} <small className="tabular" style={{ color: 'var(--text-muted)' }}>{m.year}</small></span>
                            <span className="text-[0.66rem] tracking-[0.12em] uppercase flex-shrink-0" style={{ color: METAL[c.level] }}>{LEVEL_NAME[c.level]()}</span>
                            <span className="leader" />
                            <span className="tabular text-[1.1rem] flex-shrink-0" style={{ color: r.pct >= 100 ? 'var(--gold)' : 'var(--text-primary)' }}>{r.pct}%</span>
                        </div>
                        <div className="flex items-center gap-3 mt-2 pl-[2.9rem]">
                            <span className="plan-track"><span style={{ width: `${r.pct}%` }} /></span>
                            <span className="text-[0.76rem] tabular flex-shrink-0" style={{ color: 'var(--text-muted)' }}>{t('{0} / {1} толук', r.full, r.of)}</span>
                        </div>
                    </li>
                ))}
            </ul>
        </div>
    );
};

export const MonthChallenge: React.FC<{ memberId: string; now?: Date }> = ({ memberId, now: at }) => {
    const today = useToday();
    const now = at ?? today;
    const offset = useMemo(() => loadCalendar().offset, []);
    const cur = useMemo(() => currentChallenge(now, offset), [now, offset]);
    const span = cur?.span ?? null;
    const [held, setC] = useState<Challenge | null>(() => (span ? localChallenge(memberId, span.key) : null));
    // Only this month's: when the date crosses into the next month, last month's is never shown or written to.
    const c = held && span && held.month === span.key ? held : null;
    const [missing, setMissing] = useState(false);
    const [loaded, setLoaded] = useState(false);
    const [picking, setPicking] = useState<Level | null>(null);
    const [err, setErr] = useState('');
    const [open, setOpen] = useState<ItemKey | null>(null);
    // The months gone (for the history, and the level to start the next month from).
    const [past, setPast] = useState<Challenge[]>([]);
    // A member's level is theirs until the month begins; from its first day
    // their captain changes it (a captain's own: the admin). One's own month
    // outside the jamaat stays one's own to change.
    const role = useContext(AppContext).role;
    const personal = memberId === PERSONAL;
    const asker = role === 'leader' ? t('админге') : t('капитаныңызга');
    const startsOn = span ? dayKey(span.start) : undefined;
    const startsRef = useRef(startsOn);
    startsRef.current = startsOn;
    useEffect(() => {
        let live = true;
        fetchMyChallenges(memberId).then(all => { if (live) setPast(all.filter(x => !span || x.month < span.key)); }).catch(e => { if (live && e instanceof ChallengesMissing) setMissing(true); });
        return () => { live = false; };
    }, [memberId, span]);

    useEffect(() => {
        if (!span) return;
        let live = true;
        fetchMyChallenge(memberId, span.key, dayKey(span.start)).then(x => { if (live) { setC(x); setLoaded(true); } })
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
            if (p) saveChallenge(p, startsRef.current).then(() => setErr('')).catch(e => {
                if (e instanceof LevelLocked) {
                    // The month began before this change reached the jamaat: the saved level stands.
                    setErr(t('Ай башталып калды. Деңгээлди эми {0} аркылуу алмаштырасыз.', asker));
                    fetchMyChallenge(p.memberId, p.month, startsRef.current).then(x => { if (x) setC(x); }).catch(() => undefined);
                    return;
                }
                setErr(e instanceof ChallengesMissing ? '' : t('Азырынча сакталган жок. Интернет келгенде кайра аракет кылат.'));
            });
        }, 700);
    }, [asker]);
    useEffect(() => () => { window.clearTimeout(timer.current); if (pending.current) saveChallenge(pending.current, startsRef.current).catch(() => undefined); }, []);

    // What the app knows by itself, kept fresh as the person fasts, reads and counts.
    useEffect(() => {
        if (!span || !c || cur?.state !== 'now') return;
        const refresh = () => {
            const daily: Partial<Record<ItemKey, number>> = {};
            for (const l of linesOf(c, span)) if (l.def.mode === 'daily') daily[l.def.key] = l.target;
            const auto = autoProgress(span, daily, fromOf(c.progress));
            if (!same(auto, c.progress.auto ?? {})) save({ ...c, progress: { ...c.progress, auto } });
        };
        refresh();
        const evs = ['tdjamaat-calendar', 'tdjamaat-practice', 'tdjamaat-zikr', 'focus'];
        evs.forEach(e => window.addEventListener(e, refresh));
        return () => evs.forEach(e => window.removeEventListener(e, refresh));
    }, [span, c, cur?.state, save]);

    if (missing) return null;
    // Outside the holy months: only what is gone, if anything.
    if (!cur || !span) return past.length ? <section className="mc2"><PastMonths list={past} offset={offset} /></section> : null;
    if (!loaded && !c) return null;
    const prev = past[0] ?? null;
    const prevSpan = prev ? (() => { const m = parseMonthKey(prev.month); return m ? monthSpan(m.year, m.month, offset) : null; })() : null;
    const canChange = personal || role === 'admin' || role === 'admin2' || cur.state === 'soon';
    const choose = (level: Level) => {
        // Joined after the first day: the month counts from today, the goals fitted to the days left.
        const late = cur.state === 'now' && cur.day > 1 ? { from: cur.day } : {};
        const next: Challenge = c ? { ...c, level } : { memberId, month: span.key, level, targets: {}, progress: late, note: null, chosenAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
        setPicking(null);
        save(next);
    };
    const leave = () => {
        if (!c || cur.state !== 'soon' || !window.confirm(t('{0} чакырыгына катышпай каласызбы? Ай башталганга чейин кайра тандасаңыз болот.', MONTH_NAME[span.month]()))) return;
        window.clearTimeout(timer.current); pending.current = null;
        leaveChallenge(memberId, span.key)
            .then(() => { setC(null); setPicking(null); setErr(''); })
            .catch(e => setErr((e as Error)?.message === 'no-access' ? t('Ай башталып калды, эми чыгууга болбойт.') : t('Азырынча сакталган жок. Интернет келгенде кайра аракет кылат.')));
    };
    const when = cur.state === 'soon'
        ? (cur.daysLeft <= 1 ? t('эртең башталат') : t('{0} күндөн кийин башталат', cur.daysLeft))
        : t('{0}-күн · {1} күн калды', cur.day, cur.daysLeft);

    /* ── choosing: the three levels on the stage, as the week's top three ── */
    // Choosing after the first day: the goals are for the days left, today included.
    const lateDays = c ? ownDays(c.progress, span.days) : cur.state === 'now' ? span.days - cur.day + 1 : span.days;
    if (!c || picking) {
        // Last month's result suggests this month's level: a step up after a full month, a step down after a hard one.
        const prevPct = prev && prevSpan ? resultOf(prev, prevSpan).pct : null;
        const suggest: Level | null = prev && prevPct !== null
            ? (prevPct >= 90 && prev.level !== 'gold' ? LEVELS[LEVELS.indexOf(prev.level) - 1] : prevPct < 50 && prev.level !== 'bronze' ? LEVELS[LEVELS.indexOf(prev.level) + 1] : prev.level)
            : null;
        const view = picking ?? c?.level ?? suggest ?? 'gold';
        const order: Level[] = ['silver', 'gold', 'bronze'];
        // Under each level, two of its numbers: the fasts (or the nights) and the Qur'an.
        const summary = (l: Level) => {
            const pick = (k: ItemKey): number | null => { const r = PLANS[span.month].find(x => x[0] === k); return r ? (r[1 + LEVELS.indexOf(l)] as number) : null; };
            const first: ItemKey = pick('fast') !== null ? 'fast' : 'tahajjud';
            const f = pick(first), q = pick('quran');
            return [f !== null && f !== WHOLE ? ITEMS[first].unit(f) : null, q !== null ? ITEMS.quran.unit(q) : null].filter(Boolean).join(' · ');
        };
        return (
            <section className="mc2" aria-label={t('Ай чакырыгы')}>
                <div className="stage mc2-stage">
                    <HornBand className="stage-band" />
                    <div className="stage-inner">
                        <div className="text-center">
                            <div className="eyebrow" style={{ color: 'var(--gold)' }}>{t('Ай чакырыгы')}</div>
                            <h2 className="font-display stage-title mt-2">{MONTH_NAME[span.month]()}</h2>
                            <p className="mc2-when">{dm(span.start)} – {dm(span.end)} · {when}</p>
                            <p className="mc2-lead">{t('Өзүңүзгө ылайыктуусун тандаңыз.')}</p>
                            {!c && lateDays < span.days && <p className="mc2-late">{t('Кеч эмес. Максаттар калган {0} күнгө ылайыкталды.', lateDays)}</p>}
                            {prev && prevSpan && !c && <p className="mc2-prev">{t('Мурунку айда: {0} · {1} · {2}%', MONTH_NAME[prevSpan.month](), LEVEL_NAME[prev.level](), prevPct)}
                                {suggest && suggest !== prev.level && <><br />{LEVELS.indexOf(suggest) < LEVELS.indexOf(prev.level) ? t('Толук аткардыңыз. Бул айда {0} деңгээлин сынап көрүңүз.', LEVEL_NAME[suggest]()) : t('Бул айда {0} деңгээли ылайыктуураак болушу мүмкүн.', LEVEL_NAME[suggest]())}</>}</p>}
                        </div>
                        <div className="mc2-pod" role="radiogroup" aria-label={t('Деңгээл')}>
                            {order.map(l => (
                                <button key={l} type="button" role="radio" aria-checked={view === l} data-on={view === l || undefined} data-level={l} onClick={() => setPicking(l)}>
                                    <LevelSeal level={l} size={l === 'gold' ? 104 : 86} on={view === l} />
                                    <b className="font-display">{LEVEL_NAME[l]()}</b>
                                    <small>{summary(l)}</small>
                                    <span className="mc2-ped" style={{ ['--m' as string]: METAL[l] }}>{c?.level === l ? t('азыркы') : ''}</span>
                                </button>
                            ))}
                        </div>
                    </div>
                    <HornBand className="stage-band" />
                </div>
                <div className="mc2-body">
                    {/* The level's numbers as tiles, large in its metal with the unit,
                        the deed's name under; a family to a row. */}
                    <div className="mc2-lv" data-level={view}>
                        {FAMILIES.map(fam => {
                            const rows = PLANS[span.month].filter(r => fam.keys.includes(r[0]));
                            if (!rows.length) return null;
                            return (
                                <section key={fam.keys[0]} className="mc2-lv-fam">
                                    <h3 className="font-display">{fam.title()}</h3>
                                    <ol>
                                        {rows.map(([key, ...vals]) => {
                                            const raw = vals[LEVELS.indexOf(view)] as number;
                                            const n = raw === WHOLE ? lateDays : ITEMS[key].mode === 'daily' ? raw : scaled(raw, lateDays, span.days);
                                            return (
                                                <li key={key}>
                                                    <span className="mc2-lv-fig"><span key={view} className="mc2-lv-n font-display tabular" style={{ color: METAL[view] }}>{n}</span><small>{raw === WHOLE ? `${unitWord(key, n)} · ${t('бүт ай')}` : unitWord(key, n)}</small></span>
                                                    <b className="font-display">{ITEMS[key].name()}</b>
                                                </li>
                                            );
                                        })}
                                    </ol>
                                </section>
                            );
                        })}
                    </div>
                    <div className="mc2-choose">
                        <button type="button" className="btn btn-primary" onClick={() => choose(view)}>{c ? t('{0} деңгээлине өтүү', LEVEL_NAME[view]()) : t('{0} деңгээлин тандоо', LEVEL_NAME[view]())}</button>
                        {c && <button type="button" className="btn btn-ghost" onClick={() => setPicking(null)}>{t('Жок')}</button>}
                    </div>
                    {/* Said before the choice, not after: from the first day the level is fixed. */}
                    {!personal && <p className="mc2-rule">{t('Ай башталгандан кийин деңгээлди {0} айтып гана алмаштырса болот.', asker)}</p>}
                </div>
            </section>
        );
    }

    /* ── the month: a hero like the week's, then the deeds against their goals ── */
    const live = cur.state === 'now';
    const lines = linesOf(c, span, live ? cur.day : 0);
    const total = overall(lines);
    const should = live ? paceOf(c.progress, cur.day, span.days) : 0;
    const sinceYesterday = live ? paceOf(c.progress, cur.day - 1, span.days) : 0;
    const full = lines.filter(l => l.pct >= 100).length;
    const todayDone = lines.filter(l => l.today).length;
    const todayAll = lines.filter(l => l.def.mode === 'day' || l.def.mode === 'daily').length;
    const tap = (l: Line, dir = 1) => {
        if (!live) return;
        if (l.def.mode === 'day' || l.def.mode === 'daily') save({ ...c, progress: toggleDay(c.progress, l.def.key, cur.day) });
        else {
            // Added today: part of today's own amount (My Day shows it); taken back past today's, from the month's total.
            const k = l.def.key, mine = (handOn(c.progress, cur.day)[k] ?? 0) + dir * l.def.step;
            save({ ...c, progress: mine >= 0 ? setHand(c.progress, cur.day, k, mine) : addAmount(c.progress, k, dir * l.def.step) });
        }
    };
    return (
        <section className="mc2" aria-label={t('Ай чакырыгы')}>
            <div className="mine-hero mc2-hero">
                <div className="flex flex-col items-center text-center">
                    <span className="mc2-seal">
                        <span className="mine-face-medallion" aria-hidden="true"><Medallion size={230} className="spin-slow" /></span>
                        <LevelSeal level={c.level} size={118} pct={live ? total : undefined} should={live ? should : undefined} />
                    </span>
                    <div className="eyebrow mt-1" style={{ color: 'var(--gold)' }}>{t('Ай чакырыгы')}</div>
                    <h2 className="font-display text-[2.3rem] sm:text-[2.7rem] leading-tight mt-1" style={{ color: 'var(--text-primary)' }}>{MONTH_NAME[span.month]()}</h2>
                    <div className="eyebrow mt-1">{LEVEL_NAME[c.level]()} · {fromOf(c.progress) > 1 ? t('{0}-күндөн тартып', fromOf(c.progress)) : `${dm(span.start)} – ${dm(span.end)}`}</div>
                    <p className="text-[0.85rem] italic mt-2" style={{ color: 'var(--text-muted)' }}>{when}{canChange
                        ? <> · <button type="button" className="mc2-change" onClick={() => setPicking(c.level)}>{t('деңгээлди алмаштыруу')}</button>
                            {/* Until the month begins one may also step out of it altogether. */}
                            {cur.state === 'soon' && <> · <button type="button" className="mc2-change" onClick={leave}>{t('катышпай калуу')}</button></>}</>
                        : <> · {t('деңгээлди алмаштыруу үчүн {0} айтыңыз', asker)}</>}
                        {c.levelBy === 'leader' && <> · {t('деңгээлди капитан өзгөрттү')}</>}{c.levelBy === 'admin' && <> · {t('деңгээлди админ өзгөрттү')}</>}</p>
                </div>
                {live ? (
                    <div className="text-center mt-6 mine-rise">
                        <div className="font-display tabular leading-none text-[4.8rem] sm:text-[5.6rem] gold-sheen">{total}<span className="mc2-pct">%</span></div>
                        <div className="mine-meter mt-5" role="img" aria-label={t('Айдын {0}% аткарылды', total)}>
                            <span className="mine-meter-fill" style={{ width: `${total}%` }} />
                            <span className="mine-meter-plan" style={{ left: `${should}%` }}><span>{t('бүгүн {0}%', should)}</span></span>
                        </div>
                        {/* Behind only by the days that are over: today is still open. */}
                        <div className="text-[0.9rem] mt-7" style={{ color: total >= should ? 'var(--gold)' : 'var(--text-secondary)' }}>{total >= should ? t('Мөөнөттөн алдыдасыз') : total >= sinceYesterday ? t('Бүгүнкү максат: {0}%', should) : t('Кечээге чейин {0}% болушу керек эле', sinceYesterday)}</div>
                    </div>
                ) : (
                    <p className="text-center mt-6 text-[0.95rem]" style={{ color: 'var(--text-secondary)' }}>{t('Ай башталганда ушул жерден белгилейсиз.')}</p>
                )}
                {live && (
                    <dl className="mine-facts mt-7">
                        <div><dt className="eyebrow">{t('Ай')}</dt><dd className="font-display tabular">{cur.day}<small> / {span.days}</small></dd></div>
                        <div><dt className="eyebrow">{t('Аткарылды')}</dt><dd className="font-display tabular">{full}<small> / {lines.length}</small></dd></div>
                        <div><dt className="eyebrow">{t('Бүгүн')}</dt><dd className="font-display tabular" style={{ color: todayDone ? 'var(--gold)' : undefined }}>{todayDone}<small> / {todayAll}</small></dd></div>
                    </dl>
                )}
            </div>

            {c.note && <p className="mc-note mt-10">{c.note}</p>}

            {FAMILIES.map(fam => {
                const rows = lines.filter(l => fam.keys.includes(l.def.key));
                if (!rows.length) return null;
                return (
                    <div key={fam.keys[0]} className="mc2-fam">
                        <div className="mc2-sec"><span className="eyebrow" style={{ color: 'var(--gold)' }}>{fam.title()}</span><i aria-hidden="true" /></div>
                        <ul className="plan-rows">
                            {rows.map(l => {
                                const k = l.def.key;
                                const dayish = l.def.mode === 'day' || l.def.mode === 'daily';
                                const goal = l.def.mode === 'daily' ? ownDays(c.progress, span.days) : l.target;
                                const met = l.pct >= 100;
                                const autoToday = live && !!l.def.auto && dayish && (c.progress.auto?.d?.[k] ?? []).includes(cur.day);
                                const done = k === 'quran' || k === 'cevsen' ? l.done.toFixed(1).replace(/\.0$/, '') : l.done;
                                return (
                                    <li key={k} className={met ? 'is-met' : ''}>
                                        <div className="flex items-baseline gap-2 min-w-0">
                                            <button type="button" className="mc2-name font-display text-[1.12rem] truncate" disabled={!live} aria-expanded={open === k} onClick={() => setOpen(open === k ? null : k)}>{l.def.name()}</button>
                                            <span className="text-[0.66rem] tracking-[0.12em] flex-shrink-0 uppercase" style={{ color: 'var(--text-muted)' }}>{l.def.mode === 'daily' ? l.def.unit(l.target) : k === 'tarawih' ? t('бүт ай') : ''}</span>
                                            <span className="leader" />
                                            <span className="tabular text-[1.1rem] flex-shrink-0" style={{ color: met ? 'var(--gold)' : 'var(--text-primary)' }}>{done}<span className="text-[0.85rem]" style={{ color: 'var(--text-muted)' }}> / {goal}{l.def.mode === 'daily' ? ` ${t('күн')}` : ''}</span></span>
                                            {live && dayish && (
                                                <button type="button" className="mc2-tick" aria-pressed={l.today} disabled={autoToday}
                                                    title={autoToday ? t('Эсептегичтен белгиленди') : l.today ? t('Бүгүнкүнү алып салуу') : t('Бүгүн аткардым')}
                                                    aria-label={`${l.def.name()}: ${t('бүгүн')}`} onClick={() => tap(l)}>{l.today && <Check className="w-3 h-3" strokeWidth={3} />}</button>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-3 mt-2">
                                            <span className="plan-track"><span style={{ width: `${l.pct}%` }} /></span>
                                            <span className="text-[0.76rem] tabular flex-shrink-0 text-right" style={{ color: met ? 'var(--gold)' : 'var(--text-secondary)' }}>
                                                {met ? t('аткарылды') : `${Math.round(l.pct)}%`}{l.changed && <em className="mc2-changed"> · {t('капитан өзгөрткөн')}</em>}
                                            </span>
                                            {live && !dayish && (
                                                <span className="mc2-amt">
                                                    <button type="button" onClick={() => tap(l, -1)} aria-label={t('Азайтуу')}>−</button>
                                                    <button type="button" onClick={() => tap(l, 1)}>+{k === 'quran' ? ` ${t('пара')}` : k === 'cevsen' ? ` ${t('{0} бөлүм', l.def.step)}` : l.def.step > 1 ? ` ${t('{0} бет', l.def.step)}` : ''}</button>
                                                </span>
                                            )}
                                        </div>
                                        {live && open === k && (dayish
                                            ? <DeedDays c={c} l={l} span={span} today={cur.day} onToggle={d => save({ ...c, progress: toggleDay(c.progress, k, d) })} />
                                            : <DeedTotal c={c} l={l} onSet={n => save({ ...c, progress: setTotal(c.progress, k, n) })} />)}
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                );
            })}
            {live && <p className="mc-foot mt-6">{t('Орозо, Куран, истигфар жана салават колдонмодон өзү толот.')}</p>}
            <PastMonths list={past} offset={offset} />
            {err && <p className="mc-foot" style={{ color: 'var(--danger)' }}>{err}</p>}
        </section>
    );
};

/* ── the captain's view: the house's challenges ────────────────────────── */

/** Everyone in a house for the month: their level and how far they are; a
 *  tap opens their list. The captain of the house (and the admin) may change
 *  one person's targets and leave them a word; anyone else at the desk only looks. */
/** `list` and `onChanged`: the month's rows already loaded by the jamaat board
 *  (no second request); `bare`: without the heading (the board has its own). */
/** `selfId`: the captain's own person (their own level is the admin's to change). */
export const ChallengeDesk: React.FC<{ people: Array<{ id: string; name: string }>; canAct: boolean; list?: Challenge[] | null; onChanged?: () => void; bare?: boolean; selfId?: string | null }> = ({ people, canAct, list, onChanged, bare, selfId }) => {
    const offset = useMemo(() => loadCalendar().offset, []);
    const today = useToday();
    const cur = useMemo(() => currentChallenge(today, offset), [today, offset]);
    const span = cur?.span ?? null;
    const [own, setOwn] = useState<Challenge[] | null>(null);
    const [open, setOpen] = useState<string | null>(null);
    const given = list !== undefined;
    const reload = useCallback(() => {
        if (given) { onChanged?.(); return; }
        if (!span) return;
        fetchChallenges([span.key]).then(x => setOwn(x ?? null)).catch(() => setOwn(null));
    }, [span, given, onChanged]);
    useEffect(() => { if (!given) reload(); }, [reload, given]);
    const all = given ? list : own;
    if (!cur || !span || all === null) return null;
    const day = cur.state === 'now' ? cur.day : 0;
    const rows = people.map(p => {
        const c = all.find(x => x.memberId === p.id) ?? null;
        const lines = c ? linesOf(c, span, day) : [];
        return { p, c, lines, pct: c ? overall(lines) : -1 };
    }).sort((a, b) => b.pct - a.pct || a.p.name.localeCompare(b.p.name));
    const chosen = rows.filter(r => r.c).length;
    const should = day ? paceOf(undefined, day, span.days) : 0;
    const counted = rows.filter(r => r.c);
    const avg = counted.length ? Math.round(counted.reduce((s2, r) => s2 + r.pct, 0) / counted.length) : 0;
    // Behind by each one's own month (a late start has its own pace).
    const behind = day ? counted.filter(r => r.pct < paceOf(r.c!.progress, day, span.days)).length : 0;
    return (
        <section className="mcd" data-bare={bare || undefined}>
            {!bare && <div className="mcd-h">
                <span className="eyebrow" style={{ color: 'var(--gold)' }}>{t('{0} чакырыгы', MONTH_NAME[span.month]())}</span>
                <span className="mcd-sum tabular">{t('{0} / {1} тандады', chosen, rows.length)}{day ? ` · ${t('{0}-күн', day)}` : ` · ${t('{0} күндөн кийин', cur.daysLeft)}`}</span>
            </div>}
            {!bare && day > 0 && counted.length > 0 && (
                <dl className="mine-facts mcd-facts">
                    <div><dt className="eyebrow">{t('Үйдүн орточосу')}</dt><dd className="font-display tabular" style={{ color: 'var(--gold)' }}>{avg}<small>%</small></dd></div>
                    <div><dt className="eyebrow">{t('Бүгүнкү күнгө')}</dt><dd className="font-display tabular">{should}<small>%</small></dd></div>
                    <div><dt className="eyebrow">{t('Артта')}</dt><dd className="font-display tabular">{behind}<small> / {counted.length}</small></dd></div>
                </dl>
            )}
            <ul className="mcd-list">
                {rows.map(({ p, c, lines, pct }) => (
                    <li key={p.id} data-open={open === p.id || undefined}>
                        <button type="button" className="mcd-row" disabled={!c} onClick={() => setOpen(open === p.id ? null : p.id)} aria-expanded={open === p.id}>
                            {c ? <LevelMark level={c.level} size={11} /> : <i className="lvl-mark is-none" aria-hidden="true" style={{ width: 11, height: 11 }} />}
                            <span className="mcd-name">{p.name}{c && day > 0 && quietDays(c.updatedAt) >= 2 ? <small className="mcd-quiet">{t('{0} күн мурун', quietDays(c.updatedAt))}</small> : c && day > 0 && fullStreak(c.progress, day) > 1 ? <small className="mcd-quiet is-streak">{t('Катары менен {0} толук күн', fullStreak(c.progress, day))}</small> : null}</span>
                            {c ? <>
                                <span className="mcd-bar" aria-hidden="true"><i style={{ width: `${pct}%` }} />{day > 0 && <u style={{ left: `${paceOf(c.progress, day, span.days)}%` }} />}</span>
                                <b className="tabular" data-behind={(day > 0 && pct < paceOf(c.progress, day, span.days)) || undefined}>{pct}%</b>
                            </> : <em>{t('тандай элек')}</em>}
                        </button>
                        {open === p.id && c && <DeskPerson c={c} span={span} lines={lines} canAct={canAct} isSelf={!!selfId && selfId === p.id} onSaved={reload} />}
                    </li>
                ))}
            </ul>
        </section>
    );
};

const DeskPerson: React.FC<{ c: Challenge; span: MonthSpan; lines: Line[]; canAct: boolean; isSelf?: boolean; onSaved: () => void }> = ({ c, span, lines, canAct, isSelf, onSaved }) => {
    const [edit, setEdit] = useState(false);
    // Changing the level: a person's own choice until the month begins; then
    // the captain's (what was done stays, the captain's changed numbers give
    // way to the new level's).
    const [lvl, setLvl] = useState<Level | null>(null);
    const begun = new Date() >= span.start;
    const changeLevel = async (to: Level) => {
        setBusy(true); setErr('');
        try { await adjustChallenge(c.memberId, span.key, {}, c.note, to); setLvl(null); onSaved(); }
        catch (e) { setErr((e as Error)?.message === 'no-access' ? t('Бул адамдын планын өзгөртүүгө укук жок.') : (e as Error)?.message ?? String(e)); }
        setBusy(false);
    };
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
                            <b className="tabular">{l.def.key === 'quran' || l.def.key === 'cevsen' ? l.done.toFixed(1).replace(/\.0$/, '') : l.done}<small> / {l.def.mode === 'daily' ? ownDays(c.progress, span.days) : l.target}</small></b>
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
                    <p className="mc-foot">{t('Зикирдин саны — бир күнгө.')}</p>
                </>
            ) : (
                <>
                    {c.note && <p className="mc-note">{c.note}</p>}
                    {canAct && <div className="mcd-acts">
                        <button type="button" className="btn btn-ghost" onClick={() => setEdit(true)}>{t('Максатты өзгөртүү')}</button>
                        {begun && !isSelf && !lvl && <button type="button" className="btn btn-ghost" onClick={() => setLvl(c.level)}>{t('Деңгээлди алмаштыруу')}</button>}
                    </div>}
                    {canAct && begun && isSelf && <p className="mc-foot">{t('Өз деңгээлиңизди админ алмаштырат.')}</p>}
                    {lvl && (
                        <div className="mcd-lv">
                            <div className="mcd-lv-pick" role="radiogroup" aria-label={t('Деңгээл')}>
                                {LEVELS.map(l => (
                                    <button key={l} type="button" role="radio" aria-checked={lvl === l} data-on={lvl === l || undefined} onClick={() => setLvl(l)}>
                                        <LevelMark level={l} size={12} />{LEVEL_NAME[l]()}{l === c.level && <small>{t('азыркы')}</small>}
                                    </button>
                                ))}
                            </div>
                            {lvl !== c.level && <p className="mc-foot">{t('Аткарганы сакталат. Өзгөртүлгөн максаттар {0} деңгээлинин сандарына кайтат.', LEVEL_NAME[lvl]())}</p>}
                            <div className="mcd-acts">
                                <button type="button" className="btn btn-primary" disabled={busy || lvl === c.level} onClick={() => changeLevel(lvl)}>{t('{0} деңгээлине өткөрүү', LEVEL_NAME[lvl]())}</button>
                                <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setLvl(null)}>{t('Жок')}</button>
                            </div>
                        </div>
                    )}
                </>
            )}
            {err && <p className="mc-foot" style={{ color: 'var(--danger)' }}>{err}</p>}
        </div>
    );
};

/* ── one line elsewhere (My Day, the calendar): the month and where I am ── */

/** "Rajab challenge · Gold · 34%" (or "choose your level"), a tap to the plans. */
export const ChallengeLink: React.FC<{ memberId: string; now?: Date; onOpen: () => void }> = ({ memberId, now: at, onOpen }) => {
    const today = useToday();
    const now = at ?? today;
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
    const ls = c ? linesOf(c, cur.span, cur.state === 'now' ? cur.day : 0) : [];
    const pct = overall(ls);
    const daily = ls.filter(l => l.def.mode === 'day' || l.def.mode === 'daily');
    const todayDone = daily.filter(l => l.today).length;
    return (
        <button type="button" className="mc-link" onClick={onOpen} data-level={c?.level}>
            {c ? <LevelMark level={c.level} size={10} /> : <i className="lvl-mark is-none" aria-hidden="true" style={{ width: 10, height: 10 }} />}
            <span className="min-w-0 flex-1">
                <b>{t('{0} чакырыгы', name)}</b>
                <small>{c
                    ? (cur.state === 'now' ? `${LEVEL_NAME[c.level]()} · ${t('{0}% аткарылды', pct)} · ${t('бүгүн {0} / {1}', todayDone, daily.length)}` : t('{0} · {1} күндөн кийин башталат', LEVEL_NAME[c.level](), cur.daysLeft))
                    : (cur.state === 'now' ? t('Деңгээлиңизди тандаңыз') : t('{0} күндөн кийин башталат · деңгээлиңизди тандаңыз', cur.daysLeft))}</small>
            </span>
            <span className="mc-link-go" aria-hidden="true">→</span>
        </button>
    );
};
