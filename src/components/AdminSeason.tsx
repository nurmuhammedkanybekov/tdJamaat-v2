import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRightLeft, CheckCircle2, History, KeyRound, Loader2, Plus, Save, Search, Undo2, UserMinus, UserPlus, X } from 'lucide-react';
import type { DataFile, House, Member, Role } from '../types';
import { rosterHistory } from '../utils/rosterHistory';
import { addHouse, addMember, applyRosterChangeFrom, fetchHouses, fetchMembers, fetchSeasonSettings, announceSeason, deleteWeek, hideSeason, renameSeason, startNewSeason, undoNewSeason, updateHouse, updateMember } from '../services/dataService';
import type { SeasonSettings } from '../services/dataService';
import { runningSeason, seasonView } from '../utils/seasons';
import { checkSeason, seasonNo, starsOf } from '../utils/seasonStars';
import { SeasonStars } from './SeasonStars';
import { ROLE_LABEL } from '../utils/insights';
import { t } from '../i18n';
import { handOverHouse } from '../services/authService';

type Run = (key: string, fn: () => Promise<string | void>) => Promise<void>;

const input: React.CSSProperties = { backgroundColor: 'var(--surface)', border: '1px solid var(--border-strong)', borderRadius: 2, color: 'var(--text-primary)' };
const ROLES: Role[] = ['imam', 'zam', 'member'];

const nextSeasonName = (name: string) => {
    const pair = name.match(/(\d{4})\s*[–-]\s*(\d{2,4})/);
    if (pair) {
        const a = Number(pair[1]) + 1;
        return `${a}–${String(a + 1).slice(-2)}`;
    }
    const single = name.match(/\d{4}/);
    return single ? String(Number(single[0]) + 1) : t('{0} (жаңы)', name);
};

export const SeasonTab: React.FC<{ data: DataFile; busy: string | null; run: Run; onChanged: () => void }> = ({ data, busy, run, onChanged }) => {
    const running = runningSeason(data.seasons);
    const [names, setNames] = useState<Record<number, string>>(() => Object.fromEntries(data.seasons.map(s => [s.id, s.name])));
    const [step, setStep] = useState<'idle' | 'confirm' | 'done'>('idle');
    const [newName, setNewName] = useState(() => nextSeasonName(running?.name ?? '2026–27'));
    const [lock, setLock] = useState(true);
    const [dropEmpty, setDropEmpty] = useState(true);
    const [tell, setTell] = useState(true);
    const [closed, setClosed] = useState<string | null>(null);
    const check = useMemo(() => (running && step === 'confirm' ? checkSeason(data, running, { lock, dropEmpty }) : null), [data, running, step, lock, dropEmpty]);
    const last = [...data.seasons].filter(x => x.lastWeek !== null).sort((a, b) => b.firstWeek - a.firstWeek)[0];
    const weeksIn = (id: number) => data.weeks.filter(w => w.seasonId === id).length;
    const legacy = data.seasons.length === 1 && data.seasons[0].id === 0;

    return (
        <div className="px-5 sm:px-7 pb-8 space-y-10">
            {legacy && (
                <p className="text-[0.88rem] italic" style={{ color: 'var(--warning)' }}>
                    
                    {t('Сезондор үчүн базаны жаңыртуу керек: supabase/seasons-2026-10.sql файлын Supabase SQL Editor аркылуу бир жолу иштетиңиз.')}
                </p>
            )}

            <section>
                <div className="eyebrow mb-4">{t('Сезондор')}</div>
                <ol>
                    {data.seasons.map(s => (
                        <li key={s.id} className="flex flex-wrap items-center gap-3 py-3" style={{ borderBottom: '1px solid var(--border)' }}>
                            <input
                                value={names[s.id] ?? s.name}
                                onChange={e => setNames(n => ({ ...n, [s.id]: e.target.value }))}
                                className="font-display text-[1.3rem] bg-transparent outline-none min-w-0 w-40 border-b border-transparent focus:border-[var(--gold)]"
                                style={{ color: 'var(--text-primary)' }}
                                aria-label={t('Сезондун аты')}
                                disabled={legacy}
                            />
                            <span className="text-[0.85rem] italic flex-1" style={{ color: 'var(--text-muted)' }}>{t('{0} апта{1}', weeksIn(s.id), s.lastWeek === null ? t(' · уланууда') : t(' · бүттү'))}</span>
                            {!legacy && (names[s.id] ?? s.name) !== s.name && (
                                <button className="btn btn-ghost" disabled={busy === `rename${s.id}`} onClick={() => run(`rename${s.id}`, async () => { await renameSeason(s.id, names[s.id].trim()); onChanged(); return t('Сезондун аты сакталды.'); })}>
                                    <Save className="w-3.5 h-3.5" />  {t('Сактоо')}
                                </button>
                            )}
                            {!legacy && s.lastWeek !== null && weeksIn(s.id) > 0 && (s.result
                                ? <button className="btn btn-ghost" disabled={busy === `hide${s.id}`} onClick={() => run(`hide${s.id}`, async () => { await hideSeason(s.id); onChanged(); return t('Жылдыздар жамааттан жашырылды.'); })}>{t('Жылдыздарды жашыруу')}</button>
                                : <button className="btn btn-ghost" disabled={busy === `tell${s.id}`} onClick={() => run(`tell${s.id}`, async () => { await announceSeason(s.id, starsOf(seasonView(data, s.id), s, seasonNo(data, s.id))); onChanged(); return t('«{0}» сезонунун жылдыздары жарыяланды.', s.name); })}>{t('Жылдыздарды жарыялоо')}</button>)}
                        </li>
                    ))}
                </ol>
            </section>

            {running && !legacy && weeksIn(running.id) === 0 && last && step !== 'confirm' && (
                <section className="se">
                    <h3 className="font-display">{closed ? t('«{0}» сезону аяктады', closed) : t('«{0}» сезону күтүп турат', running.name)}</h3>
                    <ol className="se-next">
                        <li>{t('«Курам» бөлүмүндө адамдарды жаңы үйлөрүнө которуңуз, ролдорун текшериңиз.')}</li>
                        <li>{t('«Пландар» бөлүмүндө пландарды текшериңиз.')}</li>
                        <li>{t('«Апталар» бөлүмүндө жаңы сезондун 1-аптасын ачыңыз.')}</li>
                    </ol>
                    <button type="button" className="se-undo" disabled={busy === 'undo'} onClick={() => { if (!window.confirm(t('«{0}» сезону кайра ачылсынбы? Жаңы сезон өчүп, ушул убакта кулпуланган апталар ачылат.', last.name))) return; void run('undo', async () => { await undoNewSeason(); setClosed(null); setStep('idle'); onChanged(); return t('«{0}» сезону кайра ачылды.', last.name); }); }}>
                        {busy === 'undo' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Undo2 className="w-4 h-4" />}{t('«{0}» сезонун кайра ачуу', last.name)}
                    </button>
                </section>
            )}
            {running && !legacy && weeksIn(running.id) > 0 && step !== 'confirm' && (
                <section className="se">
                    <h3 className="font-display">{t('«{0}» сезонун аяктоо', running.name)}</h3>
                    <p>{t('{0} апта өттү. Адегенде жыйынтыкты көрөсүз, андан кийин гана ырастайсыз.', weeksIn(running.id))}</p>
                    <button className="btn btn-primary" onClick={() => { setNewName(nextSeasonName(running.name)); setStep('confirm'); }}>{t('Жыйынтыкты көрүү')}</button>
                </section>
            )}
            {check && running && (
                <section className="se">
                    <button type="button" className="se-back" onClick={() => setStep('idle')}><ArrowLeft className="w-4 h-4" />{t('Артка')}</button>
                    {check.emptyTail.length > 0 && (
                        <label className="se-opt"><input type="checkbox" checked={dropEmpty} onChange={e => setDropEmpty(e.target.checked)} />
                            <span><b>{t('Бош аптаны өчүрүү ({0})', check.emptyTail.map(w => t('{0}-апта', w.seasonWeek)).join(', '))}</b><small>{t('Аны эч ким толтурган эмес. Калса, баарына нөл болуп кошулат.')}</small></span></label>
                    )}
                    <label className="se-opt"><input type="checkbox" checked={lock} onChange={e => setLock(e.target.checked)} />
                        <span><b>{t('Апталарды кулпулоо')}</b><small>{t('Капитандар эски сандарды өзгөртө албай калат.')}</small></span></label>
                    <label className="se-opt"><input type="checkbox" checked={tell} onChange={e => setTell(e.target.checked)} />
                        <span><b>{t('Жылдыздарды жамаатка көрсөтүү')}</b><small>{t('Мүчөлөр алдыңкы үчөөнүн аттарын жана өз ордун көрөт.')}</small></span></label>
                    {check.holes.length > 0 && (
                        <div className="se-holes" role="alert">
                            <b>{lock ? t('Толтурулбаган үйлөр нөл алат') : t('Толтурулбаган апталар бар')}</b>
                            <ul>{check.holes.map(h => <li key={h.week.globalWeek}><span className="tabular">{t('{0}-апта', h.week.seasonWeek)}</span>{h.houses.join(', ')}</li>)}</ul>
                            {check.changes && <small>{t('Бул жеңүүчүлөрдү өзгөртөт. Мүмкүн болсо, адегенде толтуртуп алыңыз.')}</small>}
                        </div>
                    )}
                    <SeasonStars r={check.result} final />
                    {!check.result.stars.length && <p>{t('Бул сезондо эсептелген упай жок.')}</p>}
                    <label className="se-name"><span>{t('Жаңы сезондун аты')}</span><input className="font-display" value={newName} onChange={e => setNewName(e.target.value)} /></label>
                    <button className="btn btn-primary se-go" disabled={busy === 'season' || !newName.trim()} onClick={() => run('season', async () => {
                        const name = running.name, id = running.id, result = check.result;
                        // the newest first, so a break in the middle never leaves a gap between the weeks
                        if (dropEmpty) for (const w of [...check.emptyTail].reverse()) await deleteWeek(w.globalWeek);
                        await startNewSeason(newName.trim(), lock);
                        setClosed(name); setStep('done');
                        const told = tell && result.stars.length > 0 ? await announceSeason(id, result).then(() => '', e => ` ${e instanceof Error ? e.message : ''}`) : '';
                        onChanged();
                        return `${t('«{0}» аяктады. «{1}» сезону башталды.', name, newName.trim())}${told}`;
                    })}>
                        {busy === 'season' ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}{t('Сезонду аяктоо')}
                    </button>
                </section>
            )}
        </div>
    );
};

export const RosterTab: React.FC<{ data: DataFile; busy: string | null; run: Run; onChanged: () => void }> = ({ data, busy, run, onChanged }) => {
    const [houses, setHouses] = useState<House[] | null>(null);
    const [settings, setSettings] = useState<SeasonSettings | null>(null);
    const [fromWeek, setFromWeek] = useState<Record<string, number>>({});
    const [members, setMembers] = useState<Member[]>([]);
    const [drafts, setDrafts] = useState<Record<string, Partial<Member>>>({});
    const [houseNames, setHouseNames] = useState<Record<string, string>>({});
    const [newMember, setNewMember] = useState<Record<string, { name: string; role: Role }>>({});
    const [newHouse, setNewHouse] = useState({ name: '', slug: '' });
    const [showLeft, setShowLeft] = useState(false);
    const [fix, setFix] = useState<Record<string, { from?: number; to?: number; houseId?: string; role?: Role }>>({});
    const [openHistory, setOpenHistory] = useState<Record<string, boolean>>({});
    const [q, setQ] = useState('');
    const [onlyHouse, setOnlyHouse] = useState<string | null>(null);
    const [handing, setHanding] = useState<{ house: string; pass: string } | null>(null);

    const reload = async () => {
        const [h, m, st] = await Promise.all([fetchHouses(true), fetchMembers(true, true), fetchSeasonSettings()]);
        setHouses(h); setMembers(m); setSettings(st); setDrafts({}); setHouseNames({}); setFromWeek({});
    };
    useEffect(() => { reload(); }, []);

    const running = runningSeason(data.seasons);
    const seasonWeeks = data.weeks.filter(w => !running || w.seasonId === running.id);
    const newest = seasonWeeks[seasonWeeks.length - 1];
    const weekOptions = [
        ...seasonWeeks.map(w => ({ value: w.globalWeek, seasonWeek: w.seasonWeek, upcoming: false })),
        { value: (newest?.globalWeek ?? 0) + 1, seasonWeek: (newest?.seasonWeek ?? 0) + 1, upcoming: true }
    ];
    const defaultFrom = newest?.globalWeek ?? 1;

    const sortedHouses = useMemo(() => [...(houses ?? [])].sort((a, b) => Number(b.active) - Number(a.active) || a.displayOrder - b.displayOrder), [houses]);
    if (!houses) return <div className="flex items-center justify-center gap-2 py-12" style={{ color: 'var(--text-muted)' }}><Loader2 className="w-5 h-5 animate-spin" />  {t('Жүктөлүүдө…')}</div>;

    const history = rosterHistory(seasonWeeks, members, settings?.roleTargets ?? null);
    const allHistory = rosterHistory(seasonWeeks, members, settings?.roleTargets ?? null, true);
    const newestGlobal = newest?.globalWeek ?? 1;
    const fixValue = (h: (typeof history)[number]) => ({
        from: fix[h.member.id]?.from ?? h.suggestedFrom,
        to: fix[h.member.id]?.to ?? newestGlobal,
        houseId: fix[h.member.id]?.houseId ?? h.member.houseId,
        role: fix[h.member.id]?.role ?? h.member.role
    });
    const fixHistory = (h: (typeof history)[number]) => run(`fix${h.member.id}`, async () => {
        const m = h.member;
        const v = fixValue(h);
        const from = Math.min(v.from, v.to), to = Math.max(v.from, v.to);
        const inRange = h.runs.filter(r => r.toGlobal >= from && r.fromGlobal <= to);
        const houseWrong = inRange.some(r => r.houseId !== v.houseId);
        const roleWrong = inRange.some(r => r.role !== v.role || r.offPlan);
        if (!houseWrong && !roleWrong) return t('{0}: бул апталар буга чейин эле ушундай.', m.name);
        await applyRosterChangeFrom(m.id, from, {
            houseId: houseWrong ? v.houseId : undefined,
            role: roleWrong ? v.role : undefined,
            roleTarget: roleWrong && settings ? settings.roleTargets[v.role] : undefined
        }, to);
        setFix(f => ({ ...f, [m.id]: {} }));
        await reload(); onChanged();
        const label = (g: number) => weekOptions.find(o => o.value === g)?.seasonWeek ?? g;
        return t('{0}: {1}–{2}-апталар → {3} · {4}.', m.name, label(from), label(to), houses.find(x => x.id === v.houseId)?.name ?? '', ROLE_LABEL[v.role].toLowerCase());
    });
    const runText = (r: (typeof history)[number]['runs'][number]) =>
        `${r.from === r.to ? t('{0}-апта', r.from) : t('{0}–{1}-апталар', r.from, r.to)}: ${r.houseName} · ${ROLE_LABEL[r.role].toLowerCase()}`;

    const value = <K extends keyof Member>(m: Member, k: K): Member[K] => (drafts[m.id]?.[k] ?? m[k]) as Member[K];
    const setDraft = (id: string, patch: Partial<Member>) => setDrafts(d => ({ ...d, [id]: { ...d[id], ...patch } }));
    const dirty = (m: Member) => !!drafts[m.id] && Object.entries(drafts[m.id]).some(([k, v]) => (m as unknown as Record<string, unknown>)[k] !== v);
    const left = members.filter(m => !m.active);

    const roleChanged = (m: Member) => !!drafts[m.id]?.role && drafts[m.id]!.role !== m.role;
    const houseChanged = (m: Member) => !!drafts[m.id]?.houseId && drafts[m.id]!.houseId !== m.houseId;
    const nameChanged = (m: Member) => drafts[m.id]?.name !== undefined && drafts[m.id]!.name!.trim() !== m.name;

    const saveMember = (m: Member) => run(`m${m.id}`, async () => {
        const d = drafts[m.id] ?? {};
        const from = fromWeek[m.id] ?? defaultFrom;
        const moving = houseChanged(m), newRole = roleChanged(m);
        await updateMember(m.id, { name: d.name?.trim(), role: d.role, houseId: d.houseId, active: d.active });
        if (m.active && (moving || newRole)) {
            await applyRosterChangeFrom(m.id, from, {
                houseId: moving ? d.houseId : undefined,
                role: newRole ? d.role : undefined,
                roleTarget: newRole && settings ? settings.roleTargets[d.role!] : undefined
            });
        }
        await reload(); onChanged();
        const moved = moving ? ` → ${houses.find(h => h.id === d.houseId)?.name}` : '';
        const since = moving || newRole ? t(' ({0}-аптадан баштап)', weekOptions.find(o => o.value === from)?.seasonWeek ?? from) : '';
        return t('{0} сакталды{1}.', (d.name ?? m.name).trim(), moved + since);
    });

    const weekSelect = (value: number, onChange: (v: number) => void, label: string) => (
        <select value={value} onChange={e => onChange(Number(e.target.value))} className="px-2 py-1 text-[0.88rem]" style={input} aria-label={label}>
            {weekOptions.filter(o => !o.upcoming).map(o => <option key={o.value} value={o.value}>{o.seasonWeek}</option>)}
        </select>
    );
    const rangeEditor = (h: (typeof history)[number]) => {
        const v = fixValue(h);
        const set = (patch: Partial<typeof v>) => setFix(f => ({ ...f, [h.member.id]: { ...f[h.member.id], ...patch } }));
        return (
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[0.85rem]" style={{ color: 'var(--text-secondary)' }}>
                <span>{t('Апталар')}</span>
                {weekSelect(v.from, x => set({ from: x }), t('Биринчи апта'))}
                <span>–</span>
                {weekSelect(v.to, x => set({ to: x }), t('Акыркы апта'))}
                <span>→</span>
                <select value={v.houseId} onChange={e => set({ houseId: e.target.value })} className="px-2 py-1 text-[0.88rem]" style={input} aria-label={t('Үйү')}>
                    {houses.filter(x => x.active || x.id === v.houseId).map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
                </select>
                <select value={v.role} onChange={e => set({ role: e.target.value as Role })} className="px-2 py-1 text-[0.88rem]" style={input} aria-label={t('Ролу')}>
                    {ROLES.map(r => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                </select>
                <button className={`btn ${h.status === 'plan' ? 'btn-primary' : 'btn-ghost'}`} disabled={busy === `fix${h.member.id}`} onClick={() => fixHistory(h)}>
                    {busy === `fix${h.member.id}` ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}{t('Оңдоо')}
                </button>
            </div>
        );
    };
    const timeline = (h: (typeof history)[number]) => (
        <ol className="mt-1.5 text-[0.85rem] space-y-0.5" style={{ color: 'var(--text-secondary)' }}>
            {h.runs.map(r => (
                <li key={r.fromGlobal}>
                    {runText(r)}
                    {r.offPlan && <span style={{ color: 'var(--danger)' }}> — {t('бул ролдун планы эмес')}</span>}
                </li>
            ))}
        </ol>
    );

    const memberRow = (m: Member) => (
        <li key={m.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1.4fr)_8rem_10rem_auto] gap-2 items-center py-2.5" style={{ borderBottom: '1px solid var(--border)' }}>
            <input value={value(m, 'name')} onChange={e => setDraft(m.id, { name: e.target.value })} className="col-span-3 sm:col-span-1 px-2 py-1.5 min-w-0 text-[0.95rem]" style={input} aria-label={t('Аты')} />
            <select value={value(m, 'role')} onChange={e => setDraft(m.id, { role: e.target.value as Role })} className="px-2 py-1.5 text-[0.88rem] min-w-0" style={input} aria-label={t('Ролу')}>
                {ROLES.map(r => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
            </select>
            <select value={value(m, 'houseId')} onChange={e => setDraft(m.id, { houseId: e.target.value })} className="px-2 py-1.5 text-[0.88rem] min-w-0" style={input} aria-label={t('Үйү')}>
                {houses.filter(h => h.active || h.id === m.houseId).map(h => <option key={h.id} value={h.id}>{h.name}</option>)}
            </select>
            <span className="flex gap-1.5 justify-end">
                {m.active && allHistory.some(h => h.member.id === m.id) && (
                    <button className="btn btn-ghost btn-icon" title={t('Апталар боюнча тарыхы')} aria-label={t('Апталар боюнча тарыхы')} aria-expanded={!!openHistory[m.id]} onClick={() => setOpenHistory(o => ({ ...o, [m.id]: !o[m.id] }))}>
                        <History className="w-4 h-4" />
                    </button>
                )}
                {dirty(m) && (
                    <button className="btn btn-primary px-3 sm:px-[1.1rem]" aria-label={t('Сактоо')} disabled={busy === `m${m.id}`} onClick={() => saveMember(m)}>
                        {busy === `m${m.id}` ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : value(m, 'houseId') !== m.houseId ? <ArrowRightLeft className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
                        <span className="hidden sm:inline">{t('Сактоо')}</span>
                    </button>
                )}
                <button
                    className="btn btn-ghost btn-icon"
                    title={m.active ? t('Курамдан чыгаруу (тарыхы сакталат)') : t('Кайра кошуу')}
                    aria-label={m.active ? t('Курамдан чыгаруу') : t('Кайра кошуу')}
                    disabled={busy === `a${m.id}`}
                    onClick={() => run(`a${m.id}`, async () => { await updateMember(m.id, { active: !m.active }); await reload(); onChanged(); return m.active ? t('{0} курамдан чыгарылды (тарыхы сакталды).', m.name) : t('{0} кайра кошулду.', m.name); })}
                >
                    {m.active ? <UserMinus className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
                </button>
            </span>
            {m.active && (houseChanged(m) || roleChanged(m)) && (
                <label className="col-span-3 sm:col-span-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.85rem]" style={{ color: 'var(--text-secondary)' }}>
                    <span>{t('Кайсы аптадан баштап?')}</span>
                    <select value={fromWeek[m.id] ?? defaultFrom} onChange={e => setFromWeek(f => ({ ...f, [m.id]: Number(e.target.value) }))} className="px-2 py-1 text-[0.88rem]" style={input}>
                        {weekOptions.map(o => <option key={o.value} value={o.value}>{o.upcoming ? t('{0}-апта (али ачыла элек)', o.seasonWeek) : t('{0}-апта', o.seasonWeek)}</option>)}
                    </select>
                    <span className="italic" style={{ color: 'var(--text-muted)' }}>{t('Мурунку апталар мурдагыдай калат.')}</span>
                </label>
            )}
            {openHistory[m.id] && (() => {
                const h = allHistory.find(x => x.member.id === m.id);
                return h ? <div className="col-span-3 sm:col-span-4 pb-1">{timeline(h)}{rangeEditor(h)}</div> : null;
            })()}
            {nameChanged(m) && (
                <p className="col-span-3 sm:col-span-4 text-[0.82rem]" style={{ color: 'var(--warning)' }}>
                    {t('Бул жерде атты гана оңдоңуз. Ордуна башка адам келсе, аны «Кошуу» менен кошуп, бул адамды курамдан чыгарыңыз. Болбосо мунун жыйынтыктары жаңы адамга өтүп кетет.')}
                </p>
            )}
        </li>
    );

    return (
        <div className="px-5 sm:px-7 pb-8 space-y-10">
            <p className="text-[0.9rem]" style={{ color: 'var(--text-secondary)' }}>
                
                {t('Адамды башка үйгө которуу же ролун алмаштыруу үчүн аны тандап, кайсы аптадан баштап экенин көрсөтүп, «Сактоо» басыңыз. Мурунку апталары эски үйүндө калат. Кеткен адамды курамдан чыгарсаңыз, тарыхы өчпөйт.')}
            </p>

            <div className="roster-find">
                <label className="roster-search">
                    <Search className="w-4 h-4" aria-hidden="true" />
                    <input value={q} onChange={e => setQ(e.target.value)} placeholder={t('Адамды аты менен издөө')} aria-label={t('Адамды аты менен издөө')} />
                    {q && <button type="button" onClick={() => setQ('')} aria-label={t('Тазалоо')}><X className="w-4 h-4" /></button>}
                </label>
                <div className="chip-row" role="tablist">
                    <button role="tab" aria-selected={!onlyHouse} className={`chip ${!onlyHouse ? 'is-active' : ''}`} onClick={() => setOnlyHouse(null)}>{t('Баары')}<small className="tabular account-chip-n">{members.filter(m => m.active).length}</small></button>
                    {sortedHouses.filter(h => h.active).map(h => (
                        <button key={h.id} role="tab" aria-selected={onlyHouse === h.id} className={`chip ${onlyHouse === h.id ? 'is-active' : ''}`} onClick={() => setOnlyHouse(h.id)}>{h.name}<small className="tabular account-chip-n">{members.filter(m => m.active && m.houseId === h.id).length}</small></button>
                    ))}
                </div>
            </div>

            {history.length > 0 && !q && (
                <section aria-label={t('Бул сезондо үйү же ролу өзгөргөндөр')}>
                    <div className="eyebrow mb-1">{t('Текшерүү')}</div>
                    <h3 className="font-display text-[1.5rem]" style={{ color: 'var(--text-primary)' }}>{t('Бул сезондо үйү же ролу өзгөргөндөр')}</h3>
                    <p className="text-[0.85rem] mt-1 mb-3" style={{ color: 'var(--text-secondary)' }}>
                        {t('Ар бир апта кайсы үйдө жана кайсы ролдо сакталганы. Оңдоо үчүн биринчи жана акыркы аптаны, үйдү жана ролду тандап, «Оңдоо» басыңыз. Башка апталар ошол бойдон калат. Рол өзгөрсө, жаңы ролдун планы коюлат. Адамдын апталарын анын сабындагы саат белгиси ачат.')}
                    </p>
                    <ul>
                        {history.map(h => (
                            <li key={h.member.id} className="py-3" style={{ borderTop: '1px solid var(--border)' }}>
                                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                                    <span className="font-bold" style={{ color: 'var(--text-primary)' }}>{h.member.name}</span>
                                    <span className="text-[0.82rem]" style={{ color: 'var(--text-muted)' }}>{t('азыр: {0} · {1}', houses.find(x => x.id === h.member.houseId)?.name ?? '—', ROLE_LABEL[h.member.role].toLowerCase())}</span>
                                    <span className="text-[0.82rem]" style={{ color: h.status === 'plan' ? 'var(--danger)' : h.status === 'move' ? 'var(--text-muted)' : 'var(--success)' }}>
                                        {h.status === 'plan' ? t('пландары оңдолушу керек') : h.status === 'move' ? t('которуу кийинки аптадан башталса, туура') : t('туура келет')}
                                    </span>
                                </div>
                                {timeline(h)}
                                {rangeEditor(h)}
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            {sortedHouses.filter(h => !onlyHouse || h.id === onlyHouse).map(h => {
                const needle = q.trim().toLowerCase();
                const people = members.filter(m => m.houseId === h.id && m.active && (!needle || m.name.toLowerCase().includes(needle))).sort((a, b) => a.displayOrder - b.displayOrder);
                if (needle && people.length === 0) return null;
                const nm = newMember[h.id] ?? { name: '', role: 'member' as Role };
                const hn = houseNames[h.id] ?? h.name;
                return (
                    <section key={h.id} style={{ opacity: h.active ? 1 : 0.6 }}>
                        <div className="flex flex-wrap items-center gap-3 mb-2">
                            <input value={hn} onChange={e => setHouseNames(n => ({ ...n, [h.id]: e.target.value }))} className="font-display text-[1.5rem] bg-transparent outline-none min-w-0 flex-1 border-b border-transparent focus:border-[var(--gold)]" style={{ color: 'var(--text-primary)' }} aria-label={t('Үйдүн аты')} />
                            {hn !== h.name && <button className="btn btn-primary" onClick={() => run(`h${h.id}`, async () => { await updateHouse(h.id, { name: hn.trim() }); await reload(); onChanged(); return t('Үйдүн аты сакталды.'); })}><Save className="w-3.5 h-3.5" />  {t('Сактоо')}</button>}
                            <button className="btn btn-ghost" onClick={() => run(`ha${h.id}`, async () => { await updateHouse(h.id, { active: !h.active }); await reload(); onChanged(); return h.active ? t('{0} жабылды (архивде калат).', h.name) : t('{0} кайра ачылды.', h.name); })}>
                                {h.active ? t('Үйдү жабуу') : t('Кайра ачуу')}
                            </button>
                        </div>
                        <div className="eyebrow mb-1">{t('{0} адам', people.length)}</div>
                        <ul>{people.map(memberRow)}</ul>
                        {h.active && (
                            <div className="hand-over">
                                {handing?.house !== h.id ? (
                                    <button type="button" className="hand-over-open" onClick={() => setHanding({ house: h.id, pass: '' })}>
                                        <KeyRound className="w-3.5 h-3.5" strokeWidth={1.6} />{t('Жаңы капитанга берүү')}
                                    </button>
                                ) : (
                                    <div className="hand-over-form">
                                        <p>{t('{0} үйүнүн логинине жаңы сыр сөз коюлат. Мурунку капитан бардык түзмөктөн чыгат, логин кайра үйдүн өз дареги болот. Жаңы сыр сөздү жаңы капитанга бериңиз.', h.name)}</p>
                                        <input type="text" autoComplete="new-password" minLength={8} value={handing.pass} onChange={e => setHanding({ house: h.id, pass: e.target.value })} placeholder={t('Жаңы сыр сөз (эң аз 8 белги)')} aria-label={t('Жаңы сыр сөз')} style={input} />
                                        <div className="flex flex-wrap gap-2">
                                            <button className="btn btn-primary" disabled={handing.pass.trim().length < 8 || busy === `ho${h.id}`} onClick={() => run(`ho${h.id}`, async () => {
                                                const pass = handing.pass.trim();
                                                await handOverHouse(h.id, pass);
                                                setHanding(null);
                                                return t('{0}: логин жаңы капитанга берилди. Кирүү: «{0}» жана жаңы сыр сөз.', h.name);
                                            })}>{t('Сыр сөздү коюу')}</button>
                                            <button className="btn btn-ghost" onClick={() => setHanding(null)}>{t('Жок')}</button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                        {h.active && (
                            <div className="flex flex-wrap gap-2 mt-3">
                                <input placeholder={t('Жаңы адамдын аты')} value={nm.name} onChange={e => setNewMember(n => ({ ...n, [h.id]: { ...nm, name: e.target.value } }))} className="px-2 py-1.5 flex-1 min-w-[10rem] text-[0.95rem]" style={input} />
                                <select value={nm.role} onChange={e => setNewMember(n => ({ ...n, [h.id]: { ...nm, role: e.target.value as Role } }))} className="px-2 py-1.5 text-[0.88rem]" style={input} aria-label={t('Ролу')}>
                                    {ROLES.map(r => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                                </select>
                                <button className="btn btn-ghost" disabled={!nm.name.trim() || busy === `n${h.id}`} onClick={() => run(`n${h.id}`, async () => {
                                    await addMember(h.id, nm.name.trim(), nm.role, people.length + 1);
                                    setNewMember(n => ({ ...n, [h.id]: { name: '', role: 'member' } }));
                                    await reload(); onChanged();
                                    return t('{0} {1} үйүнө кошулду.', nm.name.trim(), h.name);
                                })}><Plus className="w-3.5 h-3.5" />  {t('Кошуу')}</button>
                            </div>
                        )}
                    </section>
                );
            })}

            {left.length > 0 && (
                <section>
                    <button className="eyebrow" onClick={() => setShowLeft(v => !v)}>{t('{0}Курамдан чыккандар ({1})', showLeft ? '− ' : '+ ', left.length)}</button>
                    {showLeft && <ul className="mt-2">{left.map(memberRow)}</ul>}
                </section>
            )}

            <section className="card card-pad space-y-3">
                <div className="eyebrow">{t('Жаңы үй')}</div>
                <div className="flex flex-wrap gap-2">
                    <input placeholder={t('Аты (мис. Mester)')} value={newHouse.name} onChange={e => setNewHouse(v => ({ ...v, name: e.target.value }))} className="px-2 py-1.5 flex-1 min-w-[10rem]" style={input} />
                    <input placeholder={t('Логин (латынча, мис. mester)')} value={newHouse.slug} onChange={e => setNewHouse(v => ({ ...v, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') }))} className="px-2 py-1.5 flex-1 min-w-[10rem]" style={input} />
                    <button className="btn btn-ghost" disabled={!newHouse.name.trim() || !newHouse.slug || busy === 'newhouse'} onClick={() => run('newhouse', async () => {
                        await addHouse(newHouse.name.trim(), newHouse.slug, houses.length + 1);
                        setNewHouse({ name: '', slug: '' });
                        await reload(); onChanged();
                        return t('Үй кошулду. Капитаны кириши үчүн бул үйгө кирүү аккаунтун scripts/create-auth-users.js аркылуу түзүңүз.');
                    })}><Plus className="w-3.5 h-3.5" />  {t('Үй кошуу')}</button>
                </div>
                <p className="text-[0.8rem] italic" style={{ color: 'var(--text-muted)' }}>{t('Жаңы үйдүн капитаны кириши үчүн анын сыр сөзү (аккаунту) өзүнчө түзүлөт: scripts/create-auth-users.js.')}</p>
            </section>
        </div>
    );
};
