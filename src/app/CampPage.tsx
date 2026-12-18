// #/challenges/camp — the camp challenge: a few days together and a race in
// five kinds of worship. The board is one request, refreshed every two
// minutes while it is on screen (and at once after one's own entry); what the
// app counts by itself (Quran pages, Jawshan parts, salawat) arrives on its
// own. The top three stand on a podium; everyone sees the whole board.
import React, { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { BookOpen, Check, ChevronRight, Loader2, Minus, Plus, Radio, Shield, Sparkles, Undo2, X } from 'lucide-react';
import type { Theme } from '../theme';
import { AppFrame } from './AppFrame';
import { AppContext } from './context';
import { t } from '../i18n';
import { Sheet } from '../components/ui';
import { CountUp } from '../components/motion';
import { Corners, Medallion } from '../components/Ornament';
import { CAMP_EVENT, addEntry, decide, fetchBoard, fetchLog, fetchRequests, joinCamp, keptCamp, leaveCamp, loadCamp, removeFromCamp, updateCamp, type LogEntry, type MyStatus, type Request } from '../services/campService';
import { CAMP_KINDS, DEFAULT_POINTS, KIND_NAME, KIND_UNIT, kindLeaders, phaseOf, pointsOf, rank, type BoardRow, type Camp, type CampKind, type Points, type Ranked } from '../utils/camp';
import { go } from './route';
import { CampDays } from './CampCard';
import { campRange, campWhen } from './campWhen';

const REFRESH = 120_000;
const fmt = (n: number) => (Math.round(n * 10) / 10).toLocaleString();
const hm = (iso: string) => { const d = new Date(iso); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
/** "3 бет · 30 упай" — how much each kind is worth. */
const rule = (k: CampKind, p: Points) => { const [pts, per] = p[k]; return t('{0} упай / {1}', fmt(pts), KIND_UNIT[k](per)); };

/** Quick amounts for each kind, as people count them. */
const QUICK: Record<CampKind, number[]> = { quran: [1, 5, 10, 20], cevsen: [1, 5, 10, 20], book: [5, 10, 20, 50], salawat: [100, 150, 500, 1000], qada: [1, 5] };

export const CampPage: React.FC<{ theme: Theme; onToggleTheme: () => void }> = ({ theme, onToggleTheme }) => {
    const ctx = useContext(AppContext);
    const admin = ctx.signedIn && (ctx.role === 'admin' || ctx.role === 'admin2');
    const staff = admin || (ctx.signedIn && ctx.role === 'leader');
    const [kept, setKept] = useState(keptCamp);
    const [board, setBoard] = useState<BoardRow[] | null>(null);
    const [at, setAt] = useState<Date | null>(null);
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState('');
    const [adding, setAdding] = useState<{ userId: string; name: string; self: boolean } | null>(null);
    const [open, setOpen] = useState<string | null>(null);

    const camp = kept?.camp ?? null;
    const status: MyStatus = kept?.status ?? 'out';
    const uid = kept?.uid ?? null;
    const phase = camp ? phaseOf(camp) : null;

    const refresh = useCallback(async (fresh = false) => {
        try {
            const k = await loadCamp(fresh);
            setKept(k);
            if (k.camp && (k.status === 'in' || staff)) { setBoard(await fetchBoard(k.camp.id)); setAt(new Date()); }
        } catch { /* offline: the last board stays */ }
    }, [staff]);

    useEffect(() => {
        void refresh(true);
        const tick = () => { if (document.visibilityState === 'visible') void refresh(); };
        const id = window.setInterval(tick, REFRESH);
        const onCamp = () => setKept(keptCamp());
        document.addEventListener('visibilitychange', tick);
        window.addEventListener(CAMP_EVENT, onCamp);
        return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', tick); window.removeEventListener(CAMP_EVENT, onCamp); };
    }, [refresh]);

    const ranked = useMemo(() => (board && camp ? rank(board, camp.points) : []), [board, camp]);
    const me = ranked.find(r => r.userId === uid) ?? null;
    const leaders = useMemo(() => kindLeaders(board ?? []), [board]);

    const join = async () => {
        if (!camp) return;
        setBusy(true); setErr('');
        try {
            const name = ctx.member?.status === 'unlinked' ? ctx.member.name : ctx.member?.status === 'linked' ? ctx.member.link.name : '';
            await joinCamp(camp.id, name || t('Конок'));
            await refresh(true);
        } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
        setBusy(false);
    };

    const leave = async () => {
        if (!camp) return;
        setBusy(true); setErr('');
        try { await leaveCamp(camp.id); await refresh(true); } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
        setBusy(false);
    };

    const title = camp?.name ?? t('Мелдеш');
    return (
        <AppFrame page="challenges" title={title} kicker={t('Мелдеш')} theme={theme} onToggleTheme={onToggleTheme}>
            <div className="camp">
                {!camp ? (
                    <p className="camp-empty">{ctx.signedIn || ctx.member?.status ? t('Азырынча мелдеш жок.') : t('Мелдешти көрүү үчүн аккаунтуңуз менен кириңиз.')}</p>
                ) : (<>
                    <CampHead camp={camp} at={at} foot={status === 'in' ? <>
                        <span className="is-in"><Check className="w-3.5 h-3.5" />{phase === 'soon' ? t('Катталдыңыз') : t('Катышып жатасыз')}</span>
                        {phase === 'soon' && <button type="button" className="cmh-go" disabled={busy} onClick={leave}>{t('Катышпайм')}</button>}
                    </> : undefined} />

                    {/* Registering: one's own choice. A member is in at once, a guest
                        asks the admin; either may withdraw until it starts. */}
                    {status !== 'in' && (!staff || ctx.member?.status === 'linked' || ctx.member?.status === 'unlinked') && (
                        <section className="camp-join">
                            {!(ctx.signedIn || ctx.member?.status) ? (<>
                                <p>{t('Катышуу үчүн аккаунтуңуз менен кириңиз.')}</p>
                                <button type="button" className="btn btn-primary" onClick={() => go('#/overview')}>{t('Кирүү')}</button>
                            </>) : status === 'asked' ? (
                                <><p><Check className="w-4 h-4" /> {t('Сурамыңыз жөнөтүлдү. Админ уруксат бергенде, бул жерде пайда болосуз.')}</p>
                                <button type="button" className="camp-leave-btn" disabled={busy} onClick={leave}>{t('Сурамды кайтарып алуу')}</button></>
                            ) : status === 'no' ? (
                                <p>{t('Бул мелдешке катыша албайсыз. Суроо болсо, админге жазыңыз.')}</p>
                            ) : (<>
                                <p>{phase === 'over' ? t('Мелдеш бүттү.') : ctx.member?.status === 'linked' ? t('Катышсаңыз, бул жерден катталыңыз. Жамааттын мүчөсү катары дароо кошуласыз.') : t('Конок катары катышсаңыз, сурам жөнөтүңүз. Админ кабыл алат.')}</p>
                                {phase !== 'over' && <button type="button" className="btn btn-primary" disabled={busy} onClick={join}>
                                    {busy && <Loader2 className="w-4 h-4 animate-spin" />}{ctx.member?.status === 'linked' ? t('Катталуу') : t('Катышууга сурануу')}
                                </button>}
                            </>)}
                            {err && <p className="camp-err">{err}</p>}
                        </section>
                    )}

                    {board && phase === 'soon' && <Registered rows={ranked} me={uid}
                        onRemove={admin ? r => { if (window.confirm(t('{0} мелдештен чыгарылсынбы?', r.name))) void removeFromCamp(camp.id, r.userId).then(() => refresh(true)).catch(e => setErr(String(e))); } : undefined} />}

                    {board && phase !== 'soon' && (<>
                        <Podium top={ranked.slice(0, 3)} soon={false} />
                        {me && <MyCard me={me} total={ranked.length} first={ranked[0]?.score ?? 0} above={ranked.find(r => r.place === me.place - 1) ?? null} points={camp.points}
                            canAdd={phase === 'on'} onAdd={() => setAdding({ userId: me.userId, name: me.name, self: true })} />}
                        <Leaders leaders={leaders} />
                        {ranked.length > 0 && <Board rows={ranked} me={uid} points={camp.points} open={open} setOpen={setOpen}
                            canFix={staff} onFix={r => setAdding({ userId: r.userId, name: r.name, self: false })}
                            onRemove={admin ? r => { if (window.confirm(t('{0} мелдештен чыгарылсынбы?', r.name))) void removeFromCamp(camp.id, r.userId).then(() => refresh(true)).catch(e => setErr(String(e))); } : undefined} />}
                    </>)}

                    <Rules points={camp.points} />

                    {admin && <AdminTools camp={camp} onChanged={() => void refresh(true)} />}
                </>)}
            </div>
            {adding && camp && (
                <EntrySheet camp={camp} who={adding} onClose={() => setAdding(null)} onSaved={() => void refresh(true)} />
            )}
        </AppFrame>
    );
};

/* ── The head, as on the Challenges page: the days on a gold line, where
   the camp is now, and one's own place in it ── */
const CampHead: React.FC<{ camp: Camp; at: Date | null; foot?: React.ReactNode }> = ({ camp, at, foot }) => {
    const phase = phaseOf(camp);
    return (
        <header className="cmh is-page" data-phase={phase}>
            <span className="cmh-orn" aria-hidden="true"><Medallion size={300} className="spin-slow" /></span>
            <span className="eyebrow">{campRange(camp)}</span>
            <span className="cmh-when">{phase === 'on' && <Radio className="w-3.5 h-3.5" />}{campWhen(camp)}{phase === 'on' && at ? ` · ${t('жаңыланды {0}', hm(at.toISOString()))}` : ''}</span>
            <CampDays camp={camp} />
            {foot && <span className="cmh-foot">{foot}</span>}
        </header>
    );
};

/* ── Before the start: who has registered ── */
const Registered: React.FC<{ rows: Ranked[]; me: string | null; onRemove?: (r: Ranked) => void }> = ({ rows, me, onRemove }) => (
    <section className="camp-reg camp-sec">
        <h2 className="chg-h font-display">{t('Катталгандар')}<small className="tabular">{rows.length}</small></h2>
        {!rows.length ? <p className="camp-empty">{t('Азырынча эч ким катталган жок.')}</p> : (
            <ul>
                {[...rows].sort((a, b) => a.name.localeCompare(b.name)).map(r => (
                    <li key={r.userId} data-me={r.userId === me || undefined}>
                        <b>{r.name}</b><small>{r.guest ? t('конок') : r.house ?? ''}</small>
                        {onRemove && r.userId !== me && <button type="button" onClick={() => onRemove(r)} aria-label={t('Чыгаруу')}><X className="w-3.5 h-3.5" /></button>}
                    </li>
                ))}
            </ul>
        )}
        <p className="camp-reg-note">{t('Мелдеш башталганда, бул жерде алдыңкылар жана жалпы тизме болот.')}</p>
    </section>
);

/* ── The podium: the three first, the first raised in the middle ── */
const MEDAL = ['gold', 'silver', 'bronze'] as const;
const Podium: React.FC<{ top: Ranked[]; soon: boolean }> = ({ top, soon }) => {
    if (!top.length || top[0].score <= 0) return <p className="camp-empty">{soon ? t('Мелдеш башталганда, алдыңкылар ушул жерде болот.') : t('Азырынча эч ким упай ала элек. Биринчи болуңуз!')}</p>;
    // Second, first, third: the first in the middle.
    const order = [top[1], top[0], top[2]];
    return (
        <section className="camp-podium" aria-label={t('Алдыңкы үчөө')}>
            {order.map((r, i) => {
                const n = i === 1 ? 0 : i === 0 ? 1 : 2;
                if (!r) return <div key={n} className="cp-step is-empty" data-medal={MEDAL[n]} />;
                return (
                    <div key={r.userId} className="cp-step" data-medal={MEDAL[n]}>
                        {n === 0 && <span className="cp-rays" aria-hidden="true" />}
                        <div className="cp-seal">
                            {n === 0 && <span className="cp-orn" aria-hidden="true"><Medallion size={150} className="spin-slow" /></span>}
                            <span className="cp-ring"><b className="font-display">{['I', 'II', 'III'][n]}</b></span>
                        </div>
                        <b className="cp-name font-display">{r.name}</b>
                        <span className="cp-score font-display tabular"><CountUp value={r.score} decimals={0} /></span>
                        <small>{t('упай')}</small>
                        <div className="cp-plinth"><Corners inset={3} size={12} /></div>
                    </div>
                );
            })}
        </section>
    );
};

/* ── One's own standing: the place and the points as on the Challenges
   page, then what each kind has brought ── */
const MyCard: React.FC<{ me: Ranked; total: number; first: number; above: Ranked | null; points: Points; canAdd: boolean; onAdd: () => void }> = ({ me, total, first, above, points, canAdd, onAdd }) => (
    <section className="cmy">
        <h2 className="chg-h font-display">{t('Менин ордум')}</h2>
        <div className="chg">
            <div className="chg-cell">
                <span className="chg-name">{t('Орун')}</span>
                <span className="chg-fig font-display tabular">{me.place}<small>/{total}</small></span>
                <span className="chg-bar" aria-hidden="true"><i style={{ width: `${total > 1 ? ((total - me.place) / (total - 1)) * 100 : 100}%` }} /></span>
                <small className="chg-line">{me.score > 0 && me.place === 1 ? t('Сиз алдыда барасыз.') : above && me.score > 0 ? t('{0}-орунга {1} упай калды', above.place, fmt(Math.max(1, above.score - me.score))) : t('{0} адамдын ичинен', total)}</small>
            </div>
            <div className="chg-cell">
                <span className="chg-name">{t('Упай')}</span>
                <span className="chg-fig font-display tabular"><CountUp value={me.score} decimals={0} /></span>
                <span className="chg-bar" aria-hidden="true"><i style={{ width: `${first > 0 ? Math.min(1, me.score / first) * 100 : 0}%` }} /></span>
                <small className="chg-line">{me.place === 1 || first <= 0 ? t('{0} түр боюнча', CAMP_KINDS.length) : t('Биринчи орунда {0}', fmt(first))}</small>
            </div>
        </div>
        <ul className="cmy-kinds">
            {CAMP_KINDS.map(k => (
                <li key={k} data-none={!me.totals[k] || undefined}>
                    <span>{KIND_NAME[k]()}</span>
                    <b className="tabular">{KIND_UNIT[k](me.totals[k] ?? 0)}</b>
                    <small className="tabular">{fmt(pointsOf(k, me.totals[k] ?? 0, points))}</small>
                </li>
            ))}
        </ul>
        {canAdd && <button type="button" className="btn btn-primary w-full cm-add" onClick={onAdd}><Plus className="w-4 h-4" />{t('Аткарганымды кошуу')}</button>}
        <p className="cm-auto">{t('Колдонмодо окулган Куран беттери, Жевшен бөлүмдөрү жана салават санагычы өзү кошулат.')}</p>
    </section>
);

/* ── The best in each kind ── */
const Leaders: React.FC<{ leaders: ReturnType<typeof kindLeaders> }> = ({ leaders }) => {
    if (!Object.keys(leaders).length) return null;
    return (
        <section className="camp-sec" aria-label={t('Түрлөр боюнча алдыңкылар')}>
            <h2 className="chg-h font-display">{t('Түрлөр боюнча алдыңкылар')}</h2>
            <div className="chg cld">
                {CAMP_KINDS.map(k => {
                    const l = leaders[k];
                    return (
                        <div key={k} className="chg-cell" data-none={!l || undefined}>
                            <span className="chg-name">{KIND_NAME[k]()}</span>
                            <b className="cld-who font-display">{l?.name ?? '—'}</b>
                            <small className="chg-line tabular">{l ? KIND_UNIT[k](l.amount) : t('азырынча эч ким')}</small>
                        </div>
                    );
                })}
            </div>
        </section>
    );
};

/* ── The whole board ── */
const Board: React.FC<{ rows: Ranked[]; me: string | null; points: Points; open: string | null; setOpen: (id: string | null) => void; canFix: boolean; onFix: (r: Ranked) => void; onRemove?: (r: Ranked) => void }> = ({ rows, me, points, open, setOpen, canFix, onFix, onRemove }) => {
    const top = rows[0]?.score || 1;
    return (
        <section className="camp-board camp-sec">
            <h2 className="chg-h font-display">{t('Жалпы тизме')}<small className="tabular">{rows.length}</small></h2>
            <ol>
                {rows.map(r => {
                    const isOpen = open === r.userId;
                    return (
                        <li key={r.userId} data-me={r.userId === me || undefined} data-top={r.place <= 3 || undefined}>
                            <button type="button" className="cb-row" onClick={() => setOpen(isOpen ? null : r.userId)} aria-expanded={isOpen}>
                                <span className="cb-place font-display tabular">{r.place}</span>
                                <span className="cb-who">
                                    <b>{r.name}</b>
                                    <small>{r.guest ? t('конок') : r.house ?? ''}</small>
                                    <span className="chg-bar cb-line" aria-hidden="true"><i style={{ width: `${(r.score / top) * 100}%` }} /></span>
                                </span>
                                <span className="cb-score font-display tabular">{fmt(r.score)}</span>
                                <ChevronRight className="cb-chev w-4 h-4" />
                            </button>
                            {isOpen && (
                                <div className="cb-detail">
                                    <ul>
                                        {CAMP_KINDS.map(k => <li key={k}><i data-kind={k} /><span>{KIND_NAME[k]()}</span><b className="tabular">{KIND_UNIT[k](r.totals[k] ?? 0)}</b><small className="tabular">{fmt(pointsOf(k, r.totals[k] ?? 0, points))}</small></li>)}
                                    </ul>
                                    {canFix && <button type="button" className="cb-fix" onClick={() => onFix(r)}><Shield className="w-3.5 h-3.5" />{t('Оңдоо')}</button>}
                                    {onRemove && <button type="button" className="cb-fix is-out" onClick={() => onRemove(r)}><X className="w-3.5 h-3.5" />{t('Чыгаруу')}</button>}
                                </div>
                            )}
                        </li>
                    );
                })}
            </ol>
        </section>
    );
};

/* ── How points are counted ── */
const Rules: React.FC<{ points: Points }> = ({ points }) => (
    <section className="camp-rules camp-sec">
        <h2 className="chg-h font-display">{t('Упай кантип эсептелет')}</h2>
        <ul>
            {CAMP_KINDS.map(k => <li key={k}><span>{KIND_NAME[k]()}</span><b>{rule(k, points)}</b></li>)}
        </ul>
        <p>{t('Бир күндүк каза деп багымдаттан куптанга чейинки беш парз намаз эсептелет.')}</p>
        <p>{t('Китеп окууга Рисале-и Нур, Пырланта, Сийрат жана башка диний китептер кирет.')}</p>
    </section>
);

/* ── Adding what was read (or a correction, for the staff) ── */
const EntrySheet: React.FC<{ camp: Camp; who: { userId: string; name: string; self: boolean }; onClose: () => void; onSaved: () => void }> = ({ camp, who, onClose, onSaved }) => {
    const [kind, setKind] = useState<CampKind>('quran');
    const [n, setN] = useState(0);
    const [note, setNote] = useState('');
    const [saving, setSaving] = useState(false);
    const [err, setErr] = useState('');
    const [log, setLog] = useState<LogEntry[] | null>(null);
    const loadLog = useCallback(() => { fetchLog(camp.id, who.userId).then(setLog).catch(() => setLog([])); }, [camp.id, who.userId]);
    useEffect(() => { loadLog(); }, [loadLog]);

    const save = async (amount: number, k: CampKind = kind, why = note) => {
        if (!amount) return;
        setSaving(true); setErr('');
        try { await addEntry(camp.id, who.userId, k, amount, why); setN(0); setNote(''); loadLog(); onSaved(); }
        catch (e) { const m = e instanceof Error ? e.message : String(e); setErr(/not counting/i.test(m) ? t('Азыр эч нерсе эсептелбейт.') : /too much/i.test(m) ? t('Бир жолу ушунча көп кошууга болбойт.') : m); }
        setSaving(false);
    };
    const pts = pointsOf(kind, Math.abs(n), camp.points) * Math.sign(n);

    return (
        <Sheet title={who.self ? t('Аткарганымды кошуу') : t('{0} · оңдоо', who.name)} onClose={onClose} width="30rem">
            <div className="ce">
                <div className="ce-kinds" role="tablist">
                    {CAMP_KINDS.map(k => <button key={k} type="button" role="tab" aria-selected={kind === k} onClick={() => { setKind(k); setN(0); }}>{KIND_NAME[k]()}</button>)}
                </div>
                <div className="ce-amount">
                    <button type="button" onClick={() => setN(v => v - 1)} aria-label={t('Азайтуу')}><Minus className="w-4 h-4" /></button>
                    <input type="number" inputMode="numeric" value={n || ''} placeholder="0" onChange={e => setN(Math.trunc(Number(e.target.value) || 0))} aria-label={t('Саны')} />
                    <button type="button" onClick={() => setN(v => v + 1)} aria-label={t('Көбөйтүү')}><Plus className="w-4 h-4" /></button>
                </div>
                <p className="ce-unit">{KIND_UNIT[kind](n)} · <b>{fmt(pts)} {t('упай')}</b></p>
                <div className="ce-quick">
                    {QUICK[kind].map(q => <button key={q} type="button" onClick={() => setN(v => v + q)}>+{q}{kind === 'qada' && q === 5 ? ` · ${t('бир күн')}` : ''}</button>)}
                </div>
                {!who.self && <input className="ce-note" value={note} maxLength={200} onChange={e => setNote(e.target.value)} placeholder={t('Себеби (милдеттүү эмес)')} />}
                {kind === 'quran' && who.self && <p className="ce-hint"><BookOpen className="w-3.5 h-3.5" />{t('Кагаз Курандан окусаңыз, беттерин бул жерге жазыңыз. Колдонмодо окуганыңыз өзү кошулат.')}</p>}
                {err && <p className="camp-err">{err}</p>}
                <button type="button" className="btn btn-primary w-full" disabled={!n || saving} onClick={() => save(n)}>
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}{n < 0 ? t('Азайтуу') : t('Кошуу')}
                </button>

                <h3 className="eyebrow ce-log-h">{t('Акыркы жазуулар')}</h3>
                {log === null ? <p className="ce-muted">…</p> : !log.length ? <p className="ce-muted">{t('Азырынча жок.')}</p> : (
                    <ul className="ce-log">
                        {log.slice(0, 40).map(e => (
                            <li key={e.id} data-neg={e.amount < 0 || undefined}>
                                <span className="tabular">{hm(e.at)}</span>
                                <span>{KIND_NAME[e.kind]()} {e.amount > 0 ? '+' : ''}{e.amount}</span>
                                <small>{e.source === 'app' ? t('колдонмо') : e.source === 'staff' ? t('оңдоо') : t('өзү')}{e.note ? ` · ${e.note}` : ''}</small>
                                {e.amount > 0 && <button type="button" aria-label={t('Кайтаруу')} disabled={saving} onClick={() => save(-e.amount, e.kind, t('кайтарылды'))}><Undo2 className="w-3.5 h-3.5" /></button>}
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </Sheet>
    );
};

/* ── The admin: who may join, when it counts, how much things are worth ── */
const AdminTools: React.FC<{ camp: Camp; onChanged: () => void }> = ({ camp, onChanged }) => {
    const [reqs, setReqs] = useState<Request[]>([]);
    const [pts, setPts] = useState<Points>(camp.points);
    const [msg, setMsg] = useState('');
    const load = useCallback(() => { fetchRequests(camp.id).then(setReqs).catch(() => undefined); }, [camp.id]);
    useEffect(() => { load(); }, [load]);
    useEffect(() => { setPts(camp.points); }, [camp.points]);
    const act = async (f: () => Promise<unknown>, done: string) => { setMsg(''); try { await f(); setMsg(done); load(); onChanged(); } catch (e) { setMsg(e instanceof Error ? e.message : String(e)); } };
    const phase = phaseOf(camp);
    return (
        <section className="camp-admin">
            <h2 className="eyebrow"><Sparkles className="w-3.5 h-3.5" /> {t('Админ')}</h2>
            <div className="ca-block">
                <h3>{t('Катышууга сурангандар')} · {reqs.length}</h3>
                {!reqs.length ? <p className="ce-muted">{t('Азырынча эч ким сураган жок.')}</p> : (
                    <ul className="ca-reqs">
                        {reqs.map(r => (
                            <li key={r.userId}>
                                <span><b>{r.name}</b><small>{r.email}</small></span>
                                <button type="button" className="btn btn-primary" onClick={() => act(() => decide(camp.id, r.userId, 'in'), t('{0} кабыл алынды', r.name))}><Check className="w-4 h-4" />{t('Кабыл алуу')}</button>
                                <button type="button" className="btn btn-ghost" onClick={() => act(() => decide(camp.id, r.userId, 'no'), t('Баш тартылды'))}><X className="w-4 h-4" /></button>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
            <div className="ca-block">
                <h3>{t('Убакыт')}</h3>
                <div className="ca-row">
                    {phase === 'soon' && <button type="button" className="btn btn-ghost" onClick={() => act(() => updateCamp(camp.id, { starts_at: new Date().toISOString() }), t('Мелдеш башталды'))}>{t('Азыр баштоо')}</button>}
                    {phase === 'on' && <button type="button" className="btn btn-ghost" onClick={() => { if (window.confirm(t('Мелдешти бүтүрөсүзбү? Мындан ары эч нерсе эсептелбейт.'))) void act(() => updateCamp(camp.id, { closed_at: new Date().toISOString() }), t('Мелдеш бүттү')); }}>{t('Мелдешти бүтүрүү')}</button>}
                    {camp.closedAt && <button type="button" className="btn btn-ghost" onClick={() => act(() => updateCamp(camp.id, { closed_at: null }), t('Кайра ачылды'))}>{t('Кайра ачуу')}</button>}
                </div>
            </div>
            <div className="ca-block">
                <h3>{t('Упайлар')}</h3>
                <ul className="ca-points">
                    {CAMP_KINDS.map(k => (
                        <li key={k}>
                            <span>{KIND_NAME[k]()}</span>
                            <input type="number" min={0} step="any" value={pts[k][0]} onChange={e => setPts(p => ({ ...p, [k]: [Number(e.target.value) || 0, p[k][1]] }))} aria-label={t('{0}: упай', KIND_NAME[k]())} />
                            <small>{t('упай /')}</small>
                            <input type="number" min={1} value={pts[k][1]} onChange={e => setPts(p => ({ ...p, [k]: [p[k][0], Math.max(1, Number(e.target.value) || 1)] }))} aria-label={t('{0}: канчасына', KIND_NAME[k]())} />
                        </li>
                    ))}
                </ul>
                <div className="ca-row">
                    <button type="button" className="btn btn-primary" onClick={() => act(() => updateCamp(camp.id, { points: pts }), t('Упайлар сакталды'))}>{t('Сактоо')}</button>
                    <button type="button" className="btn btn-ghost" onClick={() => setPts(DEFAULT_POINTS)}>{t('Баштапкы')}</button>
                </div>
            </div>
            {msg && <p className="ca-msg">{msg}</p>}
        </section>
    );
};
