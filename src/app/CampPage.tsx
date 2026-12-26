import { errDetail, errText } from '../utils/errText';
import { campName } from '../utils/personName';
import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Check, ChevronDown, ChevronLeft, ChevronRight, Crown, History, Loader2, Minus, Pencil, Plus, RotateCcw, Shield, Sparkles, Star, TrendingUp, Undo2, Users, X } from 'lucide-react';
import type { Theme } from '../theme';
import { AppFrame } from './AppFrame';
import { AppContext } from './context';
import { figure, t } from '../i18n';
import { Sheet } from '../components/ui';
import { Avatar } from '../components/Avatar';
import { SumTerm, Trajectory } from '../components/HouseParts';
import { ROMAN } from '../utils/roman';
import { CountUp } from '../components/motion';
import { Corners, Medallion } from '../components/Ornament';
import { CAMP_EVENT, addEntry, decide, editEntry, fetchBoard, peekCamp, fetchDays, fetchLog, fetchRequests, joinCamp, keptCamp, leaveCamp, loadCamp, removeFromCamp, updateCamp, loadOneCamp, waitingCamp, type DayRow, type MyStatus, type Request } from '../services/campService';
import { ASK_FROM, buildHistory, byDay, type HistoryEntry, type LogEntry } from '../utils/campLog';
import { CAMP_KINDS, DEFAULT_POINTS, KIND_NAME, KIND_SHORT, KIND_UNIT, campTotals, dayOf, endsAt, houseStandings, phaseOf, pointsOf, rank, type BoardRow, type Camp, type CampKind, type Points, type Ranked } from '../utils/camp';
import { go } from './route';
import { CampClock, CampDays } from './CampCard';
import { campRange, dm, hm as hhmm, resultSeen, sawResult, toDate } from './campWhen';
import { createPortal } from 'react-dom';
import { useBackCloses } from '../hooks/useBackCloses';
import { useModal } from '../hooks/useModal';
import { useSelf } from './self';

const REFRESH = 300_000, LAST_DAY_REFRESH = 60_000, BACK_GAP = 60_000;
const MINE_KEY = 'tdjamaat-camp-mine';
const fmt = (n: number) => figure(Math.round(n * 10) / 10);
const hm = (iso: string) => { const d = new Date(iso); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const rule = (k: CampKind, p: Points) => { const [pts, per] = p[k]; return t('{0} упай / {1}', fmt(pts), KIND_UNIT[k](per)); };

const dayOfIso = (iso: string) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

const campError = (e: unknown): string => {
    const m = errText(e), d = errDetail(e);
    if (/not counting/i.test(m)) return t('Мелдеш азыр жүрүп жаткан жок, жазуу кошууга болбойт.');
    if (/not in this camp/i.test(m)) return t('Сиз бул мелдешке катталган эмессиз.');
    if (/not yours/i.test(m)) return t('Бул адамдын эсебин оңдоого укугуңуз жок.');
    if (/out of range|amount_check/i.test(m)) return t('Сан өтө чоң. Аны бөлүп, бир нече жолу кошуңуз.');
    if (/too much/i.test(m)) return /^\d+$/.test(d) ? t('Бир жолу эң көбү {0} кошсо болот. Калганын экинчи жолу кошуңуз.', fmt(Number(d))) : t('Сан өтө чоң. Аны бөлүп, бир нече жолу кошуңуз.');
    if (/daily limit/i.test(m)) { const [had, cap] = d.split('/').map(Number); return had >= 0 && cap > 0 ? t('Бүгүн буга чейин {0} кошулган. Бир күндө эң көбү {1}. Көбүрөөк болсо, админге жазыңыз.', fmt(had), fmt(cap)) : t('Бүгүнкү чекке жеттиңиз. Санды азайтып көрүңүз же админге жазыңыз.'); }
    if (/fetch|network|load failed/i.test(m)) return t('Интернет жок. Жазууңуз кошулган жок, бир аздан кийин кайра басыңыз.');
    return t('Жазуу кошулган жок. Дагы бир жолу басып көрүңүз, болбосо админге жазыңыз.');
};

const FAIR: Record<CampKind, () => [string, string]> = {
    quran: () => [t('Бет башынан аягына чейин окулганда эсептелет.'), t('Фатиханы же кыска сүрөлөрдү кайра-кайра окуп, бет катары кошууга болбойт. Бул башка катышуучуларга адилетсиздик болот.')],
    quran_ru: () => [t('Котормонун ар бир бети толук окулганда эсептелет.'), t('Жөн гана көз жүгүртүп чыккан беттерди кошпоңуз. Шашпай, түшүнүп окулган бир нече бет алда канча баалуу.')],
    cevsen: () => [t('Жевшен биринчи бөлүмдөн жүзүнчүгө чейин толук окулат.'), t('Даниэль байке айткандай, жүз бөлүмдү толук бүтүрмөйүнчө, окулган бөлүмдөрдү кайталап кошууга болбойт. Бүтүргөндөн кийин кайра башынан баштасаңыз болот.')],
    book: () => [t('Барактаганыңыз эмес, окуганыңыз эсептелет.'), t('Ушул күндөрү чындап окуган беттериңизди гана жазыңыз. Мурда окуган китептериңизди кошпоңуз.')],
    salawat: () => [t('Ар бир салават толук айтылганда эсептелет.'), t('Болжоп же тегеректеп жазбаңыз. Канча айтсаңыз, ошончо кошуңуз.')],
    qada: () => [t('Окулган каза намаздар гана эсептелет.'), t('Эми окуйм деген намазыңызды эмес, окуп бүткөнүңүздү жазыңыз.')]
};

const QUICK: Record<CampKind, number[]> = { quran: [1, 5, 10, 20], quran_ru: [1, 5, 10, 20], cevsen: [1, 5, 10, 20], book: [5, 10, 20, 50], salawat: [100, 300, 500, 1000], qada: [1, 5] };

export const CampPage: React.FC<{ campId?: string | null; add?: boolean; theme: Theme; onToggleTheme: () => void }> = ({ campId = null, add = false, theme, onToggleTheme }) => {
    const ctx = useContext(AppContext);
    const admin = ctx.signedIn && (ctx.role === 'admin' || ctx.role === 'admin2');
    const staff = admin || (ctx.signedIn && ctx.role === 'leader');
    const [kept, setKept] = useState(() => { const k = keptCamp(); return !campId || k?.camp?.id === campId ? k : null; });
    const [board, setBoard] = useState<BoardRow[] | null>(null);
    const [days, setDays] = useState<DayRow[]>([]);
    const [boardAt, setBoardAt] = useState(0);
    const [loaded, setLoaded] = useState(false);
    const [ceremony, setCeremony] = useState(false);
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState('');
    const [adding, setAdding] = useState<{ userId: string; name: string; self: boolean; history?: boolean } | null>(null);
    const [open, setOpen] = useState<string | null>(null);

    const camp = kept?.camp ?? null;
    const status: MyStatus = kept?.status ?? 'out';
    const uid = kept?.uid ?? null;
    const phase = camp ? phaseOf(camp) : null;

    const lastDay = phase === 'on' && camp?.lastDay === dayOfIso(new Date().toISOString());

    const refresh = useCallback(async (fresh = false) => {
        try {
            const k = campId ? await loadOneCamp(campId) : await loadCamp(fresh);
            setLoaded(true);
            if (!k) return;
            setKept(k);
            if (k.camp && (k.status === 'in' || staff)) { const asked = Date.now(); setBoard(await fetchBoard(k.camp.id)); setBoardAt(asked); setDays(await fetchDays(k.camp.id)); }
        } catch { setLoaded(true); }
    }, [staff, campId]);

    // While the page is open: one small question about the camp, one about the board, and the days only when the board moved.
    const seen = useRef({ kept, phase, board: '' });
    useEffect(() => { seen.current = { kept, phase, board: board ? JSON.stringify(board) : '' }; }, [kept, phase, board]);
    const overRef = useRef(phase === 'over');
    useEffect(() => { overRef.current = phase === 'over'; }, [phase]);
    const renew = useCallback(async () => {
        const was = seen.current;
        if (!was.kept?.camp || was.kept.status !== 'in' || !was.board) return refresh(true);
        try {
            const k = await peekCamp(was.kept);
            setKept(k);
            const asked = Date.now(), next = await fetchBoard(k.camp!.id);
            setBoardAt(asked);
            if (JSON.stringify(next) === was.board) return;
            setBoard(next);
            setDays(await fetchDays(k.camp!.id));
        } catch {}
    }, [refresh]);

    useEffect(() => {
        void refresh(true);
        let last = Date.now();
        const look = () => { last = Date.now(); void renew(); };
        const tick = () => { if (document.visibilityState === 'visible' && !overRef.current) look(); };
        const back = () => { if (document.visibilityState === 'visible' && Date.now() - last > (overRef.current ? 30 * BACK_GAP : BACK_GAP)) look(); };
        const id = window.setInterval(tick, lastDay ? LAST_DAY_REFRESH : REFRESH);
        const onCamp = () => { if (!campId) setKept(keptCamp()); };
        document.addEventListener('visibilitychange', back);
        window.addEventListener(CAMP_EVENT, onCamp);
        return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', back); window.removeEventListener(CAMP_EVENT, onCamp); };
    }, [refresh, renew, campId, lastDay]);

    const [, turn] = useState(0);
    const endAt = camp ? endsAt(camp).getTime() : 0;
    useEffect(() => {
        const left = endAt - Date.now();
        if (left <= 0 || left > 2 ** 31 - 1) return;
        const id = window.setTimeout(() => { turn(n => n + 1); void refresh(true); }, left + 300);
        return () => window.clearTimeout(id);
    }, [endAt, refresh]);

    const ranked = useMemo(() => (board && camp ? rank(board, camp.points) : []), [board, camp]);
    const sheetWas = useRef(false);
    useEffect(() => { if (adding) sheetWas.current = true; }, [adding]);
    const winners = ranked.filter(r => r.score > 0).slice(0, 3);
    const celebrate = phase === 'over' && winners.length > 0;
    useEffect(() => {
        if (!celebrate || !camp || adding || boardAt < endAt || resultSeen(camp)) return;
        const id = window.setTimeout(() => setCeremony(true), sheetWas.current ? 450 : 60);
        return () => window.clearTimeout(id);
    }, [celebrate, camp, adding, boardAt, endAt]);
    const waitForShow = celebrate && !!camp && !resultSeen(camp);
    const endCeremony = useCallback(() => { if (camp) sawResult(camp); setCeremony(false); }, [camp]);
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

    const meId = me?.userId, meName = me?.name;
    useEffect(() => {
        if (!add || !meId || phase !== 'on') return;
        window.history.replaceState(window.history.state, '', '#/challenges/camp');
        setAdding({ userId: meId, name: meName ?? '', self: true });
    }, [add, meId, meName, phase]);

    const join = async () => {
        if (!camp) return;
        setBusy(true); setErr('');
        try {
            const name = ctx.member?.status === 'unlinked' ? ctx.member.name : ctx.member?.status === 'linked' ? ctx.member.link.name : '';
            await joinCamp(camp.id, name || '-');
            await refresh(true);
        } catch (e) { setErr(campError(e)); }
        setBusy(false);
    };

    const leave = async () => {
        if (!camp) return;
        setBusy(true); setErr('');
        try { await leaveCamp(camp.id); await refresh(true); } catch (e) { setErr(campError(e)); }
        setBusy(false);
    };

    const title = camp ? campName(camp.name) : t('Мелдеш');
    return (
        <AppFrame page="challenges" title={title} kicker={t('Мелдеш')} back="#/challenges" theme={theme} onToggleTheme={onToggleTheme}>
            <div className="camp">
                {!camp && !loaded ? <p className="camp-empty">…</p> : !camp ? (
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
                                <p>{phase === 'over' ? t('Мелдеш бүттү.') : ctx.member?.status === 'linked' ? t('Катышуу үчүн ушул жерден катталыңыз. Жамааттын мүчөсү болгондуктан, дароо кошуласыз.') : t('Конок катары катышуу үчүн сурам жөнөтүңүз. Аны админ кабыл алат.')}</p>
                                {phase !== 'over' && <button type="button" className="btn btn-primary" disabled={busy} onClick={join}>
                                    {busy && <Loader2 className="w-4 h-4 animate-spin" />}{ctx.member?.status === 'linked' ? t('Катталуу') : t('Катышууга сурануу')}
                                </button>}
                            </>)}
                            {err && <p className="camp-err">{err}</p>}
                        </section>
                    )}

                    {board && phase === 'soon' && <Registered rows={ranked} me={me?.userId ?? uid}
                        onRemove={admin ? r => { if (window.confirm(t('{0} мелдештен чыгарылсынбы?', r.name))) void removeFromCamp(camp.id, r.userId).then(() => refresh(true)).catch(e => setErr(campError(e))); } : undefined} />}

                    {waitForShow && <p className="camp-empty" aria-hidden="true">…</p>}
                    {board && phase !== 'soon' && !waitForShow && (<>
                        <Podium top={ranked.slice(0, 3)} soon={false} final={phase === 'over'} points={camp.points} onReplay={celebrate ? () => setCeremony(true) : undefined} />
                        {phase === 'over' && <Summary camp={camp} rows={ranked} board={board} days={days} />}
                        {me && <MyCard me={me} total={ranked.length} first={ranked[0]?.score ?? 0} above={ranked.find(r => r.place === me.place - 1) ?? null} points={camp.points}
                            canAdd={phase === 'on' || (admin && phase === 'over')} over={phase === 'over'} onAdd={() => setAdding({ userId: me.userId, name: me.name, self: true })} onHistory={() => setAdding({ userId: me.userId, name: me.name, self: true, history: true })}
                            onNotMe={standIn ? () => sayMine(null) : undefined} />}
                        {!me && staff && ranked.length > 0 && <p className="cm-whoami">{t('Өзүңүз да катышсаңыз, тизмеден атыңызды ачып, «Бул менмин» дегенди басыңыз.')}</p>}
                        {ranked.length > 0 && <Board rows={ranked} me={me?.userId ?? uid} points={camp.points} open={open} setOpen={setOpen}
                            canFix={admin || (staff && phase === 'on')} onFix={r => setAdding({ userId: r.userId, name: r.name, self: false })}
                            onMine={staff && !own ? r => sayMine(r) : undefined}
                            onRemove={admin ? r => { if (window.confirm(t('{0} мелдештен чыгарылсынбы?', r.name))) void removeFromCamp(camp.id, r.userId).then(() => refresh(true)).catch(e => setErr(campError(e))); } : undefined} />}
                        <Houses rows={ranked} points={camp.points} />
                        <Leaders rows={ranked} />
                        {phase === 'on' && <section className="camp-sec"><DayLine camp={camp} days={days} /></section>}
                    </>)}

                    <Rules points={camp.points} />

                    {admin && <AdminTools camp={camp} onChanged={() => void refresh(true)} />}
                </>)}
            </div>
            {ceremony && !adding && camp && celebrate && <Ceremony camp={camp} top={winners} me={me} total={ranked.length} onDone={endCeremony} />}
            {adding && camp && (
                <EntrySheet camp={camp} who={adding} canEdit={admin || phase === 'on'} onClose={() => setAdding(null)} onSaved={() => void refresh(true)} />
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
            <CampClock camp={camp} />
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
const Laurel: React.FC<{ className?: string }> = ({ className }) => (
    <svg viewBox="0 0 60 120" className={className} fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" aria-hidden="true">
        <path d="M52 114C22 104 8 78 12 40 13 28 17 17 24 8" />
        {[[38, 106, -28], [26, 95, -8], [17, 81, 10], [12, 65, 24], [11, 48, 36], [14, 31, 48], [20, 16, 62]].map(([x, y, a], i) => (
            <g key={i} transform={`translate(${x} ${y}) rotate(${a})`}>
                <path d="M0 0c-9-1-14-6-15-13 8 0 14 5 15 13z" fill="currentColor" fillOpacity=".16" />
                <path d="M0 0c1-8 6-13 13-15 1 8-4 14-13 15z" fill="currentColor" fillOpacity=".16" />
            </g>
        ))}
    </svg>
);

const Podium: React.FC<{ top: Ranked[]; soon: boolean; final?: boolean; points?: Points; onReplay?: () => void; bare?: boolean }> = ({ top, soon, final, points, onReplay, bare }) => {
    if (!top.length || top[0].score <= 0) return <p className="camp-empty">{final ? t('Бул мелдеште упай жазылган жок.') : soon ? t('Мелдеш башталганда, алдыңкылар ушул жерде болот.') : t('Азырынча эч ким упай ала элек. Биринчи болуңуз!')}</p>;
    const three = top.filter(r => r.score > 0);
    const order = [three[1], three[0], three[2]];
    const madeOf = (r: Ranked) => (points ? CAMP_KINDS.filter(k => (r.totals[k] ?? 0) > 0).sort((a, b) => pointsOf(b, r.totals[b] ?? 0, points) - pointsOf(a, r.totals[a] ?? 0, points)).slice(0, 3) : []);
    const steps = (
        <section className="camp-podium" data-final={final || undefined} aria-label={t('Алдыңкы үчөө')}>
            {order.map((r, i) => {
                const n = i === 1 ? 0 : i === 0 ? 1 : 2;
                if (!r) return <div key={n} className="cp-step is-empty" data-medal={MEDAL[n]} />;
                const made = final ? madeOf(r) : [];
                return (
                    <div key={r.userId} className="cp-step" data-medal={MEDAL[n]}>
                        {n === 0 && <span className="cp-rays" aria-hidden="true" />}
                        <div className="cp-seal">
                            {n === 0 && !final && <span className="cp-orn" aria-hidden="true"><Medallion size={150} className="spin-slow" /></span>}
                            {n === 0 && final && <><Crown className="cp-crown" strokeWidth={1.2} aria-hidden="true" /><Laurel className="cp-laurel" /><Laurel className="cp-laurel is-r" /></>}
                            <span className="cp-ring"><b className="font-display">{ROMAN[r.place - 1] ?? r.place}</b></span>
                        </div>
                        <b className="cp-name font-display">{r.name}</b>
                        {final && <span className="cp-house">{r.guest ? t('конок') : r.house ?? ''}</span>}
                        <span className="cp-score font-display tabular">{bare ? fmt(r.score) : <CountUp value={r.score} decimals={0} group />}</span>
                        <small>{t('упай')}</small>
                        <div className="cp-plinth"><Corners inset={3} size={12} />{made.length > 0 && <dl className="cp-made">{made.map(k => <div key={k}><dt>{KIND_SHORT[k]()}</dt><dd className="tabular">{fmt(r.totals[k] ?? 0)}</dd></div>)}</dl>}</div>
                    </div>
                );
            })}
        </section>
    );
    if (!final || bare) return steps;
    return (
        <div className="cp-final">
            <h2 className="cp-final-t font-display">{t('Жеңүүчүлөр')}</h2>
            {steps}
            {onReplay && <button type="button" className="cp-again" onClick={onReplay}><RotateCcw className="w-3.5 h-3.5" />{t('Кайра көрсөтүү')}</button>}
        </div>
    );
};

const Ceremony: React.FC<{ camp: Camp; top: Ranked[]; me: Ranked | null; total: number; onDone: () => void }> = ({ camp, top, me, total, onDone }) => {
    const [all, setAll] = useState(false);
    const stage = useRef<HTMLDivElement>(null);
    useModal(onDone);
    useBackCloses(onDone);
    useEffect(() => { document.documentElement.classList.add('cv-on'); return () => document.documentElement.classList.remove('cv-on'); }, []);
    useEffect(() => { const id = window.setTimeout(() => setAll(true), 7000); return () => window.clearTimeout(id); }, []);
    const skip = () => {
        for (const a of stage.current?.getAnimations?.({ subtree: true }) ?? []) { try { if (a.effect?.getComputedTiming().endTime !== Infinity) a.finish(); } catch {} }
        setAll(true);
    };
    return createPortal(
        <div ref={stage} className="cv-stage" role="dialog" aria-modal="true" aria-label={t('Жеңүүчүлөр')}>
            <span className="cp-dust" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ left: `${(i * 41 + 5) % 100}%`, animationDelay: `${5 + ((i * 1.7) % 8)}s`, animationDuration: `${9 + (i % 4)}s` }} />)}</span>
            <button type="button" className="cv-skip" data-gone={all || undefined} disabled={all} onClick={skip}>{t('Өткөрүү')}</button>
            <div className="cv-in">
                <span className="eyebrow cv-k">{campName(camp.name)} · {campRange(camp)}</span>
                <h2 className="cv-t font-display">{t('Жеңүүчүлөр')}</h2>
                <Podium top={top} soon={false} final points={camp.points} bare />
                {me && me.score > 0 && (
                    <div className="cv-me">
                        {top.some(r => r.userId === me.userId)
                            ? <p className="font-display">{t('Куттуктайбыз! Сиз {0}-орунду алдыңыз.', me.place)}</p>
                            : <><span><b className="font-display tabular">{me.place}<small>/{total}</small></b><small>{t('сиздин ордуңуз')}</small></span><span><b className="font-display tabular">{fmt(me.score)}</b><small>{t('сиздин упайыңыз')}</small></span></>}
                    </div>
                )}
                <button type="button" className="btn btn-primary cv-go" onClick={onDone}>{t('Жыйынтыкты көрүү')}</button>
            </div>
        </div>, document.body);
};

const MyCard: React.FC<{ me: Ranked; total: number; first: number; above: Ranked | null; points: Points; canAdd: boolean; over: boolean; onAdd: () => void; onHistory: () => void; onNotMe?: () => void }> = ({ me, total, first, above, points, canAdd, over, onAdd, onHistory, onNotMe }) => (
    <section className="cmy">
        <h2 className="chg-h font-display">{t('Менин ордум')}{onNotMe && <button type="button" className="cm-notme" onClick={onNotMe}>{me.name} · {t('мен эмесмин')}</button>}</h2>
        <div className="chg">
            <div className="chg-cell">
                <span className="chg-name">{t('Орун')}</span>
                <span className="chg-fig font-display tabular">{me.place}<small>/{total}</small></span>
                <span className="chg-bar" aria-hidden="true"><i style={{ width: `${total > 1 ? ((total - me.place) / (total - 1)) * 100 : 100}%` }} /></span>
                <small className="chg-line">{me.score > 0 && me.place === 1 ? over ? t('Биринчи орунду алдыңыз.') : t('Сиз алдыда барасыз.') : above && me.score > 0 ? over ? t('{0}-орунга {1} упай жетпей калды', above.place, fmt(Math.max(1, above.score - me.score))) : t('{0}-орунга {1} упай калды', above.place, fmt(Math.max(1, above.score - me.score))) : t('{0} адамдын ичинен', total)}</small>
            </div>
            <div className="chg-cell">
                <span className="chg-name">{t('Упай')}</span>
                <span className="chg-fig font-display tabular"><CountUp value={me.score} decimals={0} group /></span>
                <span className="chg-bar" aria-hidden="true"><i style={{ width: `${first > 0 ? Math.min(1, me.score / first) * 100 : 0}%` }} /></span>
                <small className="chg-line">{me.place === 1 || first <= 0 ? t('{0} түр боюнча', CAMP_KINDS.length) : t('Биринчи орунда {0}', fmt(first))}</small>
            </div>
        </div>
        <ul className="cmy-kinds">
            {CAMP_KINDS.map(k => (
                <li key={k} data-none={!me.totals[k] || undefined}>
                    <span><Glyph k={k} className="w-4 h-4" />{KIND_NAME[k]()}</span>
                    <b className="tabular">{KIND_UNIT[k](me.totals[k] ?? 0)}</b>
                    <small className="tabular">{fmt(pointsOf(k, me.totals[k] ?? 0, points))}</small>
                </li>
            ))}
        </ul>
        {canAdd && <button type="button" className="btn btn-primary w-full cm-add" onClick={onAdd}><Plus className="w-4 h-4" />{t('Аткарганымды кошуу')}</button>}
        <button type="button" className="cm-hist" onClick={onHistory}><History className="w-4 h-4" />{t('Менин жазууларым')}<ChevronRight className="w-4 h-4" /></button>
        {!over && <Waiting />}
        {!over && <p className="cm-auto">{t('Колдонмодо окулган Куран беттери (арабча же котормосу), Жевшен бөлүмдөрү жана салават санагычы өзү кошулат.')}</p>}
    </section>
);

const Waiting: React.FC = () => {
    const list = waitingCamp();
    if (!list.length) return null;
    return <p className="cm-wait">{t('Жөнөтүлүп жатат')} · {list.map(w => `${KIND_NAME[w.kind]()} ${KIND_UNIT[w.kind](w.amount)}`).join(', ')}</p>;
};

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
                            <b>{teamName(h)}</b>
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

const MORE: Partial<Record<CampKind, () => string>> = {
    quran: () => t('Колдонмодо ошол эле бетти кайра окусаңыз, мелдешке бир эле жолу кошулат.'),
    cevsen: () => t('Колдонмодо ошол эле бөлүмдү кайра окусаңыз, мелдешке бир эле жолу кошулат.'),
    book: () => t('Китеп окууга Рисале-и Нур, Пырланта, Сийрат жана башка диний китептер кирет.'),
    qada: () => t('Бир күндүк каза деп багымдаттан куптанга чейинки беш парз намаз эсептелет.')
};

const Rules: React.FC<{ points: Points }> = ({ points }) => (
    <section className="camp-rules camp-sec">
        <div className="cr-lead">
            <Corners inset={6} size={18} />
            <h2 className="font-display">{t('Адилет бололу')}</h2>
            <p>{t('Бул мелдеш ишенимге негизделген. Толук окуп, чындап аткарганыңызды гана жазыңыз.')}</p>
        </div>
        <div className="cr-list">
            {CAMP_KINDS.map(k => {
                const [a, b] = FAIR[k](), more = MORE[k]?.();
                return (
                    <details key={k} className="cr-one">
                        <summary>
                            <KindIc k={k} />
                            <span className="cr-what"><b className="font-display">{KIND_NAME[k]()}</b><small>{a}</small></span>
                            <span className="cr-pts"><b className="font-display tabular">{t('{0} упай', fmt(points[k][0]))}</b><small className="tabular">{KIND_UNIT[k](points[k][1])}</small></span>
                            <ChevronDown className="cr-chev w-4 h-4" aria-hidden="true" />
                        </summary>
                        <div className="cr-more"><p>{b}</p>{more && <p>{more}</p>}</div>
                    </details>
                );
            })}
        </div>
    </section>
);

const AskFirst: React.FC<{ kind: CampKind; amount: number; points: Points; saving: boolean; twice: number; err: string; onYes: () => void; onNo: () => void }> = ({ kind, amount, points, saving, twice, err, onYes, onNo }) => {
    const [rule1, rule2] = FAIR[kind]();
    return (
        <div className="ck" role="alertdialog" aria-labelledby="ck-h" aria-describedby="ck-t">
            <span className="ck-seal" aria-hidden="true"><Medallion size={156} className="spin-slow" /><Glyph k={kind} className="ck-glyph" /></span>
            <span className="eyebrow ck-k">{KIND_NAME[kind]()}</span>
            <h3 id="ck-h" className="font-display tabular">{KIND_UNIT[kind](amount)}</h3>
            <span className="ck-pts tabular">{fmt(pointsOf(kind, amount, points))} {t('упай')}</span>
            <div id="ck-t" className="ck-text">
                <p className="font-display">{rule1}</p>
                <p>{rule2}</p>
                {twice > 0 && <p className="ck-twice">{t('Ушундай эле жазууну {0} мүнөт мурун кошконсуз.', twice)}</p>}
            </div>
            <p className="ck-trust">{t('Биз сизге ишенебиз.')}</p>
            {err && <p className="camp-err" role="alert">{err}</p>}
            <button type="button" className="btn btn-primary w-full" disabled={saving} onClick={onYes} autoFocus>{saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}{kind === 'salawat' ? t('Ооба, баарын айттым') : t('Ооба, толук окудум')}</button>
            <button type="button" className="ck-no" disabled={saving} onClick={onNo}>{t('Санды оңдойм')}</button>
        </div>
    );
};

const HistoryRow: React.FC<{ e: HistoryEntry; canEdit: boolean; saving: boolean; self: boolean; onSave: (e: HistoryEntry, amount: number, kind: CampKind) => Promise<boolean> }> = ({ e, canEdit, saving, self, onSave }) => {
    const [open, setOpen] = useState(false);
    const [n, setN] = useState(e.now);
    const [k, setK] = useState<CampKind>(e.kind);
    useEffect(() => { setN(e.now); setK(e.kind); }, [e.now, e.kind]);
    const from = e.source === 'app' ? t('колдонмо') : e.source === 'staff' ? t('оңдоо') : t('кол менен');
    const editable = canEdit && !e.undone && e.now > 0;
    const done = async (amount: number, kind: CampKind) => { if (await onSave(e, amount, kind)) setOpen(false); };
    return (
        <li data-undone={e.undone || undefined} data-neg={e.now < 0 || undefined} data-open={open || undefined}>
            <button type="button" className="ch-row" disabled={!editable} aria-expanded={editable ? open : undefined} onClick={() => setOpen(o => !o)}>
                <span className="ch-time tabular">{hm(e.at)}</span>
                <KindIc k={e.kind} />
                <span className="ch-what"><b>{KIND_NAME[e.kind]()}</b><small>{e.undone ? t('өчүрүлдү') : e.edited ? t('{0} ордуна', fmt(e.amount)) : from}{e.note ? ` · ${e.note}` : ''}</small></span>
                <span className="ch-n font-display tabular">{fmt(e.undone ? e.amount : e.now)}</span>
                {editable ? <Pencil className="ch-pen w-3.5 h-3.5" aria-label={t('Оңдоо')} /> : <i aria-hidden="true" />}
            </button>
            {open && editable && (
                <div className="ch-edit">
                    {(e.kind === 'quran' || e.kind === 'quran_ru') && (
                        <div className="ch-lang" role="radiogroup" aria-label={t('Кайсы тилде окудуңуз?')}>
                            {(['quran', 'quran_ru'] as const).map(x => <button key={x} type="button" role="radio" aria-checked={k === x} onClick={() => setK(x)}>{x === 'quran' ? t('Арабча') : t('Котормосу')}</button>)}
                        </div>
                    )}
                    <div className="ch-step">
                        <button type="button" onClick={() => setN(v => Math.max(0, v - 1))} aria-label={t('Азайтуу')}><Minus className="w-4 h-4" /></button>
                        <input type="number" inputMode="numeric" min={0} value={n || ''} placeholder="0" onChange={x => setN(Math.max(0, Math.trunc(Number(x.target.value) || 0)))} aria-label={t('Саны')} />
                        <button type="button" onClick={() => setN(v => v + 1)} aria-label={t('Көбөйтүү')}><Plus className="w-4 h-4" /></button>
                    </div>
                    {self && n >= ASK_FROM[k] && n > e.now && <p className="ch-fair">{FAIR[k]()[0]} {FAIR[k]()[1]}</p>}
                    <div className="ch-acts">
                        <button type="button" className="btn btn-primary" disabled={saving || !n || (n === e.now && k === e.kind)} onClick={() => void done(n, k)}>{saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}{t('Сактоо')}</button>
                        <button type="button" className="ch-del" disabled={saving} onClick={() => void done(0, e.kind)}><X className="w-3.5 h-3.5" />{t('Өчүрүү')}</button>
                    </div>
                </div>
            )}
        </li>
    );
};

const EntrySheet: React.FC<{ camp: Camp; who: { userId: string; name: string; self: boolean; history?: boolean }; canEdit: boolean; onClose: () => void; onSaved: () => void }> = ({ camp, who, canEdit, onClose, onSaved }) => {
    const [kind, setKind] = useState<CampKind>('quran');
    const [n, setN] = useState(0);
    const [note, setNote] = useState('');
    const [saving, setSaving] = useState(false);
    const [err, setErr] = useState('');
    const [log, setLog] = useState<LogEntry[] | null>(null);
    const [logBad, setLogBad] = useState(false);
    const [last, setLast] = useState<{ kind: CampKind; amount: number } | null>(null);
    const [ask, setAsk] = useState<{ amount: number; big: boolean; mins: number } | null>(null);
    const [view, setView] = useState<'add' | 'history'>(who.history ? 'history' : 'add');
    const [only, setOnly] = useState<CampKind | null>(null);
    const [many, setMany] = useState(60);
    const top = useRef<HTMLDivElement>(null);
    const loadLog = useCallback(() => fetchLog(camp.id, who.userId).then(l => { setLog(l); setLogBad(false); }).catch(() => { setLog(l => l ?? []); setLogBad(true); }), [camp.id, who.userId]);
    useEffect(() => { void loadLog(); }, [loadLog]);
    useEffect(() => { if (!last) return; const id = window.setTimeout(() => setLast(null), 12000); return () => window.clearTimeout(id); }, [last]);
    useEffect(() => { top.current?.scrollIntoView({ block: 'start' }); }, [view, ask]);

    const entries = useMemo(() => buildHistory(log ?? []), [log]);
    const history = !canEdit || view === 'history';

    const add = async (amount: number) => {
        if (!amount || saving) return;
        setSaving(true); setErr('');
        try {
            await addEntry(camp.id, who.userId, kind, amount, note);
            setN(0); setNote(''); setAsk(null);
            setLast(amount > 0 ? { kind, amount } : null);
            await loadLog(); onSaved();
        } catch (e) { setErr(campError(e)); }
        setSaving(false);
    };
    const tryAdd = () => {
        if (!n || saving) return;
        setErr('');
        const same = n > 0 ? entries.find(e => !e.undone && e.now === n && e.kind === kind && Date.now() - new Date(e.at).getTime() < 20 * 60000) : undefined;
        const big = who.self && n >= ASK_FROM[kind];
        if (big || same) setAsk({ amount: n, big, mins: same ? Math.max(1, Math.round((Date.now() - new Date(same.at).getTime()) / 60000)) : 0 });
        else void add(n);
    };
    const edit = async (e: HistoryEntry, amount: number, k: CampKind) => {
        if (saving) return false;
        setSaving(true); setErr(''); setLast(null);
        let ok = true;
        try { await editEntry(camp.id, who.userId, e, amount, k); await loadLog(); onSaved(); }
        catch (x) { ok = false; setErr(campError(x)); }
        setSaving(false);
        return ok;
    };
    const undoLast = () => { const e = last && entries.find(x => !x.undone && x.kind === last.kind && x.now === last.amount); if (e) void edit(e, 0, e.kind); };
    const pts = pointsOf(kind, Math.abs(n), camp.points) * Math.sign(n);
    const title = ask?.big ? t('Кошуудан мурун') : history ? (who.self ? t('Менин жазууларым') : t('{0} · жазуулар', who.name)) : who.self ? t('Аткарганымды кошуу') : t('{0} · оңдоо', who.name);
    const shown = only ? entries.filter(e => e.kind === only) : entries;
    const kindsIn = CAMP_KINDS.filter(k => entries.some(e => e.kind === k));
    const dayName = (k: string) => (k === dayOfIso(new Date().toISOString()) ? t('Бүгүн') : dm(toDate(k)));

    return (
        <Sheet title={title} onClose={onClose} width="30rem">
            <div className="ce" ref={top}>
                {ask?.big ? (
                    <AskFirst kind={kind} amount={ask.amount} points={camp.points} saving={saving} twice={ask.mins} err={err} onYes={() => void add(ask.amount)} onNo={() => { setAsk(null); setErr(''); }} />
                ) : history ? (<>
                    {canEdit && <button type="button" className="ch-back" onClick={() => { setView('add'); setErr(''); }}><ChevronLeft className="w-4 h-4" />{who.self ? t('Жаңы жазуу кошуу') : t('Оңдоо')}</button>}
                    {!canEdit && <p className="ce-muted">{t('Мелдеш бүттү. Жазууларды көрсө болот, бирок өзгөртүүгө болбойт.')}</p>}
                    {canEdit && entries.length > 0 && <p className="ce-log-tip">{t('Жазууну бассаңыз, санын оңдоп же өчүрө аласыз.')}</p>}
                    {err && <p className="camp-err" role="alert">{err}</p>}
                    {kindsIn.length > 1 && (
                        <div className="ce-kinds ch-only">
                            <button type="button" aria-pressed={!only} onClick={() => { setOnly(null); setMany(60); }}>{t('Баары')}</button>
                            {kindsIn.map(k => <button key={k} type="button" aria-pressed={only === k} onClick={() => { setOnly(k); setMany(60); }}>{KIND_NAME[k]()}</button>)}
                        </div>
                    )}
                    {log === null ? <p className="ce-muted">…</p> : !shown.length ? <p className="ce-muted">{logBad ? t('Жазуулар ачылган жок. Интернетти текшериңиз.') : t('Азырынча жок.')}</p> : byDay(shown.slice(0, many), dayOfIso).map(d => {
                        const all = shown.filter(e => dayOfIso(e.at) === d.day);
                        const sum = CAMP_KINDS.reduce((s, k) => s + pointsOf(k, all.reduce((x, e) => x + (e.kind === k ? e.now : 0), 0), camp.points), 0);
                        return (
                            <section key={d.day} className="ch-day">
                                <h3><span className="font-display">{dayName(d.day)}</span><small className="tabular">{fmt(sum)} {t('упай')}</small></h3>
                                <ul className="ch-list">{d.items.map(e => <HistoryRow key={e.id} e={e} canEdit={canEdit} saving={saving} self={who.self} onSave={edit} />)}</ul>
                            </section>
                        );
                    })}
                    {shown.length > many && <button type="button" className="cb-all" onClick={() => setMany(m => m + 120)}>{t('Дагы көрсөтүү ({0})', shown.length - many)}<ChevronRight className="w-4 h-4" /></button>}
                </>) : (<>
                    <div className="ce-kinds" role="tablist">
                        {CAMP_KINDS.filter(k => k !== 'quran_ru').map(k => <button key={k} type="button" role="tab" aria-selected={kind === k || (k === 'quran' && kind === 'quran_ru')} onClick={() => { setKind(k); setN(0); setAsk(null); setErr(''); }}>{KIND_NAME[k]()}</button>)}
                    </div>
                    {(kind === 'quran' || kind === 'quran_ru') && (
                        <div className="ce-lang" role="radiogroup" aria-label={t('Кайсы тилде окудуңуз?')}>
                            <span>{t('Кайсы тилде окудуңуз?')}</span>
                            <div>
                                {(['quran', 'quran_ru'] as const).map(k => (
                                    <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => { setKind(k); setAsk(null); }}>
                                        {k === 'quran' ? t('Арабча') : t('Котормосу')}<small>{rule(k, camp.points)}</small>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                    <div className="ce-amount">
                        <button type="button" onClick={() => { setN(v => (who.self ? Math.max(0, v - 1) : v - 1)); setAsk(null); }} aria-label={t('Азайтуу')}><Minus className="w-4 h-4" /></button>
                        <input type="number" inputMode="numeric" value={n || ''} placeholder="0" onChange={e => { const v = Math.trunc(Number(e.target.value) || 0); setN(who.self ? Math.max(0, v) : v); setAsk(null); }} aria-label={t('Саны')} />
                        <button type="button" onClick={() => { setN(v => v + 1); setAsk(null); }} aria-label={t('Көбөйтүү')}><Plus className="w-4 h-4" /></button>
                    </div>
                    <p className="ce-unit">{KIND_UNIT[kind](n)} · <b>{fmt(pts)} {t('упай')}</b></p>
                    <div className="ce-quick">
                        {QUICK[kind].map(q => <button key={q} type="button" onClick={() => { setN(v => v + q); setAsk(null); }}>+{q}{kind === 'qada' && q === 5 ? ` · ${t('бир күн')}` : ''}</button>)}
                    </div>
                    {!who.self && <input className="ce-note" value={note} maxLength={200} onChange={e => setNote(e.target.value)} placeholder={t('Себеби (милдеттүү эмес)')} />}
                    {kind === 'quran' && who.self && <p className="ce-hint"><BookOpen className="w-3.5 h-3.5" />{t('Кагаз Курандан окусаңыз, беттерин бул жерге жазыңыз. Колдонмодо окуганыңыз өзү кошулат.')}</p>}
                    {kind === 'quran_ru' && who.self && <p className="ce-hint"><BookOpen className="w-3.5 h-3.5" />{t('Китептен окусаңыз, беттерин бул жерге жазыңыз. Колдонмодо котормону гана ачып окуп, «Окудум» деп белгилесеңиз, өзү кошулат.')}</p>}
                    {err && <p className="camp-err" role="alert">{err}</p>}
                    {ask ? (
                        <div className="ce-twice" role="alert">
                            <p>{t('Ушундай эле жазуу {0} мүнөт мурун кошулган. Дагы кошосузбу?', ask.mins)}</p>
                            <div>
                                <button type="button" className="btn btn-primary" disabled={saving} onClick={() => void add(ask.amount)}>{t('Ооба, кошуу')}</button>
                                <button type="button" className="btn btn-ghost" onClick={() => setAsk(null)}>{t('Жок')}</button>
                            </div>
                        </div>
                    ) : (
                        <button type="button" className="btn btn-primary w-full" disabled={!n || saving} onClick={tryAdd}>
                            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}{n < 0 ? t('Азайтуу') : t('Кошуу')}
                        </button>
                    )}
                    {last && (
                        <p className="ce-done" role="status">
                            <Check className="w-3.5 h-3.5" /><span>{t('{0} кошулду', `${KIND_NAME[last.kind]()} · ${KIND_UNIT[last.kind](last.amount)}`)}</span>
                            <button type="button" disabled={saving} onClick={undoLast}><Undo2 className="w-3.5 h-3.5" />{t('Кайтарып алуу')}</button>
                        </p>
                    )}

                    <h3 className="eyebrow ce-log-h">{t('Акыркы жазуулар')}</h3>
                    {log === null ? <p className="ce-muted">…</p> : !entries.length ? <p className="ce-muted">{logBad ? t('Жазуулар ачылган жок. Интернетти текшериңиз.') : t('Азырынча жок.')}</p> : (<>
                        <ul className="ch-list">{entries.slice(0, 10).map(e => <HistoryRow key={e.id} e={e} canEdit saving={saving} self={who.self} onSave={edit} />)}</ul>
                        <button type="button" className="cb-all" onClick={() => { setView('history'); setErr(''); }}>{t('Бүт тарых ({0})', entries.length)}<ChevronRight className="w-4 h-4" /></button>
                    </>)}
                </>)}
            </div>
        </Sheet>
    );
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
        let last = Date.now();
        const tick = () => { if (document.visibilityState === 'visible' && Date.now() - last > 60000) { last = Date.now(); load(); } };
        const id = window.setInterval(tick, 180000);
        document.addEventListener('visibilitychange', tick);
        return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', tick); };
    }, [load]);
    useEffect(() => { setPts(camp.points); }, [camp.points]);
    const act = async (f: () => Promise<unknown>, done: string) => {
        if (working) return;
        setMsg(''); setWorking(true);
        try { await f(); setMsg(done); load(); onChanged(); } catch (e) { setMsg(campError(e)); }
        setWorking(false);
    };
    const decideOne = async (r: Request, to: 'in' | 'no') => {
        if (deciding) return;
        setDeciding(r.userId); setMsg('');
        setReqs(list => list.filter(x => x.userId !== r.userId));
        try { await decide(camp.id, r.userId, to); setMsg(to === 'in' ? t('{0} кабыл алынды', r.name) : t('Баш тартылды')); onChanged(); }
        catch (e) { setReqs(list => [r, ...list]); setMsg(campError(e)); }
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
