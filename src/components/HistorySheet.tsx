import React, { useEffect, useMemo, useState } from 'react';
import { isAdminRole } from '../services/authService';
import { AlertCircle, ArrowRight, Loader2, PlusCircle, ShieldCheck, Home, Pencil, Search, Trash2, Sparkles, LayoutGrid, Target } from 'lucide-react';
import type { DataFile, MetricValues, MiniCard } from '../types';
import type { AuthUser } from '../services/authService';
import type { AuditEntry } from '../services/dataService';
import { fetchAuditLog } from '../services/dataService';
import { Sheet } from './ui';
import { weekLabel } from '../utils/seasons';
import { isEnglish, t, isRussian } from '../i18n';
import { cardLabel, metricLabel } from '../utils/metrics';
import { tazName } from '../utils/tazName';

interface HistorySheetProps {
    authUser: AuthUser;
    data: DataFile;
    onClose: () => void;
}

type Change = { key: string; from: number | null; to: number | null };

const diff = (before: Record<string, number> | undefined, after: Record<string, number> | undefined): Change[] => {
    const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]);
    const out: Change[] = [];
    keys.forEach(k => {
        const a = before?.[k] ?? null, b = after?.[k] ?? null;
        if (a !== b) out.push({ key: k, from: a, to: b });
    });
    return out;
};

const describe = (e: AuditEntry): { actual: Change[]; target: Change[] } => {
    if (e.tableName === 'weekly_metrics') {
        return { actual: diff(e.oldData?.actual, e.newData?.actual), target: diff(e.oldData?.target, e.newData?.target) };
    }
    if (e.tableName === 'house_tazalyk') {
        return { actual: diff(e.oldData?.tazalyk, e.newData?.tazalyk), target: [] };
    }
    const flat = (src: AuditEntry['oldData'], field: 'actual' | 'target') =>
        src?.activity ? Object.fromEntries(Object.entries(src.activity).map(([k, v]) => [k, Number(v?.[field] ?? 0)])) : undefined;
    return { actual: diff(flat(e.oldData, 'actual'), flat(e.newData, 'actual')), target: diff(flat(e.oldData, 'target'), flat(e.newData, 'target')) };
};

// Dates written out by hand — not every browser ships Kyrgyz locale data.
const MONTHS = [t('январь'), t('февраль'), t('март'), t('апрель'), t('май'), t('июнь'), t('июль'), t('август'), t('сентябрь'), t('октябрь'), t('ноябрь'), t('декабрь')];
const WEEKDAYS = [t('жекшемби'), t('дүйшөмбү'), t('шейшемби'), t('шаршемби'), t('бейшемби'), t('жума'), t('ишемби')];
const dayLabel = (iso: string) => {
    const d = new Date(iso);
    if (isRussian()) return d.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
    return isEnglish() ? `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}` : `${d.getDate()}-${MONTHS[d.getMonth()]}, ${WEEKDAYS[d.getDay()]}`;
};
const timeLabel = (iso: string) => {
    const d = new Date(iso);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

type Kind = 'all' | 'results' | 'plans' | 'card' | 'clean';
type Who = 'all' | 'admin' | 'captain' | 'inspector';
const kindOf = (e: AuditEntry, d: { actual: Change[]; target: Change[] }): Exclude<Kind, 'all'> =>
    e.tableName === 'house_tazalyk' ? 'clean' : e.tableName === 'house_activity' ? 'card' : d.target.length > 0 && d.actual.length === 0 ? 'plans' : 'results';
const whoOf = (e: AuditEntry): Exclude<Who, 'all'> => (isAdminRole(e.actorRole) ? 'admin' : e.actorRole === 'inspector' ? 'inspector' : 'captain');
const dayKeyOf = (iso: string) => { const d = new Date(iso); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };
const PAGE = 60;

export const HistorySheet: React.FC<HistorySheetProps> = ({ authUser, data, onClose }) => {
    const isAdmin = isAdminRole(authUser.role);
    const [entries, setEntries] = useState<AuditEntry[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [houseFilter, setHouseFilter] = useState<string>('all');
    const [kind, setKind] = useState<Kind>('all');
    const [who, setWho] = useState<Who>('all');
    const [q, setQ] = useState('');
    const [limit, setLimit] = useState(PAGE);

    // Names for ids, from every week (so people who left still have a name).
    const { memberName, houseName, houses } = useMemo(() => {
        const m = new Map<string, string>(), h = new Map<string, string>();
        data.weeks.forEach(w => w.teams.forEach(it => { h.set(it.id, it.name); it.members.forEach(x => m.set(x.id, x.name)); }));
        return { memberName: m, houseName: h, houses: [...h.entries()] };
    }, [data]);

    useEffect(() => {
        fetchAuditLog({ houseId: isAdmin ? null : authUser.houseId, limit: 400 })
            .then(setEntries)
            .catch(err => setError(err instanceof Error ? err.message : String(err)));
    }, [isAdmin, authUser.houseId]);

    const rich = useMemo(() => (entries ?? []).map(e => {
        const d = describe(e);
        const subject = e.tableName === 'weekly_metrics' ? memberName.get(e.memberId ?? '') ?? t('Белгисиз мүчө') : e.tableName === 'house_tazalyk' ? t('Тазалык') : t('Мини-карта');
        return { e, d, kind: kindOf(e, d), who: whoOf(e), subject };
    }), [entries, memberName]);
    const needle = q.trim().toLowerCase();
    const shown = rich.filter(x => (houseFilter === 'all' || x.e.houseId === houseFilter) && (kind === 'all' || x.kind === kind) && (who === 'all' || x.who === who)
        && (!needle || x.subject.toLowerCase().includes(needle) || (houseName.get(x.e.houseId ?? '') ?? '').toLowerCase().includes(needle)));

    // The last fourteen days, as bars: how busy each day was.
    const days = useMemo(() => {
        const count = new Map<string, number>();
        shown.forEach(x => count.set(dayKeyOf(x.e.changedAt), (count.get(dayKeyOf(x.e.changedAt)) ?? 0) + 1));
        const out: Array<{ k: string; n: number; d: Date }> = [];
        for (let i = 13; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); const k = dayKeyOf(d.toISOString()); out.push({ k, n: count.get(k) ?? 0, d }); }
        return out;
    }, [shown]);
    const peak = Math.max(1, ...days.map(x => x.n));
    const weekAgo = Date.now() - 7 * 86400000;
    const thisWeek = shown.filter(x => new Date(x.e.changedAt).getTime() > weekAgo).length;
    const byAdmin = shown.filter(x => x.who === 'admin').length;

    const groups: Array<{ day: string; items: typeof shown }> = [];
    shown.slice(0, limit).forEach(x => {
        const day = dayLabel(x.e.changedAt);
        const last = groups[groups.length - 1];
        if (last && last.day === day) last.items.push(x); else groups.push({ day, items: [x] });
    });
    const KINDS: Array<[Kind, string]> = [['all', t('Баары')], ['results', t('Жыйынтыктар')], ['plans', t('Пландар')], ['card', t('Мини-карта')], ['clean', t('Тазалык')]];
    const WHO: Array<[Who, string]> = [['all', t('Ким болсо да')], ['admin', t('Админ')], ['captain', t('Капитандар')], ['inspector', t('Текшерүүчү')]];
    const label = (e: AuditEntry, key: string) => e.tableName === 'house_activity' ? cardLabel(key as keyof MiniCard) : e.tableName === 'house_tazalyk' ? tazName(key) : metricLabel(key as keyof MetricValues);

    return (
        <Sheet title={t('Өзгөртүүлөр тарыхы')} onClose={onClose} width="48rem">
            <div className="hx px-4 sm:px-6 py-5">
                <p className="text-[0.84rem] mb-4" style={{ color: 'var(--text-muted)' }}>
                    {isAdmin ? t('Бардык үйлөрдүн ар бир сакталышы: ким, качан, эмнени өзгөрттү.') : t('Сиздин үйүңүздүн ар бир сакталышы: качан жана эмне өзгөрдү.')}
                </p>

                {entries && entries.length > 0 && (
                    <div className="hx-top">
                        <div className="hx-stats">
                            <div><b className="font-display tabular">{shown.length}</b><span>{t('өзгөртүү')}</span></div>
                            <div><b className="font-display tabular">{thisWeek}</b><span>{t('акыркы 7 күндө')}</span></div>
                            {isAdmin && <div><b className="font-display tabular">{byAdmin}</b><span>{t('админден')}</span></div>}
                        </div>
                        <div className="hx-bars" aria-label={t('Акыркы 14 күн')}>
                            {days.map(x => <span key={x.k} title={`${dayLabel(x.d.toISOString())}: ${x.n}`}><i style={{ height: `${Math.max(x.n ? 10 : 3, (x.n / peak) * 100)}%` }} data-on={x.n > 0 || undefined} /></span>)}
                            <small>{t('Акыркы 14 күн')}</small>
                        </div>
                    </div>
                )}

                <div className="hx-filters">
                    <label className="dm-search"><Search className="w-4 h-4 flex-shrink-0" /><input value={q} onChange={e => { setQ(e.target.value); setLimit(PAGE); }} placeholder={t('Адамдын же үйдүн аты')} aria-label={t('Издөө')} /></label>
                    <div className="hx-chips" role="radiogroup" aria-label={t('Эмне өзгөрдү')}>
                        {KINDS.map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={kind === k} data-on={kind === k || undefined} data-kind={k} onClick={() => { setKind(k); setLimit(PAGE); }}>{l}</button>)}
                    </div>
                    {isAdmin && (
                        <div className="hx-chips" role="radiogroup" aria-label={t('Ким өзгөрттү')}>
                            {WHO.map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={who === k} data-on={who === k || undefined} onClick={() => { setWho(k); setLimit(PAGE); }}>{l}</button>)}
                        </div>
                    )}
                    {isAdmin && houses.length > 0 && (
                        <div className="hx-chips is-houses" role="radiogroup" aria-label={t('Үй')}>
                            <button type="button" role="radio" aria-checked={houseFilter === 'all'} data-on={houseFilter === 'all' || undefined} onClick={() => setHouseFilter('all')}>{t('Бардык үйлөр')}</button>
                            {houses.map(([id, name]) => <button key={id} type="button" role="radio" aria-checked={houseFilter === id} data-on={houseFilter === id || undefined} onClick={() => { setHouseFilter(id); setLimit(PAGE); }}>{name}</button>)}
                        </div>
                    )}
                </div>

                {error && (
                    <div className="card card-pad flex gap-3 items-start" role="alert">
                        <AlertCircle className="w-5 h-5 flex-shrink-0" style={{ color: 'var(--warning)' }} />
                        <p className="text-[0.88rem]" style={{ color: 'var(--text-secondary)' }}>{error}</p>
                    </div>
                )}
                {!error && entries === null && (
                    <div className="flex items-center justify-center gap-2 py-12" style={{ color: 'var(--text-muted)' }}><Loader2 className="w-5 h-5 animate-spin" />  {t('Жүктөлүүдө…')}</div>
                )}
                {!error && entries && shown.length === 0 && (
                    <p className="text-center py-12 font-display text-[1.25rem]" style={{ color: 'var(--text-muted)' }}>{entries.length ? t('Бул тандоо боюнча эч нерсе жок.') : t('Азырынча өзгөртүү жок.')}</p>
                )}

                <div className="hx-timeline">
                    {groups.map(g => (
                        <section key={g.day} className="hx-day">
                            <div className="hx-day-h"><i aria-hidden="true" /><span>{g.day}</span><small className="tabular">{g.items.length}</small></div>
                            <ol>
                                {g.items.map(({ e, d, kind: k, who: w, subject }) => {
                                    const { actual, target } = d;
                                    // Excused flag (supabase/excused-weeks-2026-10.sql): show when it was set or removed.
                                    const wasExcused = e.oldData?.excused === true, isExcused = e.newData?.excused === true;
                                    const excusedChange = e.tableName === 'weekly_metrics' && wasExcused !== isExcused ? (isExcused ? 'on' : 'off') : null;
                                    const actor = w === 'admin' ? t('Админ') : w === 'inspector' ? t('Тазалык текшерүүчү') : e.actorHouseId ? houseName.get(e.actorHouseId) ?? t('Капитан') : t('База');
                                    const Icon = e.action === 'INSERT' ? PlusCircle : e.action === 'DELETE' ? Trash2 : k === 'clean' ? Sparkles : k === 'card' ? LayoutGrid : k === 'plans' ? Target : Pencil;
                                    return (
                                        <li key={e.id} className="hx-item" data-kind={k} data-action={e.action}>
                                            <span className="hx-ic" aria-hidden="true"><Icon className="w-4 h-4" /></span>
                                            <div className="flex-1 min-w-0">
                                                <div className="hx-line">
                                                    <b className="truncate">{subject}</b>
                                                    {e.tableName !== 'weekly_metrics' || isAdmin ? <span className="hx-house">{houseName.get(e.houseId ?? '') ?? ''}</span> : null}
                                                    <time className="tabular">{timeLabel(e.changedAt)}</time>
                                                </div>
                                                <div className="hx-meta">
                                                    <span className="hx-who" data-who={w}>{w === 'admin' ? <ShieldCheck className="w-3 h-3" /> : <Home className="w-3 h-3" />}{actor}</span>
                                                    <span>{e.action === 'INSERT' ? t('биринчи жолу киргизилди') : e.action === 'DELETE' ? t('өчүрүлдү') : t('өзгөртүлдү')}</span>
                                                    <span>· {weekLabel(data, e.weekNumber)}</span>
                                                </div>
                                                {excusedChange && <div className="hx-excused">{excusedChange === 'on' ? t('Себептүү деп белгиленди (ооруп / сапарда)') : t('Себептүү алынып салынды')}</div>}
                                                {e.action === 'UPDATE' && (actual.length > 0 || target.length > 0) && (
                                                    <div className="hx-diffs">
                                                        {actual.map(c => {
                                                            const delta = (c.to ?? 0) - (c.from ?? 0);
                                                            return (
                                                                <span key={`a${c.key}`} className="hx-diff tabular" data-up={delta > 0 || undefined} data-down={delta < 0 || undefined}>
                                                                    <b>{label(e, c.key)}</b><s>{c.from ?? '—'}</s><ArrowRight className="w-3 h-3" /><em>{c.to ?? '—'}</em>
                                                                    {delta !== 0 && <small>{delta > 0 ? `+${delta}` : delta}</small>}
                                                                </span>
                                                            );
                                                        })}
                                                        {target.map(c => (
                                                            <span key={`t${c.key}`} className="hx-diff is-plan tabular">
                                                                <Target className="w-3 h-3" /><b>{label(e, c.key)}</b><s>{c.from ?? '—'}</s><ArrowRight className="w-3 h-3" /><em>{c.to ?? '—'}</em>
                                                            </span>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        </li>
                                    );
                                })}
                            </ol>
                        </section>
                    ))}
                </div>
                {shown.length > limit && <div className="text-center mt-6"><button type="button" className="hx-more" onClick={() => setLimit(l => l + PAGE)}>{t('Дагы көрсөтүү ({0})', shown.length - limit)}</button></div>}
            </div>
        </Sheet>
    );
};
