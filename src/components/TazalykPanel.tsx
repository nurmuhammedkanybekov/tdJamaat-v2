import React, { useEffect, useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronRight, ListChecks, Loader2, Lock, Sparkles } from 'lucide-react';
import { fetchTazalykBoard, saveTazalyk } from '../services/dataService';
import type { TazalykBoard } from '../services/dataService';
import { tazName } from '../utils/tazName';
import { ITEM_MAX, TAZALYK_MAX, itemsOfRating, normalizeScores, tazalykPoints } from '../utils/tazalyk';
import { TazalykItems } from './TazalykItems';
import type { TazalykScores } from '../utils/tazalyk';
import { formatWeekRange } from '../utils/weekDates';
import { t } from '../i18n';

const pointsOf = (row: { scores: unknown; items?: unknown }, current: string[]) => { const items = itemsOfRating(row.items, current); return tazalykPoints(normalizeScores(row.scores, items), items); };

const WHO: Record<string, string> = { inspector: t('Тазалык текшерүүчү'), leader: t('Капитан'), admin: t('Админ') };

const seasonWeekOf = (board: TazalykBoard, week: number) => {
    const season = [...board.seasons].sort((a, b) => b.firstWeek - a.firstWeek).find(s => week >= s.firstWeek && (s.lastWeek === null || week <= s.lastWeek));
    return season ? week - season.firstWeek + 1 : week;
};

const WORD = [() => t('жок'), () => t('начар'), () => t('алсыз'), () => t('орто'), () => t('жакшы'), () => t('мыкты')];
const Rating: React.FC<{ value: number | undefined; onChange: (v: number) => void; disabled: boolean; label: string }> = ({ value, onChange, disabled, label }) => (
    <div className="taz-rate" role="radiogroup" aria-label={label}>
        <button type="button" role="radio" aria-checked={value === 0} aria-label={`${label}: 0`} disabled={disabled} onClick={() => onChange(0)} className="taz-zero" data-on={value === 0 || undefined}>0</button>
        {Array.from({ length: ITEM_MAX }).map((_, i) => {
            const v = i + 1;
            return (
                <button key={v} type="button" role="radio" aria-checked={value === v} aria-label={`${label}: ${v}`} disabled={disabled} onClick={() => onChange(v)}
                    className="taz-gem" data-filled={value !== undefined && v <= value ? true : undefined}><i /></button>
            );
        })}
        <span className="taz-word">{value === undefined ? '' : WORD[value]?.()}</span>
    </div>
);

const HouseRow: React.FC<{
    board: TazalykBoard; houseId: string; week: number; locked: boolean; canEdit: boolean; onSaved: () => void;
    next?: { name: string; go: () => void };
}> = ({ board, houseId, week, locked, canEdit, onSaved, next }) => {
    const house = board.houses.find(h => h.id === houseId)!;
    const saved = board.rows.find(r => r.house_id === houseId && r.week_number === week);
    const savedScores = useMemo(() => normalizeScores(saved?.scores, board.items), [saved, board.items]);
    const [scores, setScores] = useState<TazalykScores>(savedScores);
    const [note, setNote] = useState(saved?.note ?? '');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [done, setDone] = useState(false);
    useEffect(() => { setScores(savedScores); setNote(saved?.note ?? ''); setError(null); }, [savedScores, saved]);
    useEffect(() => { setDone(false); }, [week]);

    const dirty = JSON.stringify(scores) !== JSON.stringify(savedScores) || (note.trim() || '') !== (saved?.note ?? '');
    const total = saved && !dirty ? pointsOf(saved, board.items) : tazalykPoints(scores, board.items);
    const rated = board.items.filter(i => scores[i] !== undefined).length;
    const editable = canEdit && !locked;
    const prev = useMemo(() => board.rows.filter(x => x.house_id === houseId && x.week_number < week).sort((a, b) => b.week_number - a.week_number)[0], [board.rows, houseId, week]);
    const prevScores = useMemo(() => (prev ? normalizeScores(prev.scores, board.items) : null), [prev, board.items]);
    const history = useMemo(() => board.weeks.filter(w => w.weekNumber <= week).slice(-8).map(w => {
        const row = board.rows.find(x => x.house_id === houseId && x.week_number === w.weekNumber);
        return { w: w.weekNumber, pts: row ? pointsOf(row, board.items) : null };
    }), [board, houseId, week]);

    const save = async () => {
        setBusy(true); setError(null);
        try { await saveTazalyk(houseId, week, scores, note); setDone(true); onSaved(); }
        catch (e) { setError(e instanceof Error ? e.message : String(e)); }
        finally { setBusy(false); }
    };

    return (
        <section className="taz-house" id={`taz-${houseId}`} style={{ scrollMarginTop: '5rem' }}>
            <header className="flex items-end justify-between gap-4">
                <div className="min-w-0">
                    <h3 className="font-display text-[1.6rem] leading-tight truncate" style={{ color: 'var(--text-primary)' }}>{house.name}</h3>
                    <div className="text-[0.76rem] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        {saved?.saved_by_role ? t('Баалаган: {0}', WHO[saved.saved_by_role] ?? saved.saved_by_role) : t('Бааланган жок')}
                        {rated > 0 && rated < board.items.length && <> · {t('{0} / {1} пункт', rated, board.items.length)}</>}
                    </div>
                </div>
                <div className="text-right flex-shrink-0">
                    <span className="font-display text-[2.4rem] leading-none tabular" style={{ color: rated ? 'var(--gold)' : 'var(--text-muted)' }}>{rated ? total : 0}</span>
                    <span className="text-[0.85rem] tabular" style={{ color: 'var(--text-muted)' }}> / {TAZALYK_MAX}</span>
                </div>
            </header>
            <div className="taz-meter" aria-hidden="true"><span style={{ width: `${(total / TAZALYK_MAX) * 100}%` }} /></div>
            <ul className="mt-2">
                {board.items.map(item => (
                    <li key={item} className="taz-item">
                        <span className="min-w-0 taz-item-l">{tazName(item)}{prevScores && prevScores[item] !== undefined && <small className="taz-prev">{t('өткөндө {0}', prevScores[item])}</small>}</span>
                        <Rating value={scores[item]} disabled={!editable || busy} label={tazName(item)} onChange={v => { setScores(s => ({ ...s, [item]: v })); setDone(false); }} />
                    </li>
                ))}
            </ul>
            {history.some(h => h.pts !== null) && (
                <div className="taz-hist" aria-label={t('Акыркы апталар')}>
                    <span className="eyebrow">{t('Акыркы апталар')}</span>
                    <div className="taz-hist-bars">
                        {history.map(h => (
                            <div key={h.w} data-now={h.w === week || undefined} title={h.pts === null ? t('бааланган жок') : `${h.pts} / ${TAZALYK_MAX}`}>
                                <b className="tabular">{h.pts ?? '·'}</b>
                                <i style={{ height: `${h.pts === null ? 0 : Math.max(6, (h.pts / TAZALYK_MAX) * 100)}%` }} />
                                <span className="tabular">{seasonWeekOf(board, h.w)}</span>
                            </div>
                        ))}
                    </div>
                </div>
            )}
            {editable && (
                <div className="taz-foot">
                    <input value={note} onChange={e => { setNote(e.target.value); setDone(false); }} maxLength={200} placeholder={t('Эскертүү (милдеттүү эмес)')} className="taz-note" />
                    <div className="taz-save">
                    <button type="button" className="btn btn-primary" disabled={!dirty || busy} onClick={save}>
                        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : done && !dirty ? <Check className="w-4 h-4" /> : null}
                        {done && !dirty ? t('Сакталды') : t('Сактоо')}
                    </button>
                    </div>
                </div>
            )}
            {editable && done && !dirty && next && (
                <button type="button" className="taz-next" onClick={next.go}>{t('Кийинки үй: {0}', next.name)}<ChevronRight className="w-4 h-4" /></button>
            )}
            {!editable && saved?.note && <p className="text-[0.85rem] italic pt-2" style={{ color: 'var(--text-muted)' }}>{saved.note}</p>}
            {error && <p role="alert" className="text-[0.85rem] mt-2 px-3 py-2" style={{ borderLeft: '2px solid var(--danger)', color: 'var(--danger)' }}>{error}</p>}
        </section>
    );
};

export const TazalykPanel: React.FC<{
    houseIds?: string[];
    canEdit: boolean;
    isAdmin: boolean;
    onSaved?: () => void;
    wide?: boolean;
    canEditItems?: boolean;
}> = ({ houseIds, canEdit, isAdmin, onSaved, wide, canEditItems }) => {
    const [board, setBoard] = useState<TazalykBoard | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [week, setWeek] = useState<number | null>(null);
    const [pick, setPick] = useState<string | null>(null);
    const [itemsOpen, setItemsOpen] = useState(false);
    const load = () => fetchTazalykBoard().then(b => {
        setBoard(b);
        setWeek(w => w ?? (b.weeks.length ? b.weeks[b.weeks.length - 1].weekNumber : null));
    }).catch(e => setError(e instanceof Error ? e.message : String(e)));
    useEffect(() => { load(); }, []);

    if (error) return <p role="alert" className="px-5 py-8 text-center" style={{ color: 'var(--danger)' }}>{error}</p>;
    if (!board || week === null) return <div className="py-16 flex justify-center" aria-busy="true"><div className="skeleton h-1 w-24" /></div>;

    const latestSeason = [...board.seasons].sort((a, b) => b.firstWeek - a.firstWeek)[0];
    const weeks = board.weeks.filter(w => !latestSeason || w.weekNumber >= latestSeason.firstWeek).slice(-10).reverse();
    const current = board.weeks.find(w => w.weekNumber === week);
    const houses = board.houses.filter(h => !houseIds || houseIds.includes(h.id));

    const saved = houses.map(h => ({ h, row: board.rows.find(r => r.house_id === h.id && r.week_number === week) }));
    const done = saved.filter(x => x.row).length;
    const open = houses.find(h => h.id === pick) ?? saved.find(x => !x.row)?.h ?? houses[0];
    const at = open ? houses.indexOf(open) : -1;
    const after = open ? [...saved.slice(at + 1), ...saved.slice(0, at)].find(x => !x.row && x.h.id !== open.id)?.h : undefined;
    const choose = (id: string) => {
        setPick(id);
        if (!window.matchMedia('(min-width: 1024px)').matches || !wide) requestAnimationFrame(() => document.getElementById('taz-open')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    };

    return (
        <div className={wide ? 'taz-board' : undefined}>
            <aside className="taz-side">
                <div className="taz-weeks flex gap-1 overflow-x-auto scroll-row pb-1" role="tablist" aria-label={t('Апта')}>
                    {weeks.map(w => (
                        <button key={w.weekNumber} role="tab" aria-selected={w.weekNumber === week} onClick={() => setWeek(w.weekNumber)} className={`chip flex-shrink-0 ${w.weekNumber === week ? 'is-active' : ''}`}>
                            {t('{0}-апта', seasonWeekOf(board, w.weekNumber))}{w.tazalyk && <Sparkles className="w-3 h-3 inline ml-1 -mt-0.5" aria-label={t('Тазалык эсептелет')} />}
                        </button>
                    ))}
                </div>
                {current && (
                    <p className="text-[0.85rem] mt-3 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                        {formatWeekRange(current.startDate, current.endDate) && <span className="tabular">{formatWeekRange(current.startDate, current.endDate)}. </span>}
                        {current.tazalyk
                            ? <span style={{ color: 'var(--gold)' }}>{t('Бул аптада Тазалык үй рейтингине кошулат (эң көп {0} упай).', TAZALYK_MAX)}</span>
                            : t('Бул аптада Тазалык азырынча рейтингге кошулбайт, админ күйгүзгөндө кошулат. Баалай берсеңиз болот.')}
                        {current.locked && <span className="inline-flex items-center gap-1 ml-1"><Lock className="w-3.5 h-3.5" />{isAdmin ? t('Апта кулпуланган (админ өзгөртө алат).') : t('Апта кулпуланган.')}</span>}
                    </p>
                )}
                {houses.length > 1 && open && (
                    <nav className="taz-index" aria-label={t('Үйлөр')}>
                        <div className="taz-index-head"><span className="eyebrow" style={{ color: 'var(--gold)' }}>{t('Үйлөр')}</span><span className="tabular">{t('Бааланды: {0} / {1}', done, houses.length)}</span></div>
                        <div className="taz-index-row">
                            {saved.map(({ h, row }) => (
                                <button key={h.id} data-done={row ? '' : undefined} aria-pressed={h.id === open.id} onClick={() => choose(h.id)}>
                                    <span>{h.name}</span>
                                    {row && <b className="tabular">{pointsOf(row, board.items)}</b>}
                                    {wide && <i className="taz-index-bar" aria-hidden="true" style={{ width: `${row ? (pointsOf(row, board.items) / TAZALYK_MAX) * 100 : 0}%` }} />}
                                </button>
                            ))}
                        </div>
                    </nav>
                )}
                {wide && houses.length > 1 && done > 0 && (() => {
                    const pts = saved.filter(x => x.row).map(x => ({ h: x.h, p: pointsOf(x.row!, board.items) }));
                    const avg = pts.reduce((a, x) => a + x.p, 0) / pts.length;
                    const best = [...pts].sort((a, b) => b.p - a.p)[0];
                    return (
                        <dl className="taz-sum">
                            <div><dt>{t('Орточо')}</dt><dd className="tabular">{avg.toFixed(1)}</dd></div>
                            <div><dt>{t('Эң таза')}</dt><dd>{best.h.name}</dd></div>
                            <div><dt>{t('Калды')}</dt><dd className="tabular">{houses.length - done}</dd></div>
                        </dl>
                    );
                })()}
                {canEditItems && (
                    <div className="taz-items-wrap">
                        <button type="button" className="taz-items-toggle" onClick={() => setItemsOpen(o => !o)} aria-expanded={itemsOpen}>
                            <ListChecks className="w-4 h-4" />{t('Пункттар ({0})', board.items.length)}<ChevronDown className="w-4 h-4" style={{ transform: itemsOpen ? 'rotate(180deg)' : undefined }} />
                        </button>
                        {itemsOpen && <TazalykItems key={board.items.join('|')} items={board.items} onSaved={() => { load(); onSaved?.(); }} />}
                    </div>
                )}
            </aside>
            {open && (
                <div id="taz-open" className="taz-main" style={{ scrollMarginTop: '1rem' }}>
                    <HouseRow key={`${open.id}-${week}`} board={board} houseId={open.id} week={week} locked={!!current?.locked && !isAdmin} canEdit={canEdit}
                        onSaved={() => { load(); onSaved?.(); }}
                        next={after ? { name: after.name, go: () => choose(after.id) } : undefined} />
                </div>
            )}
        </div>
    );
};
