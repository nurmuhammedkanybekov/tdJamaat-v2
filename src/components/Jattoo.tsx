// Жаттоо (memorization): the captain's sheet for writing down what people
// recited, and the sections that show it — on a profile, a house page, the
// community page and the awards. No points; badges only.
import React, { useMemo, useState } from 'react';
import { Check, Loader2, Lock, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { DataFile } from '../types';
import { Sheet, SectionHeader } from './ui';
import { addJattooGoal, addJattooRecord, deleteJattooGoal, deleteJattooRecord, updateJattooRecord } from '../services/dataService';
import type { JattooCategory, JattooGoal, JattooRecord } from '../utils/jattoo';
import { CATEGORIES, CATEGORY_LABEL, goalProgress, summarize, unitLabel } from '../utils/jattoo';
import { journeyOf, type Seal } from '../utils/planGame';
import { BadgeMedal, PlanEmblemArt } from './BadgeMedal';
import { TIER_LABEL } from '../utils/badges';
import { SURAHS, surah as surahOf } from '../utils/quranMeta';
import { isoDay } from '../utils/weekDates';
import { Avatar } from './Avatar';
import { KindIcon, KindTag } from './PlanKind';
import { kindLabel, kindOfGoal, kindUnit } from '../utils/planKind';
import type { PlanKind } from '../utils/planKind';
import { PLAN_STATE } from '../utils/planState';
import { planView } from '../utils/plans';
import type { PlanView } from '../utils/plans';
import { t } from '../i18n';

const today = () => isoDay(new Date(Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate())));
const field: React.CSSProperties = { backgroundColor: 'var(--surface)', border: '1px solid var(--border-strong)', borderRadius: 'var(--radius-sm)', color: 'var(--text-primary)' };
const STATUS: Record<string, { label: string; color: string }> = {
    done: { label: t('Аткарылды'), color: 'var(--success)' },
    ontrack: { label: t('Убагында'), color: 'var(--gold)' },
    behind: { label: t('Артта калып жатат'), color: 'var(--danger)' },
    overdue: { label: t('Мөөнөтү өттү'), color: 'var(--danger)' },
    open: { label: t('Мөөнөтсүз'), color: 'var(--text-muted)' }
};
const dateLabel = (iso: string) => { const [y, m, d] = iso.split('-'); return `${+d}.${m}.${y}`; };

/** Everyone's name by id, from every week (people who left keep theirs). */
const namesOf = (data: DataFile) => {
    const m = new Map<string, string>();
    data.weeks.forEach(w => w.teams.forEach(team => team.members.forEach(x => m.set(x.id, x.name))));
    return m;
};

const summaryLine = (records: JattooRecord[]) => {
    const s = summarize(records);
    const parts: string[] = [];
    if (s.ayahs) parts.push(unitLabel('quran', s.ayahs));
    if (s.surahsComplete.length) parts.push(t('{0} толук сүрө', s.surahsComplete.length));
    (['hadith', 'dua', 'zikr', 'names', 'other'] as const).forEach(c => { if (s.counts[c]) parts.push(unitLabel(c, s.counts[c])); });
    return parts.join(' · ');
};

// ---------------------------------------------------------------- the form
const RecordForm: React.FC<{ memberId: string; mode: 'record' | 'goal'; onSaved: () => void }> = ({ memberId, mode, onSaved }) => {
    const [category, setCategory] = useState<JattooCategory>('quran');
    const [surahN, setSurahN] = useState(67);
    const [from, setFrom] = useState(1);
    const [to, setTo] = useState(10);
    const [title, setTitle] = useState('');
    const [amount, setAmount] = useState(1);
    const [date, setDate] = useState(today());
    const [due, setDue] = useState('');
    const [note, setNote] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [saved, setSaved] = useState(false);
    const s = surahOf(surahN)!;
    const rangeOk = category !== 'quran' || (from >= 1 && to >= from && to <= s.ayahs);
    const ok = rangeOk && (category === 'quran' || title.trim().length > 0) && amount >= 1;

    const save = async () => {
        setBusy(true); setError(null);
        try {
            const base = { memberId, category, title: category === 'quran' ? s.name : title, surah: category === 'quran' ? surahN : null, ayahFrom: category === 'quran' ? from : null, ayahTo: category === 'quran' ? to : null, note };
            if (mode === 'record') await addJattooRecord({ ...base, amount: category === 'quran' ? to - from + 1 : amount, recitedOn: date });
            else await addJattooGoal({ ...base, target: category === 'quran' ? to - from + 1 : amount, dueDate: due || null });
            setSaved(true); setTitle(''); setNote(''); onSaved();
        } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
        finally { setBusy(false); }
    };

    return (
        <div className="space-y-4">
            <div className="jattoo-kinds" role="radiogroup" aria-label={t('Түрү')}>
                {CATEGORIES.map(c => <button key={c} type="button" role="radio" aria-checked={category === c} onClick={() => { setCategory(c); setSaved(false); }} data-on={category === c || undefined}>{CATEGORY_LABEL[c]}</button>)}
            </div>
            {category === 'quran' ? (
                <div className="grid grid-cols-[1fr_auto_auto] gap-2 items-end">
                    <label className="min-w-0">
                        <span className="eyebrow block mb-1.5">{t('Сүрө')}</span>
                        <select value={surahN} onChange={e => { const n = Number(e.target.value); setSurahN(n); setFrom(1); setTo(surahOf(n)!.ayahs); setSaved(false); }} className="w-full px-2.5 py-2.5 text-[0.95rem]" style={field}>
                            {SURAHS.map(([name, , ayahs], i) => <option key={i} value={i + 1}>{`${i + 1}. ${name} (${ayahs})`}</option>)}
                        </select>
                    </label>
                    <label><span className="eyebrow block mb-1.5">{t('Аяттан')}</span>
                        <input type="number" inputMode="numeric" min={1} max={s.ayahs} value={from} onChange={e => { setFrom(Number(e.target.value)); setSaved(false); }} className="w-[4.6rem] px-2.5 py-2.5 text-[0.95rem] tabular" style={field} /></label>
                    <label><span className="eyebrow block mb-1.5">{t('Аятка')}</span>
                        <input type="number" inputMode="numeric" min={1} max={s.ayahs} value={to} onChange={e => { setTo(Number(e.target.value)); setSaved(false); }} className="w-[4.6rem] px-2.5 py-2.5 text-[0.95rem] tabular" style={field} /></label>
                    <div className="col-span-3 flex items-center justify-between gap-3 text-[0.85rem]" style={{ color: rangeOk ? 'var(--text-muted)' : 'var(--danger)' }}>
                        <span dir="rtl" lang="ar" className="text-[1.15rem]" style={{ color: 'var(--text-secondary)' }}>{s.ar}</span>
                        <span>{rangeOk ? unitLabel('quran', to - from + 1) : t('Аяттар 1ден {0}ге чейин', s.ayahs)}</span>
                        <button type="button" className="underline-offset-4 hover:underline" style={{ color: 'var(--gold)' }} onClick={() => { setFrom(1); setTo(s.ayahs); setSaved(false); }}>{t('Бүт сүрө')}</button>
                    </div>
                </div>
            ) : (
                <div className="grid grid-cols-[1fr_auto] gap-2 items-end">
                    <label className="min-w-0"><span className="eyebrow block mb-1.5">{t('Эмне жатталды')}</span>
                        <input value={title} onChange={e => { setTitle(e.target.value); setSaved(false); }} maxLength={160} placeholder={category === 'hadith' ? t('мис. Нававинин 40 хадиси: 12-хадис') : category === 'dua' ? t('мис. Таң эртеңки дуба') : ''} className="w-full px-3 py-2.5 text-[0.95rem]" style={field} /></label>
                    <label><span className="eyebrow block mb-1.5">{t('Канча')}</span>
                        <input type="number" inputMode="numeric" min={1} value={amount} onChange={e => { setAmount(Number(e.target.value)); setSaved(false); }} className="w-[4.6rem] px-2.5 py-2.5 text-[0.95rem] tabular" style={field} /></label>
                </div>
            )}
            <div className="jattoo-step pt-3"><span>3</span>{mode === 'record' ? t('Качан жана сактоо') : t('Мөөнөт жана сактоо')}</div>
            <div className="flex flex-wrap items-end gap-2">
                {mode === 'record'
                    ? <label><span className="eyebrow block mb-1.5">{t('Качан айтып берди')}</span><input type="date" value={date} max={today()} onChange={e => setDate(e.target.value)} className="px-2.5 py-2 text-[0.95rem]" style={{ ...field, colorScheme: 'light dark' }} /></label>
                    : <label><span className="eyebrow block mb-1.5">{t('Мөөнөтү (милдеттүү эмес)')}</span><input type="date" value={due} min={today()} onChange={e => setDue(e.target.value)} className="px-2.5 py-2 text-[0.95rem]" style={{ ...field, colorScheme: 'light dark' }} /></label>}
                {mode === 'record' && <input value={note} onChange={e => setNote(e.target.value)} maxLength={300} placeholder={t('Эскертүү (милдеттүү эмес)')} className="flex-1 min-w-[10rem] px-3 py-2 text-[0.95rem]" style={field} />}
                <button type="button" className="btn btn-primary" disabled={!ok || busy} onClick={save}>
                    {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : saved ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                    {saved ? t('Сакталды') : mode === 'record' ? t('Жазуу') : t('План коюу')}
                </button>
            </div>
            {error && <p role="alert" className="text-[0.85rem] px-3 py-2" style={{ borderLeft: '2px solid var(--danger)', color: 'var(--danger)' }}>{error}</p>}
        </div>
    );
};

// ---------------------------------------------------------------- goals list
export const GoalList: React.FC<{ goals: JattooGoal[]; records: JattooRecord[]; onDelete?: (id: number) => void }> = ({ goals, records, onDelete }) => (
    <ul>
        {goals.map((g, i) => {
            const p = goalProgress(g, records, today());
            const st = STATUS[p.status];
            return (
                <li key={g.id} className="py-3" style={{ borderTop: i ? '1px solid var(--border)' : undefined }}>
                    <div className="flex items-baseline justify-between gap-3">
                        <span className="min-w-0">
                            <span className="font-display text-[1.15rem]" style={{ color: 'var(--text-primary)' }}>{g.category === 'quran' && g.surah ? `${g.title} ${g.ayahFrom}–${g.ayahTo}` : g.title}</span>
                            <span className="text-[0.78rem] ml-2" style={{ color: 'var(--text-muted)' }}>{CATEGORY_LABEL[g.category]}{g.dueDate ? ` · ${t('{0} чейин', dateLabel(g.dueDate))}` : ''}</span>
                        </span>
                        <span className="flex items-center gap-3 flex-shrink-0">
                            <span className="text-[0.8rem]" style={{ color: st.color }}>{st.label}</span>
                            {onDelete && <button type="button" onClick={() => { if (window.confirm(t('Бул планды өчүрөсүзбү?'))) onDelete(g.id); }} aria-label={t('Өчүрүү')} className="transition-colors hover:text-[var(--danger)]" style={{ color: 'var(--text-muted)' }}><Trash2 className="w-3.5 h-3.5" /></button>}
                        </span>
                    </div>
                    <div className="flex items-center gap-3 mt-2">
                        <span className="flex-1 h-[3px]" style={{ backgroundColor: 'var(--border)' }}><span className="block h-full" style={{ width: `${p.pct}%`, backgroundColor: st.color }} /></span>
                        <span className="text-[0.82rem] tabular" style={{ color: 'var(--text-secondary)' }}>{p.done} / {p.target}</span>
                    </div>
                    {p.perWeek !== null && p.status !== 'done' && <div className="text-[0.76rem] mt-1 italic" style={{ color: 'var(--text-muted)' }}>{t('Мөөнөткө жетүү үчүн жумасына ~{0}', unitLabel(g.category, p.perWeek))}</div>}
                </li>
            );
        })}
    </ul>
);

/** A note corrected in place: the ayahs (or what and how much) and the day. */
const RecordEdit: React.FC<{ r: JattooRecord; onSave: (patch: Parameters<typeof updateJattooRecord>[1]) => Promise<void>; onCancel: () => void }> = ({ r, onSave, onCancel }) => {
    const quran = r.category === 'quran';
    const [surahN, setSurahN] = useState(r.surah ?? 1);
    const s = surahOf(surahN)!;
    const [from, setFrom] = useState(r.ayahFrom ?? 1);
    const [to, setTo] = useState(r.ayahTo ?? 1);
    const [title, setTitle] = useState(r.title);
    const [amount, setAmount] = useState(r.amount);
    const [day, setDay] = useState(r.recitedOn.slice(0, 10));
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState('');
    const ok = quran ? from >= 1 && to >= from && to <= s.ayahs : title.trim().length > 0 && amount > 0;
    const save = async () => {
        setBusy(true); setErr('');
        try { await onSave(quran ? { title: s.name, surah: surahN, ayahFrom: from, ayahTo: to, recitedOn: day } : { title, amount, recitedOn: day }); }
        catch (e) { setErr(e instanceof Error ? e.message : String(e)); setBusy(false); }
    };
    const num = (v: number, set: (n: number) => void, max?: number) => <input type="number" inputMode="numeric" min={1} max={max} value={v} onChange={e => set(Number(e.target.value))} className="w-[4.8rem] px-2.5 py-2 tabular" style={field} />;
    return (
        <div className="jattoo-edit">
            {quran ? <>
                <label className="flex-1 min-w-[11rem]">{t('Сүрө')}<select value={surahN} onChange={e => { const n = Number(e.target.value); setSurahN(n); setFrom(1); setTo(Math.min(to, surahOf(n)!.ayahs)); }} className="w-full px-2.5 py-2" style={field}>{SURAHS.map(([name, , ayahs], i) => <option key={i} value={i + 1}>{`${i + 1}. ${name} (${ayahs})`}</option>)}</select></label>
                <label>{t('Аяттан')}{num(from, setFrom, s.ayahs)}</label>
                <label>{t('Аятка')}{num(to, setTo, s.ayahs)}</label>
            </> : <>
                <label className="flex-1 min-w-[11rem]">{t('Эмне')}<input value={title} onChange={e => setTitle(e.target.value)} maxLength={160} className="w-full px-3 py-2" style={field} /></label>
                <label>{t('Канча')}{num(amount, setAmount)}</label>
            </>}
            <label>{t('Качан')}<input type="date" value={day} max={today()} onChange={e => setDay(e.target.value)} className="px-2.5 py-2" style={{ ...field, colorScheme: 'light dark' }} /></label>
            <span className="flex items-center gap-2">
                <button type="button" className="btn btn-primary" disabled={busy || !ok} onClick={save}>{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}{t('Сактоо')}</button>
                <button type="button" className="btn btn-ghost btn-icon" onClick={onCancel} aria-label={t('Жабуу')}><X className="w-4 h-4" /></button>
            </span>
            {err && <p role="alert" className="basis-full text-[0.82rem]" style={{ color: 'var(--danger)' }}>{/policy|permission/i.test(err) ? t('Бул үчүн админ supabase/own-records-2026-12.sql файлын иштетиши керек.') : err}</p>}
        </div>
    );
};

/** Who may change a note: anyone given `canEdit` for it (the captain and the
 *  admin: any note; a member: any of their own; a changed heard note goes back to the captain). */
const RecordList: React.FC<{ records: JattooRecord[]; onDelete?: (id: number) => void; onSave?: (id: number, patch: Parameters<typeof updateJattooRecord>[1]) => Promise<void>; canEdit?: (r: JattooRecord) => boolean; limit?: number }> = ({ records, onDelete, onSave, canEdit = () => true, limit }) => {
    const [editing, setEditing] = useState<number | null>(null);
    const list = [...records].sort((a, b) => (b.recitedOn > a.recitedOn ? 1 : b.recitedOn < a.recitedOn ? -1 : b.id - a.id)).slice(0, limit);
    return (
        <ol>
            {list.map((r, i) => {
                const mine = canEdit(r);
                return (
                    <li key={r.id} className="py-2.5" style={{ borderTop: i ? '1px solid var(--border)' : undefined }}>
                        <div className="flex items-center justify-between gap-3">
                            <KindIcon kind={r.category} size="sm" />
                            <span className="min-w-0 flex-1">
                                <span className="text-[0.95rem]" style={{ color: 'var(--text-primary)' }}>{r.category === 'quran' ? `${r.title} ${r.ayahFrom}–${r.ayahTo}` : r.title}</span>
                                <span className="text-[0.78rem] ml-2" style={{ color: 'var(--text-muted)' }}>{unitLabel(r.category, r.amount)}{r.note ? ` · ${r.note}` : ''}</span>
                                {r.verified === false && <span className="text-[0.74rem] ml-2" style={{ color: 'var(--gold)' }}>{t('угула элек')}</span>}
                            </span>
                            <span className="flex items-center gap-3 flex-shrink-0">
                                <span className="text-[0.78rem] tabular" style={{ color: 'var(--text-muted)' }}>{dateLabel(r.recitedOn)}</span>
                                {onSave && mine && <button type="button" onClick={() => setEditing(editing === r.id ? null : r.id)} aria-label={t('Өзгөртүү')} className="transition-colors hover:text-[var(--gold)]" style={{ color: editing === r.id ? 'var(--gold)' : 'var(--text-muted)' }}><Pencil className="w-3.5 h-3.5" /></button>}
                                {(onSave || onDelete) && !mine && <span title={t('Капитан уккан жазууну капитан же админ гана оңдойт.')} aria-label={t('Капитан уккан жазууну капитан же админ гана оңдойт.')} style={{ color: 'var(--text-muted)' }}><Lock className="w-3.5 h-3.5" /></span>}
                                {onDelete && mine && <button type="button" onClick={() => { if (window.confirm(t('Бул жазууну өчүрөсүзбү?'))) onDelete(r.id); }} aria-label={t('Өчүрүү')} className="transition-colors hover:text-[var(--danger)]" style={{ color: 'var(--text-muted)' }}><Trash2 className="w-3.5 h-3.5" /></button>}
                            </span>
                        </div>
                        {editing === r.id && onSave && <RecordEdit r={r} onCancel={() => setEditing(null)} onSave={async p => { await onSave(r.id, p); setEditing(null); }} />}
                    </li>
                );
            })}
        </ol>
    );
};

// ---------------------------------------------------------------- the sheet
export const JattooSheet: React.FC<{
    data: DataFile;
    /** The captain's house; null for the admin (every house). */
    houseId: string | null;
    onChanged: () => Promise<void> | void;
    onClose: () => void;
}> = ({ data, houseId, onChanged, onClose }) => {
    const latest = data.weeks[data.weeks.length - 1];
    const houses = latest ? latest.teams.filter(team => !houseId || team.id === houseId) : [];
    const [house, setHouse] = useState(houses[0]?.id ?? '');
    const people = houses.find(h => h.id === house)?.members ?? [];
    const [memberId, setMemberId] = useState(people[0]?.id ?? '');
    const [mode, setMode] = useState<'record' | 'goal'>('record');
    const [error, setError] = useState<string | null>(null);
    const records = (data.jattoo?.records ?? []).filter(r => r.memberId === memberId);
    const goals = (data.jattoo?.goals ?? []).filter(g => g.memberId === memberId);
    const remove = async (fn: () => Promise<void>) => { setError(null); try { await fn(); await onChanged(); } catch (e) { setError(e instanceof Error ? e.message : String(e)); } };

    return (
        <Sheet title={t('Жаттоо')} onClose={onClose} width="44rem">
            <div className="px-5 sm:px-7 py-5 space-y-6">
                <p className="text-[0.9rem]" style={{ color: 'var(--text-muted)' }}>{t('Адам жаттаганын окуп бергенде, ушул жерге жазыңыз. Упай берилбейт, бирок профилинде жана үйдүн бетинде көрүнөт.')}</p>
                {houses.length > 1 && (
                    <div className="flex flex-wrap gap-1" role="tablist" aria-label={t('Үй')}>
                        {houses.map(h => <button key={h.id} role="tab" aria-selected={house === h.id} onClick={() => { setHouse(h.id); setMemberId(h.members[0]?.id ?? ''); }} className={`chip ${house === h.id ? 'is-active' : ''}`}>{h.name}</button>)}
                    </div>
                )}
                <div>
                    <div className="jattoo-step"><span>1</span>{t('Ким айтып берди')}</div>
                    {/* The house as a row of faces: easier to find someone than in a list of names. */}
                    <div className="jattoo-roster">
                        {people.map(p => {
                            const has = (data.jattoo?.records ?? []).some(r => r.memberId === p.id);
                            return (
                                <button key={p.id} type="button" onClick={() => setMemberId(p.id)} aria-pressed={memberId === p.id} className="jattoo-face" data-on={memberId === p.id || undefined}>
                                    <span className="relative"><Avatar name={p.name} role={p.role} photoUrl={p.photoUrl} size="md" />{has && <i className="jattoo-has" title={t('Жаттаганы бар')} />}</span>
                                    <span className="jattoo-face-n">{p.name}</span>
                                </button>
                            );
                        })}
                    </div>
                    {memberId && <div className="text-[0.88rem] mt-3 italic" style={{ color: 'var(--text-secondary)' }}>{summaryLine(records) || t('Азырынча жазуу жок.')}</div>}
                </div>

                {memberId && (
                    <section className="pt-5" style={{ borderTop: '1px solid var(--border)' }}>
                        <div className="jattoo-step"><span>2</span>{t('Эмнени')}</div>
                        <div className="flex gap-6 mb-4" role="tablist">
                            {(['record', 'goal'] as const).map(m => <button key={m} role="tab" aria-selected={mode === m} onClick={() => setMode(m)} className="jattoo-tab" data-on={mode === m || undefined}>{m === 'record' ? t('Жатталды') : t('План')}</button>)}
                        </div>
                        <RecordForm key={`${memberId}-${mode}`} memberId={memberId} mode={mode} onSaved={() => onChanged()} />
                    </section>
                )}
                {error && <p role="alert" className="text-[0.85rem] px-3 py-2" style={{ borderLeft: '2px solid var(--danger)', color: 'var(--danger)' }}>{error}</p>}
                {goals.length > 0 && (
                    <section>
                        <div className="eyebrow mb-1" style={{ color: 'var(--gold)' }}>{t('Пландар')}</div>
                        <GoalList goals={goals} records={records} onDelete={id => remove(() => deleteJattooGoal(id))} />
                    </section>
                )}
                {records.length > 0 && (
                    <section>
                        <div className="eyebrow mb-1" style={{ color: 'var(--gold)' }}>{t('Жазуулар')}</div>
                        <RecordList records={records} onDelete={id => remove(() => deleteJattooRecord(id))} onSave={async (id, p) => { await updateJattooRecord(id, p); await onChanged(); }} />
                    </section>
                )}
            </div>
        </Sheet>
    );
};

// ---------------------------------------------------------------- display
/** The plan seals this person has opened, as small struck medals (the same
 *  set and drawing as on My plans). */
const BadgeRow: React.FC<{ data: DataFile; memberId: string }> = ({ data, memberId }) => {
    const seals = useMemo(() => journeyOf(data.jattoo, memberId, today()).seals.filter(x => x.open), [data.jattoo, memberId]);
    if (!seals.length) return null;
    return (
        <ul className="mem-medals">
            {seals.map(x => (
                <li key={x.id} title={`${x.name()} — ${x.rule()}`}>
                    <BadgeMedal icon="star" tier={x.tier} size={64} label={x.name()} under={TIER_LABEL[x.tier]} ornate emblem={<PlanEmblemArt kind={x.emblem} n={x.emblem === 'khatm' || x.need <= 1 ? undefined : String(x.need)} />} />
                    <small>{x.name()}</small>
                </li>
            ))}
        </ul>
    );
};

/** Profile: what this person has memorized. */
export const JattooProfile: React.FC<{
    data: DataFile; memberId: string; hideGoals?: boolean;
    /** One's own page: every note (heard or not), each to be corrected or taken back. */
    manage?: { staff: boolean; onChanged: () => void };
}> = ({ data, memberId, hideGoals, manage }) => {
    // Only what a captain has heard counts as memorized.
    const records = (data.jattoo?.records ?? []).filter(r => r.memberId === memberId && r.verified !== false);
    const notes = (data.jattoo?.records ?? []).filter(r => r.memberId === memberId);
    const log = (data.jattoo?.log ?? []).filter(e => e.memberId === memberId);
    const [err, setErr] = useState('');
    const act = async (fn: () => Promise<void>) => { setErr(''); try { await fn(); manage?.onChanged(); } catch (e) { const m = e instanceof Error ? e.message : String(e); setErr(/policy|permission/i.test(m) ? t('Бул үчүн админ supabase/own-records-2026-12.sql файлын иштетиши керек.') : m); throw e; } };
    const goals = hideGoals ? [] : (data.jattoo?.goals ?? []).filter(g => g.memberId === memberId);
    // Plans the way the plans page sees them: a book in pages, the Quran in ayahs.
    const views = goals.map(g => planView(g, data.jattoo?.records ?? [], data.jattoo?.log ?? [], today()))
        .filter(v => v.state !== 'dropped').sort((a, b) => Number(a.state === 'done') - Number(b.state === 'done'));
    if (!data.jattoo || (!records.length && !goals.length && !log.length && !(manage && notes.length))) return null;
    const s = summarize(records);
    const pages = (track: 'reading' | 'book') => log.filter(e => e.track === track).reduce((a, e) => a + e.amount, 0);
    // What this person has: one tile per kind, in the kind's colour.
    const tiles: Array<{ kind: PlanKind; n: number }> = [
        { kind: 'quran' as PlanKind, n: s.ayahs },
        ...(['hadith', 'dua', 'zikr', 'names', 'other'] as const).map(c => ({ kind: c as PlanKind, n: s.counts[c] })),
        { kind: 'reading' as PlanKind, n: pages('reading') },
        { kind: 'book' as PlanKind, n: pages('book') }
    ].filter(x => x.n > 0);
    return (
        <section className="mem">
            <div className="flex items-baseline justify-between gap-3">
                <h3 className="font-display text-[1.6rem]" style={{ color: 'var(--text-primary)' }}>{hideGoals ? t('Жатталганы') : t('Жаттоо жана окуу')}</h3>
                <span className="text-[0.8rem]" style={{ color: 'var(--text-muted)' }}>{s.lastDate ? t('акыркысы {0}', dateLabel(s.lastDate)) : ''}</span>
            </div>
            {tiles.length > 0 && (
                <div className="mem-tiles">
                    {tiles.map(x => (
                        <div key={x.kind} className="mem-tile" data-kind={x.kind}>
                            <KindIcon kind={x.kind} size="sm" />
                            <b className="font-display tabular">{x.n}<span>{kindUnit(x.kind, x.n).replace(/^\S+/, '')}</span></b>
                            <small>{kindLabel(x.kind)}</small>
                        </div>
                    ))}
                </div>
            )}
            {s.surahsComplete.length > 0 && <p className="text-[0.88rem] mt-3" style={{ color: 'var(--text-secondary)' }}>{t('Толук жатталган сүрөлөр: {0}', s.surahsComplete.map(n => surahOf(n)!.name).join(', '))}</p>}
            {!hideGoals && <BadgeRow data={data} memberId={memberId} />}
            {views.length > 0 && (
                <div className="mt-7">
                    <div className="eyebrow mb-1" style={{ color: 'var(--gold)' }}>{t('Пландар')}</div>
                    <ul className="mem-plans">{views.map(v => <MemPlan key={v.plan.id} v={v} />)}</ul>
                </div>
            )}
            {!manage && records.length > 0 && <div className="mt-7"><div className="eyebrow mb-1" style={{ color: 'var(--gold)' }}>{t('Акыркы жазуулар')}</div><RecordList records={records} limit={5} /></div>}
            {manage && notes.length > 0 && (
                <div className="mt-7">
                    <div className="eyebrow mb-1" style={{ color: 'var(--gold)' }}>{t('Жазуулар')}</div>
                    <RecordList records={notes}
                        onSave={async (id, p) => {
                            // A member changing a note the captain heard: it goes back to be heard again.
                            const r = notes.find(x => x.id === id);
                            if (!manage.staff && r && r.verified !== false && !window.confirm(t('Капитан уккан жазуу өзгөрсө, ал кайра «угула элек» болот, капитан дагы бир жолу угат. Өзгөртөсүзбү?'))) return;
                            await act(() => updateJattooRecord(id, p));
                        }}
                        onDelete={id => { act(() => deleteJattooRecord(id)).catch(() => undefined); }} />
                    {!manage.staff && notes.some(r => r.verified !== false) && <p className="text-[0.78rem] italic mt-2" style={{ color: 'var(--text-muted)' }}>{t('Өз жазууңузду оңдой же өчүрө аласыз; капитан уккан жазуу өзгөрсө, капитан аны кайра угат.')}</p>}
                    {err && <p role="alert" className="text-[0.82rem] mt-2" style={{ color: 'var(--danger)' }}>{err}</p>}
                </div>
            )}
        </section>
    );
};

/** One plan on a profile: what kind it is, how far, and whether it is on time. */
const MemPlan: React.FC<{ v: PlanView }> = ({ v }) => {
    const g = v.plan;
    const kind = kindOfGoal(g);
    const st = PLAN_STATE[v.state];
    const s = g.surah ? surahOf(g.surah) : null;
    const title = kind === 'quran' && s ? `${s.name} ${g.ayahFrom}–${g.ayahTo}` : kind === 'reading' ? (g.pageFrom ? t('{0}–{1}-беттер', g.pageFrom, g.pageTo ?? g.pageFrom) : g.title) : g.title;
    return (
        <li className="mem-plan" data-kind={kind}>
            <KindIcon kind={kind}>{kind === 'quran' && s ? <span className="quran-text">{s.ar}</span> : undefined}</KindIcon>
            <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                        <div className="mem-plan-t">{title}{kind === 'book' && g.author ? <span> · {g.author}</span> : null}</div>
                        <div className="mem-plan-s"><KindTag kind={kind} />{g.dueDate && v.state !== 'done' ? <span>{t('{0} чейин', dateLabel(g.dueDate))}</span> : null}</div>
                    </div>
                    <span className="mem-state" style={{ color: st.tone }}>{st.label()}</span>
                </div>
                <div className="mem-bar"><i style={{ width: `${v.pct}%` }} /></div>
                <div className="mem-plan-f">
                    <span className="tabular"><strong>{v.done}</strong> / {kindUnit(kind, v.target)}</span>
                    {v.pending > 0 && <span style={{ color: 'var(--gold)' }}>{t('+{0} угула элек', v.pending)}</span>}
                    {v.perWeek && v.state !== 'done' && v.state !== 'paused' && <span>{t('жумасына ~{0}', kindUnit(kind, v.perWeek))}</span>}
                </div>
            </div>
        </li>
    );
};

/** House page: every member's memorization at a glance. */
export const JattooHouse: React.FC<{ data: DataFile; houseId: string; memberIds: string[]; onOpenProfile: (id: string) => void }> = ({ data, houseId, memberIds, onOpenProfile }) => {
    const names = useMemo(() => namesOf(data), [data]);
    const records = (data.jattoo?.records ?? []).filter(r => memberIds.includes(r.memberId) || r.houseId === houseId);
    if (!data.jattoo || !records.length) return null;
    const ids = [...new Set([...memberIds, ...records.map(r => r.memberId)])].filter(id => records.some(r => r.memberId === id));
    const rows = ids.map(id => ({ id, s: summarize(records.filter(r => r.memberId === id)) })).sort((a, b) => b.s.ayahs - a.s.ayahs || b.s.records - a.s.records);
    return (
        <section>
            <SectionHeader eyebrow={t('Жатталгандар')} title={t('Жаттоо')} sub={t('Упай кошулбайт. Капитан угуп, жазып коёт.')} />
            <ol>
                {rows.map(({ id }, i) => (
                    <li key={id} style={{ borderTop: i ? '1px solid var(--border)' : undefined }}>
                        <button type="button" onClick={() => onOpenProfile(id)} className="row-link w-full text-left py-3 px-1 flex items-baseline justify-between gap-4">
                            <span className="font-display text-[1.15rem] truncate" style={{ color: 'var(--text-primary)' }}>{names.get(id) ?? '—'}</span>
                            <span className="text-[0.85rem] text-right" style={{ color: 'var(--text-secondary)' }}>{summaryLine(records.filter(r => r.memberId === id))}</span>
                        </button>
                    </li>
                ))}
            </ol>
        </section>
    );
};

/** Community page: what the jamaat memorized together. */
export const JattooCommunity: React.FC<{ data: DataFile }> = ({ data }) => {
    if (!data.jattoo || !data.jattoo.records.length) return null;
    const s = summarize(data.jattoo.records);
    const people = new Set(data.jattoo.records.map(r => r.memberId)).size;
    // Ayahs per person, then summed (two people memorizing the same surah both count).
    const byPerson = new Map<string, JattooRecord[]>();
    data.jattoo.records.forEach(r => byPerson.set(r.memberId, [...(byPerson.get(r.memberId) ?? []), r]));
    const ayahs = [...byPerson.values()].reduce((a, list) => a + summarize(list).ayahs, 0);
    const surahs = [...byPerson.values()].reduce((a, list) => a + summarize(list).surahsComplete.length, 0);
    return (
        <section>
            <SectionHeader eyebrow={t('Жалпы жамаат')} title={t('Жаттоо')} sub={t('{0} адам жаттаганын айтып берди.', people)} />
            <div className="flex flex-wrap items-baseline gap-x-8 gap-y-3">
                <span><span className="font-display text-[3rem] leading-none tabular gold-sheen">{ayahs}</span> <span style={{ color: 'var(--text-muted)' }}>{t('аят')}</span></span>
                {surahs > 0 && <span><span className="font-display text-[2rem] leading-none tabular" style={{ color: 'var(--text-primary)' }}>{surahs}</span> <span style={{ color: 'var(--text-muted)' }}>{t('толук сүрө')}</span></span>}
                {(['hadith', 'dua', 'zikr', 'names', 'other'] as const).filter(c => s.counts[c]).map(c => (
                    <span key={c}><span className="font-display text-[2rem] leading-none tabular" style={{ color: 'var(--text-primary)' }}>{s.counts[c]}</span> <span style={{ color: 'var(--text-muted)' }}>{CATEGORY_LABEL[c].toLowerCase()}</span></span>
                ))}
            </div>
        </section>
    );
};

/** Awards tab: who has opened which plan seal, each seal as its medal. */
export const JattooAwards: React.FC<{ data: DataFile; onOpenProfile: (id: string) => void }> = ({ data, onOpenProfile }) => {
    const names = useMemo(() => namesOf(data), [data]);
    const groups = useMemo(() => {
        const out = new Map<string, { seal: Seal; people: string[] }>();
        if (!data.jattoo) return [];
        const ids = new Set([...data.jattoo.records.map(r => r.memberId), ...data.jattoo.goals.map(g => g.memberId), ...(data.jattoo.log ?? []).map(e => e.memberId)]);
        const day = today();
        ids.forEach(id => journeyOf(data.jattoo, id, day).seals.filter(x => x.open).forEach(x => {
            const g = out.get(x.id) ?? { seal: x, people: [] };
            g.people.push(id); out.set(x.id, g);
        }));
        const rank = { gold: 0, silver: 1, bronze: 2 } as const;
        return [...out.values()].sort((a, b) => rank[a.seal.tier] - rank[b.seal.tier] || a.people.length - b.people.length);
    }, [data.jattoo]);
    if (!groups.length) return null;
    return (
        <section>
            <SectionHeader eyebrow={t('Упай үчүн эмес')} title={t('Пландардын мөөрлөрү')} sub={t('Ар бири чыныгы эмгек менен ачылат: угулган жаттоо, окулган бет, бүткөн план, үзгүлтүксүз жумалар.')} />
            <ul>
                {groups.map(({ seal: x, people }, i) => (
                    <li key={x.id} className="flex items-center gap-4 py-4" style={{ borderTop: i ? '1px solid var(--border)' : undefined }}>
                        <BadgeMedal icon="star" tier={x.tier} size={72} label={x.name()} under={TIER_LABEL[x.tier]} ornate emblem={<PlanEmblemArt kind={x.emblem} n={x.emblem === 'khatm' || x.need <= 1 ? undefined : String(x.need)} />} />
                        <div className="min-w-0 flex-1">
                            <div className="font-display text-[1.2rem]" style={{ color: 'var(--text-primary)' }}>{x.name()}</div>
                            <div className="text-[0.8rem]" style={{ color: 'var(--text-muted)' }}>{x.rule()}</div>
                            <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1.5">
                                {people.map(id => <button key={id} type="button" onClick={() => onOpenProfile(id)} className="text-[0.95rem] transition-colors hover:text-[var(--gold)]" style={{ color: 'var(--text-primary)' }}>{names.get(id) ?? '—'}</button>)}
                            </div>
                        </div>
                    </li>
                ))}
            </ul>
        </section>
    );
};

