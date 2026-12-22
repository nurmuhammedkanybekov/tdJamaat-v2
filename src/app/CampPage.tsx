import { campName } from '../utils/personName';
import React, { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { BookOpen, Check, ChevronRight, Crown, Loader2, Minus, Plus, Radio, Shield, Sparkles, Star, TrendingUp, Undo2, Users, X } from 'lucide-react';
import type { Theme } from '../theme';
import { AppFrame } from './AppFrame';
import { AppContext } from './context';
import { t } from '../i18n';
import { Sheet } from '../components/ui';
import { Avatar } from '../components/Avatar';
import { SumTerm, Trajectory } from '../components/HouseParts';
import { ROMAN } from '../utils/roman';
import { CountUp } from '../components/motion';
import { Corners, Medallion } from '../components/Ornament';
import { CAMP_EVENT, addEntry, decide, fetchBoard, fetchDays, fetchLog, fetchRequests, joinCamp, keptCamp, leaveCamp, loadCamp, removeFromCamp, updateCamp, type DayRow, type LogEntry, type MyStatus, type Request } from '../services/campService';
import { CAMP_KINDS, DEFAULT_POINTS, KIND_NAME, KIND_UNIT, campTotals, dayOf, houseStandings, phaseOf, pointsOf, rank, type BoardRow, type Camp, type CampKind, type Points, type Ranked } from '../utils/camp';
import { go } from './route';
import { CampDays } from './CampCard';
import { campRange, campWhen, dm, hm as hhmm, toDate } from './campWhen';
import { useSelf } from './self';

const REFRESH = 120_000;
const MINE_KEY = 'tdjamaat-camp-mine';
const fmt = (n: number) => (Math.round(n * 10) / 10).toLocaleString();
const hm = (iso: string) => { const d = new Date(iso); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const rule = (k: CampKind, p: Points) => { const [pts, per] = p[k]; return t('{0} упай / {1}', fmt(pts), KIND_UNIT[k](per)); };

const QUICK: Record<CampKind, number[]> = { quran: [1, 5, 10, 20], quran_ru: [1, 5, 10, 20], cevsen: [1, 5, 10, 20], book: [5, 10, 20, 50], salawat: [100, 300, 500, 1000], qada: [1, 5] };

export const CampPage: React.FC<{ theme: Theme; onToggleTheme: () => void }> = ({ theme, onToggleTheme }) => {
    const ctx = useContext(AppContext);
    const admin = ctx.signedIn && (ctx.role === 'admin' || ctx.role === 'admin2');
    const staff = admin || (ctx.signedIn && ctx.role === 'leader');
    const [kept, setKept] = useState(keptCamp);
    const [board, setBoard] = useState<BoardRow[] | null>(null);
    const [days, setDays] = useState<DayRow[]>([]);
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
            if (k.camp && (k.status === 'in' || staff)) { setBoard(await fetchBoard(k.camp.id)); setDays(await fetchDays(k.camp.id)); }
        } catch {}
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
    const { self } = useSelf();
    const [mine, setMine] = useState<string | null>(() => { try { return localStorage.getItem(MINE_KEY); } catch { return null; } });
    const sayMine = (r: Ranked | null) => {
        const v = r && camp ? `${camp.id}|${r.userId}` : null;
        try { if (v) localStorage.setItem(MINE_KEY, v); else localStorage.removeItem(MINE_KEY); } catch {}
        setMine(v);
    };
    const own = ranked.find(r => r.userId === uid) ?? null;
    const standIn = !own && staff && camp ? ranked.find(r => (self?.memberId && r.memberId === self.memberId) || mine === `${camp.id}|${r.userId}`) ?? null : null;
    const me = own ?? standIn;

    const join = async () => {
        if (!camp) return;
        setBusy(true); setErr('');
        try {
            const name = ctx.member?.status === 'unlinked' ? ctx.member.name : ctx.member?.status === 'linked' ? ctx.member.link.name : '';
            await joinCamp(camp.id, name || '-');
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

    const title = camp ? campName(camp.name) : t('Мелдеш');
    return (
        <AppFrame page="challenges" title={title} kicker={t('Мелдеш')} theme={theme} onToggleTheme={onToggleTheme}>
            <div className="camp">
                {!camp ? (
                    <p className="camp-empty">{ctx.signedIn || ctx.member?.status ? t('Азырынча мелдеш жок.') : t('Мелдешти көрүү үчүн аккаунтуңуз менен кириңиз.')}</p>
                ) : (<>
                    <CampHead camp={camp} foot={status === 'in' && phase === 'soon' ? <>
                        <span className="is-in"><Check className="w-3.5 h-3.5" />{t('Катталдыңыз')}</span>
                        <button type="button" className="cmh-go" disabled={busy} onClick={leave}>{t('Катышпайм')}</button>
                    </> : undefined} />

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

                    {board && phase === 'soon' && <Registered rows={ranked} me={me?.userId ?? uid}
                        onRemove={admin ? r => { if (window.confirm(t('{0} мелдештен чыгарылсынбы?', r.name))) void removeFromCamp(camp.id, r.userId).then(() => refresh(true)).catch(e => setErr(String(e))); } : undefined} />}

                    {board && phase !== 'soon' && (<>
                        {phase === 'over' && <Summary camp={camp} rows={ranked} board={board} days={days} />}
                        <Podium top={ranked.slice(0, 3)} soon={false} />
                        {me && <MyCard me={me} total={ranked.length} first={ranked[0]?.score ?? 0} above={ranked.find(r => r.place === me.place - 1) ?? null} points={camp.points}
                            canAdd={phase === 'on' || (admin && phase === 'over')} onAdd={() => setAdding({ userId: me.userId, name: me.name, self: true })}
                            onNotMe={standIn ? () => sayMine(null) : undefined} />}
                        {!me && staff && ranked.length > 0 && <p className="cm-whoami">{t('Өзүңүз да катышсаңыз, тизмеден атыңызды ачып, «Бул менмин» дегенди басыңыз.')}</p>}
                        {ranked.length > 0 && <Board rows={ranked} me={me?.userId ?? uid} points={camp.points} open={open} setOpen={setOpen}
                            canFix={staff} onFix={r => setAdding({ userId: r.userId, name: r.name, self: false })}
                            onMine={staff && !own ? r => sayMine(r) : undefined}
                            onRemove={admin ? r => { if (window.confirm(t('{0} мелдештен чыгарылсынбы?', r.name))) void removeFromCamp(camp.id, r.userId).then(() => refresh(true)).catch(e => setErr(String(e))); } : undefined} />}
                        <Houses rows={ranked} points={camp.points} />
                        <Leaders rows={ranked} />
                        {phase === 'on' && <section className="camp-sec"><DayLine camp={camp} days={days} /></section>}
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

const CampHead: React.FC<{ camp: Camp; foot?: React.ReactNode }> = ({ camp, foot }) => {
    const phase = phaseOf(camp);
    return (
        <header className="cmh is-page" data-phase={phase}>
            <span className="cmh-orn" aria-hidden="true"><Medallion size={300} className="spin-slow" /></span>
            <span className="eyebrow">{campRange(camp)}</span>
            <span className="cmh-when">{phase === 'on' && <Radio className="w-3.5 h-3.5" />}{campWhen(camp)}</span>
            <CampDays camp={camp} />
            {foot && <span className="cmh-foot">{foot}</span>}
        </header>
    );
};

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

const MEDAL = ['gold', 'silver', 'bronze'] as const;
const Podium: React.FC<{ top: Ranked[]; soon: boolean }> = ({ top, soon }) => {
    if (!top.length || top[0].score <= 0) return <p className="camp-empty">{soon ? t('Мелдеш башталганда, алдыңкылар ушул жерде болот.') : t('Азырынча эч ким упай ала элек. Биринчи болуңуз!')}</p>;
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

const MyCard: React.FC<{ me: Ranked; total: number; first: number; above: Ranked | null; points: Points; canAdd: boolean; onAdd: () => void; onNotMe?: () => void }> = ({ me, total, first, above, points, canAdd, onAdd, onNotMe }) => (
    <section className="cmy">
        <h2 className="chg-h font-display">{t('Менин ордум')}{onNotMe && <button type="button" className="cm-notme" onClick={onNotMe}>{me.name} · {t('мен эмесмин')}</button>}</h2>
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
        <p className="cm-auto">{t('Колдонмодо окулган Куран беттери (арабча же котормосу), Жевшен бөлүмдөрү жана салават санагычы өзү кошулат.')}</p>
    </section>
);

const Leaders: React.FC<{ rows: Ranked[] }> = ({ rows }) => {
    const kinds = CAMP_KINDS.filter(k => rows.some(r => (r.totals[k] ?? 0) > 0));
    if (!kinds.length) return null;
    return (
        <section className="camp-sec" aria-label={t('Түрлөр боюнча алдыңкылар')}>
            <h2 className="chg-h font-display">{t('Түрлөр боюнча алдыңкылар')}</h2>
            <div className="chg cld cl-grid">
                {kinds.map(k => {
                    const two = rows.filter(r => (r.totals[k] ?? 0) > 0).sort((a, b) => (b.totals[k] ?? 0) - (a.totals[k] ?? 0)).slice(0, 2);
                    return (
                        <div key={k} className="chg-cell">
                            <span className="chg-name chp-name"><KindIc k={k} />{KIND_NAME[k]()}</span>
                            <b className="cld-who font-display">{two[0].name}</b>
                            <small className="chg-line tabular">{KIND_UNIT[k](two[0].totals[k] ?? 0)}</small>
                            {two[1] && <small className="cl-next tabular">{t('2-орун')}: {two[1].name} · {fmt(two[1].totals[k] ?? 0)}</small>}
                        </div>
                    );
                })}
            </div>
        </section>
    );
};

const KIND_CODE: Record<CampKind, () => string> = {
    quran: () => t('КУР'), quran_ru: () => t('КОТ'), cevsen: () => t('ЖЕВ'), book: () => t('КИТ'), salawat: () => t('САЛ'), qada: () => t('КАЗ')
};
const GLYPH: Record<CampKind, React.ReactNode> = {
    quran: <><path d="M3.5 8.5c3-1.2 5.8-1 8.5 1 2.7-2 5.5-2.2 8.5-1v9c-3-1.1-5.8-.9-8.5 1-2.7-1.9-5.5-2.1-8.5-1z" /><path d="M12 9.5v9" /><path d="M6 21l6-2.5 6 2.5" /><path d="M12 3.2l.7 1.5 1.6.2-1.2 1.1.3 1.6-1.4-.8-1.4.8.3-1.6-1.2-1.1 1.6-.2z" /></>,
    quran_ru: <><path d="M6 3.5h11.5a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H6a1.5 1.5 0 0 1-1.5-1.5v-14A1.5 1.5 0 0 1 6 3.5z" /><path d="M7.5 3.5v17" /><path d="M14.6 8.4a3.1 3.1 0 1 0 0 5.2 2.5 2.5 0 1 1 0-5.2z" /><path d="M16.4 10.2l.35.7.75.1-.55.5.15.75-.7-.35-.7.35.15-.75-.55-.5.75-.1z" /></>,
    cevsen: <><path d="M12 2.8l7.5 2.7v5.8c0 4.6-3.1 8.2-7.5 10.1-4.4-1.9-7.5-5.5-7.5-10.1V5.5z" /><path d="M12 7.6l1.2 1.6 2-.1-.1 2 1.6 1.2-1.6 1.2.1 2-2-.1L12 17l-1.2-1.6-2 .1.1-2-1.6-1.2 1.6-1.2-.1-2 2 .1z" /></>,
    book: <><path d="M3.5 20.5h17" /><path d="M5 20.5V6h3.5v14.5M8.5 20.5V8.5H12v12" /><path d="M13.6 8l3.4-.9 3.2 12.6-3.4.9z" /><path d="M5 9h3.5M8.5 11H12" /></>,
    salawat: <><path d="M12 13.5c-3 0-4.6-2.2-4.6-4.6 0-1.7 1-3.2 2.4-3.9.5 1.2 1.3 1.9 2.2 2.2.9-.3 1.7-1 2.2-2.2 1.4.7 2.4 2.2 2.4 3.9 0 2.4-1.6 4.6-4.6 4.6z" /><path d="M10.2 9.2c.6.7 1.1 1 1.8 1s1.2-.3 1.8-1" /><path d="M12 13.5v7.5" /><path d="M12 17.5c-1.6-1.6-3.6-1.8-5-1.2 1 1.6 3 2.2 5 1.2zM12 16c1.4-1.3 3.2-1.5 4.5-.9-.9 1.4-2.7 1.9-4.5.9z" /></>,
    qada: <><path d="M6.5 3.5h11v16h-11z" /><path d="M9.2 19.5v-6.2a2.8 2.8 0 0 1 5.6 0v6.2" /><path d="M12 6.5v1.6" /><path d="M6.5 21.5v-2M9 21.5v-2M11.5 21.5v-2M14 21.5v-2M17.5 21.5v-2" /></>
};
const Glyph: React.FC<{ k: CampKind; className?: string }> = ({ k, className }) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.35} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">{GLYPH[k]}</svg>
);
const KindIc: React.FC<{ k: CampKind }> = ({ k }) => <i className="chp-ic cl-ic" aria-hidden="true"><Glyph k={k} className="w-[1.05rem] h-[1.05rem]" /></i>;

const ONE_KHATM = 604;
const Summary: React.FC<{ camp: Camp; rows: Ranked[]; board: BoardRow[]; days: DayRow[] }> = ({ camp, rows, board, days }) => {
    const sum = campTotals(board);
    const pts = (k: CampKind) => pointsOf(k, sum[k] ?? 0, camp.points);
    const kinds = CAMP_KINDS.filter(k => (sum[k] ?? 0) > 0);
    const score = rows.reduce((n, r) => n + r.score, 0);
    const span = dayOf(camp, camp.lastDay).of;
    const pages = (sum.quran ?? 0) + (sum.quran_ru ?? 0);
    const best = Math.max(1, ...kinds.map(pts));
    return (
        <section className="house-hero cs-hero">
            <Corners inset={8} size={26} />
            <div className="relative grid grid-cols-[auto_1fr] items-end gap-x-5 gap-y-5">
                <div className="text-center">
                    <div className="font-display leading-[0.8] tabular house-hero-rank" style={{ color: 'var(--gold)' }}>{ROMAN[span - 1] ?? span}</div>
                    <div className="eyebrow mt-3">{t('күн')}</div>
                </div>
                <div className="min-w-0 pb-1">
                    <div className="eyebrow" style={{ color: 'var(--gold)' }}>{t('Жыйынтык')} · {campRange(camp)}</div>
                    <h2 className="font-display leading-[0.95] mt-2 house-hero-name truncate" style={{ color: 'var(--text-primary)' }}>{campName(camp.name)}</h2>
                    <div className="flex items-center gap-x-4 gap-y-1 mt-3 text-[0.85rem] flex-wrap" style={{ color: 'var(--text-muted)' }}>
                        <span className="inline-flex items-center gap-2"><span className="w-5 h-[2px]" style={{ backgroundColor: 'var(--gold)' }} />{t('{0} катышуучу', rows.length)}</span>
                        <span className="inline-flex items-center gap-1.5 italic" style={{ color: 'var(--success)' }}><Check className="w-3.5 h-3.5" />{t('мелдеш бүттү')}</span>
                    </div>
                </div>
                <div className="col-span-2 pb-1">
                    <div className="eyebrow">{t('Жалпы упай')}</div>
                    <CountUp value={Math.round(score)} decimals={0} className="font-display leading-none tabular gold-sheen house-hero-score" />
                </div>
            </div>
            <div className="cs-cols">
                {kinds.map(k => (
                    <span key={k} className="cs-col" title={KIND_NAME[k]()}>
                        <b className="font-display tabular">{fmt(sum[k] ?? 0)}</b>
                        <span className="cs-bar"><i style={{ height: `${Math.max(4, (pts(k) / best) * 100)}%` }} data-top={pts(k) === best || undefined} /></span>
                        <small>{KIND_CODE[k]()}</small>
                    </span>
                ))}
            </div>
            <div className="house-sum">
                {pages > 0 && <SumTerm value={pages >= ONE_KHATM ? fmt(Math.floor((pages / ONE_KHATM) * 10) / 10) : fmt(pages)} label={pages >= ONE_KHATM ? t('Куран хатм') : t('Куран бет')} />}
                {(sum.cevsen ?? 0) > 0 && <><span className="house-sum-op">·</span><SumTerm value={(sum.cevsen ?? 0) >= 100 ? fmt(Math.floor((sum.cevsen ?? 0) / 10) / 10) : fmt(sum.cevsen ?? 0)} label={(sum.cevsen ?? 0) >= 100 ? t('Жевшен хатм') : t('Жевшен бөлүм')} /></>}
                {(sum.qada ?? 0) > 0 && <><span className="house-sum-op">·</span><SumTerm value={fmt(sum.qada ?? 0)} label={t('каза намаз')} /></>}
            </div>
            <DayLine camp={camp} days={days} />
        </section>
    );
};

const DayLine: React.FC<{ camp: Camp; days: DayRow[] }> = ({ camp, days }) => {
    const per = new Map<string, number>();
    for (const d of days) per.set(d.day, (per.get(d.day) ?? 0) + Math.max(0, pointsOf(d.kind, d.amount, camp.points)));
    const list = [...per].filter(([d]) => d >= camp.firstDay && d <= camp.lastDay).sort(([a], [b]) => (a < b ? -1 : 1));
    if (list.length < 2) return null;
    const weeks = list.map(([d, n], i) => ({ weekIndex: i, weekNumber: toDate(d).getDate(), avg: Math.round(n), rank: null, submitted: true }));
    return <Trajectory weeks={weeks} current={weeks.length - 1} color="var(--gold)" label={t('Күндөр боюнча')} axis={t('Күн')} />;
};

const teamName = (h: { guests: boolean; name: string | null }) => (h.guests ? t('Коноктор') : h.name ?? '');

const Houses: React.FC<{ rows: Ranked[]; points: Points }> = ({ rows }) => {
    const list = houseStandings(rows).filter(h => h.score > 0);
    const houses = list;
    if (houses.length < 2) return null;
    const first = houses[0];
    const byAvg = [...houses].sort((a, b) => b.avg - a.avg)[0];
    const most = [...houses].sort((a, b) => b.people - a.people || b.score - a.score)[0];
    const gap = houses[0].score - houses[1].score;
    const top = first.score || 1;
    const of = (h: { guests: boolean; name: string | null }) => rows.filter(r => (h.guests ? r.guest || !r.house : !r.guest && r.house === h.name));
    return (
        <section className="camp-sec ch-houses" aria-label={t('Үйлөр')}>
            <h2 className="chg-h font-display">{t('Үйлөр')}</h2>
            <div className="chg cld ch-hi">
                <div className="chg-cell">
                    <span className="chg-name chp-name"><i className="chp-ic" aria-hidden="true"><Crown className="w-3.5 h-3.5" strokeWidth={1.5} /></i>{t('Алдыда')}</span>
                    <b className="cld-who font-display">{teamName(first)}</b>
                    <small className="chg-line tabular">{gap > 0 ? t('{0} упай алдыда', fmt(Math.round(gap))) : t('{0} упай', fmt(Math.round(first.score)))}</small>
                </div>
                <div className="chg-cell">
                    <span className="chg-name chp-name"><i className="chp-ic" aria-hidden="true"><TrendingUp className="w-3.5 h-3.5" strokeWidth={1.5} /></i>{t('Бир кишиге эң көп')}</span>
                    <b className="cld-who font-display">{teamName(byAvg)}</b>
                    <small className="chg-line tabular">{t('орточо {0} упай', fmt(Math.round(byAvg.avg)))}</small>
                </div>
                <div className="chg-cell">
                    <span className="chg-name chp-name"><i className="chp-ic" aria-hidden="true"><Users className="w-3.5 h-3.5" strokeWidth={1.5} /></i>{t('Эң көп катышкан')}</span>
                    <b className="cld-who font-display">{teamName(most)}</b>
                    <small className="chg-line tabular">{t('{0} киши', most.people)}</small>
                </div>
                <div className="chg-cell">
                    <span className="chg-name chp-name"><i className="chp-ic" aria-hidden="true"><Star className="w-3.5 h-3.5" strokeWidth={1.5} /></i>{t('Үйлөрдүн мыктысы')}</span>
                    <b className="cld-who font-display">{houses.map(h => h.best!).sort((a, b) => b.score - a.score)[0]?.name ?? '—'}</b>
                    <small className="chg-line tabular">{(() => { const b = houses.map(h => ({ h, r: h.best! })).sort((a, c) => c.r.score - a.r.score)[0]; return b ? t('{0} · {1} упай', teamName(b.h), fmt(Math.round(b.r.score))) : ''; })()}</small>
                </div>
            </div>
            <div className="chh-table" role="table" aria-label={t('Үйлөр')}>
                <div className="chh-head" role="row">
                    <span role="columnheader">#</span>
                    <span role="columnheader">{t('Үй')}</span>
                    <span role="columnheader" className="chh-num">{t('Киши')}</span>
                    <span role="columnheader" className="chh-num">{t('Орточо')}</span>
                    <span role="columnheader" className="chh-num">{t('Упай')}</span>
                </div>
                {list.map(h => (
                    <div key={h.key} role="row" className="chh-tr" data-first={h.place === 1 || undefined} data-guests={h.guests || undefined}>
                        <span role="cell" className="chh-place font-display" data-medal={h.place <= 3 ? MEDAL[h.place - 1] : undefined}>{h.place <= 3 ? ROMAN[h.place - 1] : h.place}</span>
                        <span role="cell" className="chh-who">
                            <b>{teamName(h)}{h.guests && <em className="chh-tag">{t('конок командасы')}</em>}</b>
                            <span className="chg-bar cb-line" aria-hidden="true"><i style={{ width: `${Math.min(1, h.score / top) * 100}%` }} /></span>
                            <small className="chh-names">{of(h).filter(r => r.score > 0).map(r => r.name).join(' · ')}</small>
                        </span>
                        <span role="cell" className="chh-num tabular">{h.people}</span>
                        <span role="cell" className="chh-num tabular">{fmt(Math.round(h.avg))}</span>
                        <span role="cell" className="chh-num chh-score font-display tabular">{fmt(Math.round(h.score))}</span>
                    </div>
                ))}
            </div>
        </section>
    );
};

const Board: React.FC<{ rows: Ranked[]; me: string | null; points: Points; open: string | null; setOpen: (id: string | null) => void; canFix: boolean; onFix: (r: Ranked) => void; onRemove?: (r: Ranked) => void; onMine?: (r: Ranked) => void }> = ({ rows, me, points, open, setOpen, canFix, onFix, onRemove, onMine }) => {
    const top = rows[0]?.score || 1;
    const [all, setAll] = useState(false);
    const shown = all || rows.length <= 12 ? rows : rows.filter((r, i) => i < 10 || r.userId === me);
    return (
        <section className="camp-board camp-sec">
            <h2 className="chg-h font-display">{t('Жалпы тизме')}<small className="tabular">{rows.length}</small></h2>
            <ol>
                {shown.map(r => {
                    const isOpen = open === r.userId;
                    return (
                        <li key={r.userId} data-me={r.userId === me || undefined} data-top={r.place <= 3 || undefined}>
                            <button type="button" className="cb-row" onClick={() => setOpen(isOpen ? null : r.userId)} aria-expanded={isOpen}>
                                <span className="cb-place font-display tabular" data-medal={r.score > 0 && r.place <= 3 ? MEDAL[r.place - 1] : undefined}>{r.score > 0 && r.place <= 3 ? ROMAN[r.place - 1] : r.place}</span>
                                <Avatar name={r.name} role="member" size="sm" />
                                <span className="cb-who">
                                    <b>{r.name}</b>
                                    <small>{r.guest ? t('конок') : r.house ?? ''}{(() => { const ks = CAMP_KINDS.filter(k => (r.totals[k] ?? 0) > 0); return ks.length ? <span className="cb-kinds" aria-hidden="true">{ks.map(k => <Glyph key={k} k={k} className="w-[.85rem] h-[.85rem]" />)}</span> : null; })()}</small>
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
                                    {onMine && r.userId !== me && <button type="button" className="cb-fix is-me" onClick={() => onMine(r)}><Check className="w-3.5 h-3.5" />{t('Бул менмин')}</button>}
                                    {canFix && <button type="button" className="cb-fix" onClick={() => onFix(r)}><Shield className="w-3.5 h-3.5" />{t('Оңдоо')}</button>}
                                    {onRemove && <button type="button" className="cb-fix is-out" onClick={() => onRemove(r)}><X className="w-3.5 h-3.5" />{t('Чыгаруу')}</button>}
                                </div>
                            )}
                        </li>
                    );
                })}
            </ol>
            {shown.length < rows.length && <button type="button" className="cb-all" onClick={() => setAll(true)}>{t('Бардыгын көрүү ({0})', rows.length)}<ChevronRight className="w-4 h-4" /></button>}
        </section>
    );
};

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

const EntrySheet: React.FC<{ camp: Camp; who: { userId: string; name: string; self: boolean }; onClose: () => void; onSaved: () => void }> = ({ camp, who, onClose, onSaved }) => {
    const [kind, setKind] = useState<CampKind>('quran');
    const [n, setN] = useState(0);
    const [note, setNote] = useState('');
    const [saving, setSaving] = useState(false);
    const [err, setErr] = useState('');
    const [log, setLog] = useState<LogEntry[] | null>(null);
    const [last, setLast] = useState<{ kind: CampKind; amount: number } | null>(null);
    const [twice, setTwice] = useState<{ amount: number; mins: number } | null>(null);
    const loadLog = useCallback(() => { fetchLog(camp.id, who.userId).then(setLog).catch(() => setLog([])); }, [camp.id, who.userId]);
    useEffect(() => { loadLog(); }, [loadLog]);
    useEffect(() => { if (!last) return; const id = window.setTimeout(() => setLast(null), 12000); return () => window.clearTimeout(id); }, [last]);

    const entries = useMemo(() => pairUndone(log ?? []), [log]);

    const save = async (amount: number, k: CampKind = kind, why = note, sure = false) => {
        if (!amount || saving) return;
        if (amount > 0 && !sure) {
            const same = entries.find(e => !e.undone && e.amount === amount && e.kind === k && Date.now() - new Date(e.at).getTime() < 20 * 60000);
            if (same) { setTwice({ amount, mins: Math.max(1, Math.round((Date.now() - new Date(same.at).getTime()) / 60000)) }); return; }
        }
        setSaving(true); setErr(''); setTwice(null);
        try {
            await addEntry(camp.id, who.userId, k, amount, why);
            setN(0); setNote('');
            setLast(amount > 0 ? { kind: k, amount } : null);
            loadLog(); onSaved();
        }
        catch (e) { const m = e instanceof Error ? e.message : String(e); setErr(/not counting/i.test(m) ? t('Азыр эч нерсе эсептелбейт.') : /too much/i.test(m) ? t('Бир жолу ушунча көп кошууга болбойт.') : /daily limit/i.test(m) ? t('Бир күнгө мындан көп кошууга болбойт. Ката болсо, админге жазыңыз.') : /fetch|network/i.test(m) ? t('Интернет жок. Кайра аракет кылыңыз.') : m); }
        setSaving(false);
    };
    const undo = (e: { kind: CampKind; amount: number }) => { setLast(null); void save(-e.amount, e.kind, t('кайтарылды'), true); };
    const pts = pointsOf(kind, Math.abs(n), camp.points) * Math.sign(n);

    return (
        <Sheet title={who.self ? t('Аткарганымды кошуу') : t('{0} · оңдоо', who.name)} onClose={onClose} width="30rem">
            <div className="ce">
                <div className="ce-kinds" role="tablist">
                    {CAMP_KINDS.filter(k => k !== 'quran_ru').map(k => <button key={k} type="button" role="tab" aria-selected={kind === k || (k === 'quran' && kind === 'quran_ru')} onClick={() => { setKind(k); setN(0); setTwice(null); }}>{KIND_NAME[k]()}</button>)}
                </div>
                {(kind === 'quran' || kind === 'quran_ru') && (
                    <div className="ce-lang" role="radiogroup" aria-label={t('Кайсы тилде окудуңуз?')}>
                        <span>{t('Кайсы тилде окудуңуз?')}</span>
                        <div>
                            {(['quran', 'quran_ru'] as const).map(k => (
                                <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => { setKind(k); setTwice(null); }}>
                                    {k === 'quran' ? t('Арабча') : t('Котормосу')}<small>{rule(k, camp.points)}</small>
                                </button>
                            ))}
                        </div>
                    </div>
                )}
                <div className="ce-amount">
                    <button type="button" onClick={() => setN(v => v - 1)} aria-label={t('Азайтуу')}><Minus className="w-4 h-4" /></button>
                    <input type="number" inputMode="numeric" value={n || ''} placeholder="0" onChange={e => { setN(Math.trunc(Number(e.target.value) || 0)); setTwice(null); }} aria-label={t('Саны')} />
                    <button type="button" onClick={() => setN(v => v + 1)} aria-label={t('Көбөйтүү')}><Plus className="w-4 h-4" /></button>
                </div>
                <p className="ce-unit">{KIND_UNIT[kind](n)} · <b>{fmt(pts)} {t('упай')}</b></p>
                <div className="ce-quick">
                    {QUICK[kind].map(q => <button key={q} type="button" onClick={() => { setN(v => v + q); setTwice(null); }}>+{q}{kind === 'qada' && q === 5 ? ` · ${t('бир күн')}` : ''}</button>)}
                </div>
                {!who.self && <input className="ce-note" value={note} maxLength={200} onChange={e => setNote(e.target.value)} placeholder={t('Себеби (милдеттүү эмес)')} />}
                {kind === 'quran' && who.self && <p className="ce-hint"><BookOpen className="w-3.5 h-3.5" />{t('Кагаз Курандан окусаңыз, беттерин бул жерге жазыңыз. Колдонмодо окуганыңыз өзү кошулат.')}</p>}
                {kind === 'quran_ru' && who.self && <p className="ce-hint"><BookOpen className="w-3.5 h-3.5" />{t('Китептен окусаңыз, беттерин бул жерге жазыңыз. Колдонмодо котормону гана ачып окуп, «Окудум» деп белгилесеңиз, өзү кошулат.')}</p>}
                {err && <p className="camp-err">{err}</p>}
                {twice ? (
                    <div className="ce-twice" role="alert">
                        <p>{t('Ушундай жазуу {0} мүнөт мурун кошулган. Дагы кошосузбу?', twice.mins)}</p>
                        <div>
                            <button type="button" className="btn btn-primary" disabled={saving} onClick={() => save(twice.amount, kind, note, true)}>{t('Ооба, кошуу')}</button>
                            <button type="button" className="btn btn-ghost" onClick={() => setTwice(null)}>{t('Жок')}</button>
                        </div>
                    </div>
                ) : (
                    <button type="button" className="btn btn-primary w-full" disabled={!n || saving} onClick={() => save(n)}>
                        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}{n < 0 ? t('Азайтуу') : t('Кошуу')}
                    </button>
                )}
                {last && (
                    <p className="ce-done" role="status">
                        <Check className="w-3.5 h-3.5" /><span>{t('{0} кошулду', `${KIND_NAME[last.kind]()} · ${KIND_UNIT[last.kind](last.amount)}`)}</span>
                        <button type="button" disabled={saving} onClick={() => undo(last)}><Undo2 className="w-3.5 h-3.5" />{t('Кайтарып алуу')}</button>
                    </p>
                )}

                <h3 className="eyebrow ce-log-h">{t('Акыркы жазуулар')}</h3>
                {log === null ? <p className="ce-muted">…</p> : !entries.length ? <p className="ce-muted">{t('Азырынча жок.')}</p> : (<>
                    <p className="ce-log-tip">{t('Жаңылыш кошулганды «Кайтарып алуу» менен алып салыңыз.')}</p>
                    <ul className="ce-log">
                        {entries.slice(0, 40).map(e => (
                            <li key={e.id} data-neg={e.amount < 0 || undefined} data-undone={e.undone || undefined}>
                                <span className="tabular">{hm(e.at)}</span>
                                <span>{KIND_NAME[e.kind]()} <b className="tabular">{e.amount > 0 ? '+' : ''}{e.amount}</b></span>
                                <small>{e.undone ? t('кайтарылды') : e.source === 'app' ? t('колдонмо') : e.source === 'staff' ? t('оңдоо') : t('өзү')}{e.note && !e.undone && e.note !== t('кайтарылды') ? ` · ${e.note}` : ''}</small>
                                {e.amount > 0 && !e.undone
                                    ? <button type="button" className="ce-undo" disabled={saving} onClick={() => undo(e)}>{t('Кайтарып алуу')}</button>
                                    : <i aria-hidden="true" />}
                            </li>
                        ))}
                    </ul>
                </>)}
            </div>
        </Sheet>
    );
};

const pairUndone = (log: LogEntry[]): Array<LogEntry & { undone: boolean }> => {
    const oldest = [...log].reverse();
    const undone = new Set<number>(), hidden = new Set<number>();
    oldest.forEach((neg, i) => {
        if (neg.amount >= 0) return;
        for (let j = i - 1; j >= 0; j--) {
            const pos = oldest[j];
            if (pos.kind === neg.kind && pos.amount === -neg.amount && !undone.has(pos.id)) { undone.add(pos.id); hidden.add(neg.id); return; }
        }
    });
    return log.filter(e => !hidden.has(e.id)).map(e => ({ ...e, undone: undone.has(e.id) }));
};

const local = (iso: string | null) => { if (!iso) return ''; const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${hhmm(d)}`; };

const AdminTools: React.FC<{ camp: Camp; onChanged: () => void }> = ({ camp, onChanged }) => {
    const [reqs, setReqs] = useState<Request[]>([]);
    const [pts, setPts] = useState<Points>(camp.points);
    const [msg, setMsg] = useState('');
    const [deciding, setDeciding] = useState<string | null>(null);
    const [working, setWorking] = useState(false);
    const load = useCallback(() => { fetchRequests(camp.id).then(setReqs).catch(() => undefined); }, [camp.id]);
    useEffect(() => {
        load();
        const tick = () => { if (document.visibilityState === 'visible') load(); };
        const id = window.setInterval(tick, 45000);
        document.addEventListener('visibilitychange', tick);
        return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', tick); };
    }, [load]);
    useEffect(() => { setPts(camp.points); }, [camp.points]);
    const act = async (f: () => Promise<unknown>, done: string) => {
        if (working) return;
        setMsg(''); setWorking(true);
        try { await f(); setMsg(done); load(); onChanged(); } catch (e) { setMsg(e instanceof Error ? e.message : String(e)); }
        setWorking(false);
    };
    const decideOne = async (r: Request, to: 'in' | 'no') => {
        if (deciding) return;
        setDeciding(r.userId); setMsg('');
        setReqs(list => list.filter(x => x.userId !== r.userId));
        try { await decide(camp.id, r.userId, to); setMsg(to === 'in' ? t('{0} кабыл алынды', r.name) : t('Баш тартылды')); onChanged(); }
        catch (e) { setReqs(list => [r, ...list]); setMsg(e instanceof Error ? e.message : String(e)); }
        setDeciding(null); load();
    };
    const phase = phaseOf(camp);
    const [endAt, setEndAt] = useState(() => local(camp.closedAt));
    useEffect(() => { setEndAt(local(camp.closedAt)); }, [camp.closedAt]);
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
                                <button type="button" className="btn btn-primary" disabled={!!deciding} onClick={() => decideOne(r, 'in')}>{deciding === r.userId ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}{t('Кабыл алуу')}</button>
                                <button type="button" className="btn btn-ghost" disabled={!!deciding} onClick={() => decideOne(r, 'no')} aria-label={t('Баш тартуу')}><X className="w-4 h-4" /></button>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
            <div className="ca-block">
                <h3>{t('Убакыт')}</h3>
                {phase !== 'over' && (
                    <div className="ca-end">
                        <label>
                            <span>{t('Бүтүү убактысы')}</span>
                            <input type="datetime-local" value={endAt} onChange={e => setEndAt(e.target.value)} />
                        </label>
                        <div className="ca-row">
                            <button type="button" className="btn btn-primary" disabled={!endAt} onClick={() => act(() => updateCamp(camp.id, { closed_at: new Date(endAt).toISOString() }), t('Бүтүү убактысы сакталды'))}>{t('Сактоо')}</button>
                            {camp.closedAt && <button type="button" className="btn btn-ghost" onClick={() => { setEndAt(''); void act(() => updateCamp(camp.id, { closed_at: null }), t('Бүтүү убактысы алынды')); }}>{t('Алып салуу')}</button>}
                        </div>
                        <p className="ce-muted">{camp.closedAt ? t('{0} саат {1} өзү бүтөт.', dm(new Date(camp.closedAt)), hhmm(new Date(camp.closedAt))) : t('Убакыт коюлбаса, {0} аягында бүтөт.', dm(toDate(camp.lastDay)))}</p>
                    </div>
                )}
                <div className="ca-row">
                    {phase === 'soon' && <button type="button" className="btn btn-ghost" onClick={() => act(() => updateCamp(camp.id, { starts_at: new Date().toISOString() }), t('Мелдеш башталды'))}>{t('Азыр баштоо')}</button>}
                    {phase === 'on' && <button type="button" className="btn btn-ghost" onClick={() => { if (window.confirm(t('Мелдешти бүтүрөсүзбү? Мындан ары эч нерсе эсептелбейт.'))) void act(() => updateCamp(camp.id, { closed_at: new Date().toISOString() }), t('Мелдеш бүттү')); }}>{t('Азыр бүтүрүү')}</button>}
                    {camp.closedAt && phase === 'over' && <button type="button" className="btn btn-ghost" onClick={() => act(() => updateCamp(camp.id, { closed_at: null }), t('Кайра ачылды'))}>{t('Кайра ачуу')}</button>}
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
