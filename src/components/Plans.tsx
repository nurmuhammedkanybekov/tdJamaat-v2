// Пландар: what a person means to memorize or read, and how it is going.
// The same list serves the member (their own plans) and the captain or the
// admin (anyone's), who also confirm recitations they have listened to.
import React, { useMemo, useState } from 'react';
import { ChallengeDesk } from './MonthChallenge';
import { Eye, Check, ChevronDown, Ear, MessageCircleWarning, Pencil, Plus, Trash2, X } from 'lucide-react';
import { Avatar } from './Avatar';
import type { DataFile } from '../types';
import { dateLocale, t } from '../i18n';
import type { JattooCategory, JattooRecord, PlanTrack } from '../utils/jattoo';
import { CATEGORY_LABEL, unitLabel } from '../utils/jattoo';
import type { PlanEvent, PlanView, StudyEntry } from '../utils/plans';
import { attention, planSummary, planView, suggestDue } from '../utils/plans';
import { SURAHS, surah as surahOf } from '../utils/quranMeta';
import { isoDay } from '../utils/weekDates';
import { Sheet } from './ui';
import { KindIcon, KindTag } from './PlanKind';
import { kindOfGoal, kindUnit } from '../utils/planKind';
import { PLAN_STATE } from '../utils/planState';
import { addJattooRecord, addPlan, addStudyEntry, deleteJattooRecord, deletePlan, deleteStudyEntry, updatePlan, verifyRecitation } from '../services/dataService';

/** What each kind of memorizing is, in a few words: so a hadith is never taken for an ayah. */
const KIND_HINT: Record<JattooCategory, () => string> = {
    quran: () => t('сүрө же анын аяттары'),
    hadith: () => t('мис. Нававинин 40 хадиси'),
    dua: () => t('таңкы, кечки, күндөлүк дубалар'),
    zikr: () => t('зикир, тасбих сөздөрү'),
    names: () => t('Асмаул Хусна'),
    other: () => t('башка жаттаганыңыз')
};
const today = () => isoDay(new Date());
const KY_MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const dateLabel = (iso: string) => {
    const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
    const loc = dateLocale();
    return loc ? new Date(y, m - 1, d).toLocaleDateString(loc, { day: 'numeric', month: 'long' }) : `${d}-${KY_MONTHS[m - 1]}`;
};

const TRACKS: Array<{ key: PlanTrack; label: () => string; kind: 'quran' | 'reading' | 'book' }> = [
    { key: 'hifz', label: () => t('Жаттоо'), kind: 'quran' }, { key: 'reading', label: () => t('Куран окуу'), kind: 'reading' }, { key: 'book', label: () => t('Китептер'), kind: 'book' }
];


const EVENT: Record<PlanEvent['kind'], () => string> = {
    created: () => t('Пландалды'), extended: () => t('Мөөнөтү жылды'), paused: () => t('Токтотулду'), resumed: () => t('Уланды'),
    done: () => t('Бүттү'), dropped: () => t('Ташталды'), reopened: () => t('Кайра ачылды'), changed: () => t('Өзгөрдү')
};
const BY: Record<string, () => string> = { admin: () => t('админ'), leader: () => t('капитан'), member: () => t('өзү') };

const unit = (v: PlanView, n: number) => kindUnit(kindOfGoal(v.plan), n);
const subtitle = (v: PlanView) => {
    const g = v.plan;
    if (v.track === 'hifz' && g.category === 'quran' && g.surah) return `${surahOf(g.surah)?.name ?? ''} ${g.ayahFrom}–${g.ayahTo}`;
    if (v.track === 'hifz') return CATEGORY_LABEL[g.category];
    if (v.track === 'reading' && g.pageFrom) return t('{0}–{1}-бет', g.pageFrom, g.pageTo ?? g.pageFrom);
    return g.author ?? '';
};

const field: React.CSSProperties = { backgroundColor: 'var(--surface)', border: '1px solid var(--border-strong)', color: 'var(--text-primary)' };
const Err: React.FC<{ e: string }> = ({ e }) => (e ? <p role="alert" className="text-[0.85rem] px-3 py-2 mt-2" style={{ borderLeft: '2px solid var(--danger)', color: 'var(--danger)' }}>{/row-level|policy|does not exist|schema cache|column/i.test(e) ? t('Бул үчүн админ supabase/plans-2026-11.sql файлын иштетиши керек.') : e}</p> : null);

// ---------------------------------------------------------------- one plan
/** What was written down for a plan: hifz recitations, or reading entries. */
type Entry = { key: string; day: string; what: string; heard?: boolean; remove?: () => Promise<void> };
const entriesOf = (v: PlanView, records: JattooRecord[], log: StudyEntry[], staff: boolean): Entry[] => {
    const g = v.plan;
    if (v.track === 'hifz') {
        const mine = records.filter(r => r.memberId === g.memberId && (g.category === 'quran' && g.surah
            ? r.category === 'quran' && r.surah === g.surah
            : r.category === g.category && r.title.trim().toLowerCase() === g.title.trim().toLowerCase()));
        return mine.map(r => ({
            key: `r${r.id}`, day: r.recitedOn, heard: r.verified !== false,
            what: r.category === 'quran' ? t('{0}–{1}-аяттар', r.ayahFrom ?? '', r.ayahTo ?? '') : unitLabel(r.category, r.amount),
            // A member takes back only what no one has heard yet; the captain and the admin, anything.
            remove: staff || r.verified === false ? () => deleteJattooRecord(r.id) : undefined
        })).sort((a, b) => b.day.localeCompare(a.day));
    }
    return log.filter(e => e.goalId === g.id).map(e => ({
        key: `s${e.id}`, day: e.onDay,
        what: e.pageFrom && e.pageTo ? (e.pageFrom === e.pageTo ? t('{0}-бет', e.pageFrom) : t('{0}–{1}-беттер', e.pageFrom, e.pageTo)) : t('{0} бет', e.amount),
        remove: () => deleteStudyEntry(e.id)
    })).sort((a, b) => b.day.localeCompare(a.day));
};

const PlanCard: React.FC<{ v: PlanView; events: PlanEvent[]; entries: Entry[]; staff: boolean; readOnly?: boolean; onChanged: () => void }> = ({ v, events, entries, staff, readOnly = false, onChanged }) => {
    const [open, setOpen] = useState<null | 'log' | 'extend' | 'history' | 'edit'>(null);
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState('');
    const g = v.plan;
    const st = PLAN_STATE[v.state];
    // Looking at another house's plans: everything can be read, nothing changed.
    const live = !readOnly && v.state !== 'done' && v.state !== 'dropped';
    const closed = !readOnly && !live;
    const run = async (fn: () => Promise<void>) => { setBusy(true); setErr(''); try { await fn(); setOpen(null); onChanged(); } catch (e) { setErr((e as Error)?.message ?? String(e)); } finally { setBusy(false); } };
    const s = g.surah ? surahOf(g.surah) : null;

    return (
        <li className={`plan ${v.state === 'done' ? 'is-done' : ''} ${!live ? 'is-closed' : ''}`} data-kind={kindOfGoal(g)}>
            <div className="plan-head">
                <span className="min-w-0 flex-1">
                    <span className="plan-title font-display">{g.title}{v.track === 'hifz' && s && <span className="plan-ar quran-text" lang="ar">{s.ar}</span>}</span>
                    <span className="plan-sub"><KindTag kind={kindOfGoal(g)} />{subtitle(v) && v.track !== 'hifz' || (v.track === 'hifz' && g.category === 'quran') ? <span>{subtitle(v)}</span> : null}</span>
                </span>
                <span className="plan-state" style={{ color: st.tone }}>{st.label()}</span>
            </div>

            {/* Progress: the line, the diamond where they are, and what still waits to be heard. */}
            <div className="plan-line" aria-label={`${v.done} / ${v.target}`}>
                <i style={{ width: `${v.pct}%` }} />
                {v.pending > 0 && <u style={{ left: `${v.pct}%`, width: `${Math.min(100 - v.pct, (v.pending / v.target) * 100)}%` }} />}
                <b style={{ left: `${v.pct}%` }} />
            </div>
            <div className="plan-facts">
                <span className="tabular"><strong>{v.done}</strong> / {unit(v, v.target)}</span>
                {v.pending > 0 && <span style={{ color: 'var(--gold)' }}>{t('+{0} угула элек', v.pending)}</span>}
                {g.dueDate && live && <span>{t('{0} чейин', dateLabel(g.dueDate))}</span>}
                {v.perWeek && live && v.state !== 'paused' && <span>{t('жумасына ~{0}', unit(v, v.perWeek))}</span>}
                {v.lastDay && live && <span>{t('акыркы жолу {0}', dateLabel(v.lastDay))}</span>}
            </div>

            <div className="plan-acts">
                {live && v.state !== 'paused' && <button onClick={() => setOpen(open === 'log' ? null : 'log')} className={`is-main ${open === 'log' ? 'is-on' : ''}`}><Plus className="w-3.5 h-3.5" />{v.track === 'hifz' ? (staff ? t('Угулду') : t('Жаттадым')) : t('Окудум')}</button>}
                {live && <button onClick={() => setOpen(open === 'extend' ? null : 'extend')} className={open === 'extend' ? 'is-on' : ''}>{g.dueDate ? t('Мөөнөт') : t('Мөөнөт коюу')}</button>}
                {live && <button disabled={busy} onClick={() => run(() => updatePlan(g.id, { status: v.state === 'paused' ? 'active' : 'paused' }))}>{v.state === 'paused' ? t('Улантуу') : t('Токтото туруу')}</button>}
                {live && <button disabled={busy} onClick={() => run(() => updatePlan(g.id, { status: 'done' }))}>{t('Бүттү')}</button>}
                {closed && <button disabled={busy} onClick={() => run(() => updatePlan(g.id, { status: 'active' }))}>{t('Кайра ачуу')}</button>}
                {live && <button disabled={busy} onClick={() => { if (window.confirm(t('Бул планды таштайсызбы? Тарыхы сакталат.'))) run(() => updatePlan(g.id, { status: 'dropped' })); }}>{t('Таштоо')}</button>}
                {!readOnly && <button onClick={() => setOpen(open === 'edit' ? null : 'edit')} className={open === 'edit' ? 'is-on' : ''} aria-label={t('Өзгөртүү')} title={t('Өзгөртүү')}><Pencil className="w-3.5 h-3.5" /></button>}
                <button onClick={() => setOpen(open === 'history' ? null : 'history')} className={`ml-auto ${open === 'history' ? 'is-on' : ''}`} aria-expanded={open === 'history'}>{t('Тарых')}<ChevronDown className="w-3.5 h-3.5" /></button>
            </div>

            {open === 'log' && <LogForm v={v} staff={staff} busy={busy} onSave={fn => run(fn)} />}
            {open === 'extend' && <ExtendForm v={v} busy={busy} onSave={(due, note) => run(() => updatePlan(g.id, { dueDate: due, note }))} />}
            {open === 'edit' && <EditForm v={v} busy={busy} onSave={patch => run(() => updatePlan(g.id, patch))}
                onDelete={() => { if (window.confirm(t('Бул планды биротоло өчүрөсүзбү? Тарыхы да өчөт. Жөн гана токтотуу үчүн «Таштоо» басыңыз.'))) run(() => deletePlan(g.id)); }} />}
            {open === 'history' && entries.length > 0 && (
                <ul className="plan-entries" aria-label={t('Жазылгандар')}>
                    {entries.map(e => (
                        <li key={e.key}>
                            <span className="tabular" style={{ color: 'var(--text-muted)' }}>{dateLabel(e.day)}</span>
                            <span className="flex-1 min-w-0">{e.what}{e.heard === false && <em> · {t('угула элек')}</em>}</span>
                            {e.remove && !readOnly && <button type="button" disabled={busy} aria-label={t('Өчүрүү')} className="plan-entry-x"
                                onClick={() => { if (window.confirm(t('Бул жазууну өчүрөсүзбү?'))) run(e.remove!); }}><Trash2 className="w-3.5 h-3.5" /></button>}
                        </li>
                    ))}
                </ul>
            )}
            {open === 'history' && (events.length > 0 || entries.length === 0) && (
                <ol className="plan-history">
                    {events.length === 0 && entries.length === 0 && <li className="italic" style={{ color: 'var(--text-muted)' }}>{t('Тарых азырынча жок.')}</li>}
                    {events.map(e => (
                        <li key={e.id}>
                            <span className="tabular" style={{ color: 'var(--text-muted)' }}>{dateLabel(e.at)}</span>
                            <span><strong>{EVENT[e.kind]()}</strong>{e.kind === 'extended' && e.newDue ? ` · ${e.oldDue ? `${dateLabel(e.oldDue)} → ` : ''}${dateLabel(e.newDue)}` : ''}{e.note ? ` · «${e.note}»` : ''}</span>
                            <span style={{ color: 'var(--text-muted)' }}>{e.byRole ? BY[e.byRole]?.() ?? '' : ''}</span>
                        </li>
                    ))}
                </ol>
            )}
            <Err e={err} />
        </li>
    );
};

/** What the plan is, fixed after the fact; or the plan removed for good. */
const EditForm: React.FC<{ v: PlanView; busy: boolean; onSave: (patch: Parameters<typeof updatePlan>[1]) => void; onDelete: () => void }> = ({ v, busy, onSave, onDelete }) => {
    const g = v.plan;
    const quran = v.track === 'hifz' && g.category === 'quran';
    const [surahN, setSurahN] = useState(g.surah ?? 1);
    const s = surahOf(surahN)!;
    const [from, setFrom] = useState(g.ayahFrom ?? 1);
    const [to, setTo] = useState(g.ayahTo ?? s.ayahs);
    const [pFrom, setPFrom] = useState(g.pageFrom ?? 1);
    const [amount, setAmount] = useState(v.track === 'reading' && g.pageFrom && g.pageTo ? g.pageTo - g.pageFrom + 1 : g.target);
    const [title, setTitle] = useState(g.title);
    const [author, setAuthor] = useState(g.author ?? '');
    const ok = quran ? to >= from : v.track === 'reading' ? amount > 0 : title.trim().length > 0 && amount > 0;
    const save = () => onSave(quran
        ? { title: s.name, surah: surahN, ayahFrom: from, ayahTo: to, target: to - from + 1, note: t('План өзгөртүлдү') }
        : v.track === 'reading'
            ? { pageFrom: pFrom, pageTo: Math.min(604, pFrom + amount - 1), target: Math.min(604, pFrom + amount - 1) - pFrom + 1, note: t('План өзгөртүлдү') }
            : { title, author: v.track === 'book' ? author : undefined, target: amount, note: t('План өзгөртүлдү') });
    const num = (val: number, set: (n: number) => void, max?: number) => <input type="number" inputMode="numeric" min={1} max={max} value={val} onChange={e => set(Number(e.target.value))} className="w-[5rem] px-2.5 py-2 tabular" style={field} />;
    return (
        <div className="plan-form">
            {quran ? <>
                <label className="flex-1 min-w-[12rem]">{t('Сүрө')}<select value={surahN} onChange={e => { const n = Number(e.target.value); setSurahN(n); setFrom(1); setTo(surahOf(n)!.ayahs); }} className="w-full px-2.5 py-2" style={field}>{SURAHS.map(([name, , ayahs], i) => <option key={i} value={i + 1}>{`${i + 1}. ${name} (${ayahs})`}</option>)}</select></label>
                <label>{t('Аяттан')}{num(from, setFrom, s.ayahs)}</label>
                <label>{t('Аятка')}{num(to, setTo, s.ayahs)}</label>
            </> : v.track === 'reading' ? <>
                <label>{t('Кайсы беттен')}{num(pFrom, setPFrom, 604)}</label>
                <label>{t('Канча бет')}{num(amount, setAmount, 604)}</label>
            </> : <>
                <label className="flex-1 min-w-[12rem]">{v.track === 'book' ? t('Китептин аты') : t('Эмнени жаттайт')}<input value={title} onChange={e => setTitle(e.target.value)} maxLength={160} className="w-full px-3 py-2" style={field} /></label>
                {v.track === 'book' && <label className="min-w-[10rem]">{t('Автору')}<input value={author} onChange={e => setAuthor(e.target.value)} maxLength={120} className="w-full px-3 py-2" style={field} /></label>}
                <label>{v.track === 'book' ? t('Канча бет') : t('Канча')}{num(amount, setAmount)}</label>
            </>}
            <button className="btn btn-primary" disabled={busy || !ok} onClick={save}><Check className="w-4 h-4" />{t('Сактоо')}</button>
            <button type="button" className="plan-delete" disabled={busy} onClick={onDelete}><Trash2 className="w-3.5 h-3.5" />{t('Планды өчүрүү')}</button>
        </div>
    );
};

/** "I memorized / read this": the next part, prefilled. */
const LogForm: React.FC<{ v: PlanView; staff: boolean; busy: boolean; onSave: (fn: () => Promise<void>) => void }> = ({ v, staff, busy, onSave }) => {
    const g = v.plan;
    const s = g.surah ? surahOf(g.surah) : null;
    const startAyah = Math.min((g.ayahFrom ?? 1) + v.done + v.pending, g.ayahTo ?? 1);
    const [from, setFrom] = useState(v.track === 'reading' ? Math.min((g.pageFrom ?? 1) + v.done, g.pageTo ?? 604) : startAyah);
    const [to, setTo] = useState(v.track === 'hifz' ? Math.min(from + 4, g.ayahTo ?? from) : v.track === 'reading' ? Math.min(from + 19, g.pageTo ?? 604) : from);
    const [amount, setAmount] = useState(v.track === 'book' ? 10 : 1);
    const [day, setDay] = useState(today());
    const save = () => onSave(async () => {
        if (v.track === 'hifz') {
            await addJattooRecord(g.category === 'quran' && s
                ? { memberId: g.memberId, category: 'quran', title: s.name, surah: s.n, ayahFrom: from, ayahTo: Math.max(from, to), recitedOn: day }
                : { memberId: g.memberId, category: g.category, title: g.title, amount, recitedOn: day });
        } else if (v.track === 'reading') {
            await addStudyEntry({ memberId: g.memberId, goalId: g.id, track: 'reading', amount: Math.max(1, to - from + 1), pageFrom: from, pageTo: Math.max(from, to), onDay: day });
        } else {
            await addStudyEntry({ memberId: g.memberId, goalId: g.id, track: 'book', title: g.title, amount, onDay: day });
        }
    });
    const num = (val: number, set: (n: number) => void, max?: number) => <input type="number" inputMode="numeric" min={1} max={max} value={val} onChange={e => set(Number(e.target.value))} className="w-[4.8rem] px-2.5 py-2 tabular" style={field} />;
    return (
        <div className="plan-form">
            {v.track === 'hifz' && g.category === 'quran' && s ? <label>{t('Аяттар')}{num(from, setFrom, s.ayahs)}–{num(to, setTo, s.ayahs)}</label>
                : v.track === 'reading' ? <label>{t('Беттер')}{num(from, setFrom, 604)}–{num(to, setTo, 604)}</label>
                    : <label>{v.track === 'book' ? t('Канча бет') : t('Канча')}{num(amount, setAmount)}</label>}
            <label>{t('Качан')}<input type="date" value={day} max={today()} onChange={e => setDay(e.target.value)} className="px-2.5 py-2" style={{ ...field, colorScheme: 'light dark' }} /></label>
            <button className="btn btn-primary" disabled={busy} onClick={save}><Check className="w-4 h-4" />{t('Сактоо')}</button>
            {v.track === 'hifz' && !staff && <p className="plan-hint">{t('Капитаныңызга окуп бергенде, ал «угулду» деп белгилейт.')}</p>}
        </div>
    );
};

const ExtendForm: React.FC<{ v: PlanView; busy: boolean; onSave: (due: string | null, note: string) => void }> = ({ v, busy, onSave }) => {
    const [due, setDue] = useState(v.plan.dueDate && v.plan.dueDate > today() ? v.plan.dueDate : suggestDue(v, today()));
    const [note, setNote] = useState('');
    return (
        <div className="plan-form">
            <label>{t('Жаңы мөөнөт')}<input type="date" value={due} min={today()} onChange={e => setDue(e.target.value)} className="px-2.5 py-2" style={{ ...field, colorScheme: 'light dark' }} /></label>
            <label className="flex-1 min-w-[12rem]">{t('Себеби (милдеттүү эмес)')}<input value={note} onChange={e => setNote(e.target.value)} maxLength={300} className="w-full px-3 py-2" style={field} placeholder={t('мис. сессия, сапар, кайталоо керек')} /></label>
            <button className="btn btn-primary" disabled={busy || !due} onClick={() => onSave(due, note)}><Check className="w-4 h-4" />{t('Сактоо')}</button>
            {v.plan.dueDate && <button className="text-[0.8rem] underline underline-offset-4" style={{ color: 'var(--text-muted)' }} disabled={busy} onClick={() => onSave(null, note)}>{t('Мөөнөтсүз калтыруу')}</button>}
        </div>
    );
};

// ---------------------------------------------------------------- a new plan
/** A deadline as a few quiet words (a month, three, six, a year, none) or a day of one's own. */
const DUE_CHOICES: Array<{ m: number; label: () => string }> = [
    { m: 1, label: () => t('1 ай') }, { m: 3, label: () => t('3 ай') }, { m: 6, label: () => t('6 ай') }, { m: 12, label: () => t('1 жыл') }, { m: 0, label: () => t('мөөнөтсүз') }
];
const inMonths = (m: number) => { const d = new Date(); d.setMonth(d.getMonth() + m); return isoDay(d); };

/** A new plan, written as one ruled leaf: what (a kind, then its few fields), how
 *  much, by when; then the plan in one line before it is kept. */
const NewPlan: React.FC<{ memberId: string; track: PlanTrack; onDone: () => void }> = ({ memberId, track, onDone }) => {
    const [surahN, setSurahN] = useState(67);
    const s = surahOf(surahN)!;
    const [from, setFrom] = useState(1);
    const [to, setTo] = useState(s.ayahs);
    const [category, setCategory] = useState<JattooCategory>('quran');
    const [title, setTitle] = useState('');
    const [author, setAuthor] = useState('');
    const [amount, setAmount] = useState(track === 'reading' ? 604 : track === 'book' ? 200 : 40);
    const [pFrom, setPFrom] = useState(1);
    const [dueM, setDueM] = useState<number | 'own'>(track === 'reading' ? 1 : 3);
    const [own, setOwn] = useState('');
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState('');
    const due = dueM === 'own' ? own : dueM ? inMonths(dueM) : '';
    const quran = track === 'hifz' && category === 'quran';
    const size = quran ? Math.max(0, to - from + 1) : Math.max(0, amount);
    const unitOf = (n: number) => (track === 'hifz' ? unitLabel(category, n) : t('{0} бет', n));
    const weeks = due ? Math.max(1, Math.round((Date.parse(due) - Date.now()) / (7 * 86400000))) : 0;
    const save = async () => {
        setBusy(true); setErr('');
        try {
            if (track === 'hifz') await addPlan(quran
                ? { memberId, track, category, title: s.name, surah: surahN, ayahFrom: from, ayahTo: Math.max(from, to), target: Math.max(from, to) - from + 1, dueDate: due || null }
                : { memberId, track, category, title, target: amount, dueDate: due || null });
            else if (track === 'reading') await addPlan({ memberId, track, title: title || (pFrom === 1 && amount === 604 ? t('Толук Куран (хатм)') : t('Куран окуу')), pageFrom: pFrom, pageTo: Math.min(604, pFrom + amount - 1), target: amount, dueDate: due || null });
            else await addPlan({ memberId, track, title, author, target: amount, dueDate: due || null });
            onDone();
        } catch (e) { setErr((e as Error)?.message ?? String(e)); } finally { setBusy(false); }
    };
    const ok = (quran ? to >= from : track === 'reading' ? amount > 0 : title.trim().length > 0 && amount > 0) && (dueM !== 'own' || !!own);
    return (
        <div className="np pop-in">
            {track === 'hifz' && (
                <div className="np-kinds" role="radiogroup" aria-label={t('Эмнени жаттайсыз?')}>
                    {(['quran', 'hadith', 'dua', 'zikr', 'names', 'other'] as JattooCategory[]).map(c => (
                        <button key={c} type="button" role="radio" aria-checked={category === c} data-on={category === c || undefined} onClick={() => setCategory(c)}>{c === 'names' ? t('99 ысым') : CATEGORY_LABEL[c]}</button>
                    ))}
                </div>
            )}

            {quran ? <>
                <label className="np-field"><span>{t('Сүрө')}</span>
                    <select value={surahN} onChange={e => { const n = Number(e.target.value); setSurahN(n); setFrom(1); setTo(surahOf(n)!.ayahs); }}>{SURAHS.map(([name, , ayahs], i) => <option key={i} value={i + 1}>{`${i + 1}. ${name} · ${ayahs}`}</option>)}</select>
                </label>
                <div className="np-range">
                    <label><span>{t('Аяттан')}</span><input type="number" inputMode="numeric" min={1} max={s.ayahs} value={from} onChange={e => setFrom(Math.max(1, Math.min(s.ayahs, Number(e.target.value) || 1)))} className="font-display tabular" /></label>
                    <i aria-hidden="true">–</i>
                    <label><span>{t('Аятка')}</span><input type="number" inputMode="numeric" min={1} max={s.ayahs} value={to} onChange={e => setTo(Math.max(1, Math.min(s.ayahs, Number(e.target.value) || 1)))} className="font-display tabular" /></label>
                    <small>{t('{0} аяттан', s.ayahs)}</small>
                </div>
            </> : track === 'reading' ? <>
                <div className="np-quick">
                    {([[604, t('Толук Куран')], [100, t('5 пара')], [20, t('1 пара')]] as Array<[number, string]>).map(([n, l]) => <button key={n} type="button" data-on={(pFrom === 1 && amount === n) || undefined} onClick={() => { setPFrom(1); setAmount(n); }}>{l}</button>)}
                </div>
                <div className="np-range">
                    <label><span>{t('Кайсы беттен')}</span><input type="number" inputMode="numeric" min={1} max={604} value={pFrom} onChange={e => setPFrom(Math.max(1, Math.min(604, Number(e.target.value) || 1)))} className="font-display tabular" /></label>
                    <i aria-hidden="true">·</i>
                    <label><span>{t('Канча бет')}</span><input type="number" inputMode="numeric" min={1} max={604} value={amount} onChange={e => setAmount(Math.max(1, Math.min(604, Number(e.target.value) || 1)))} className="font-display tabular" /></label>
                </div>
            </> : <>
                <label className="np-field"><span>{track === 'book' ? t('Китептин аты') : t('Эмнени жаттайсыз?')}</span>
                    <input value={title} onChange={e => setTitle(e.target.value)} maxLength={160} placeholder={track === 'book' ? t('мис. Рияду-с-салихин') : KIND_HINT[category]()} />
                </label>
                <div className="np-range">
                    {track === 'book' && <label className="is-wide"><span>{t('Автору')}</span><input value={author} onChange={e => setAuthor(e.target.value)} maxLength={120} /></label>}
                    <label><span>{track === 'book' ? t('Канча бет') : t('Канча')}</span><input type="number" inputMode="numeric" min={1} value={amount} onChange={e => setAmount(Math.max(1, Number(e.target.value) || 1))} className="font-display tabular" /></label>
                </div>
            </>}

            <div className="np-due" role="radiogroup" aria-label={t('Мөөнөтү')}>
                <span>{t('Мөөнөтү')}</span>
                {DUE_CHOICES.map(c => <button key={c.m} type="button" role="radio" aria-checked={dueM === c.m} data-on={dueM === c.m || undefined} onClick={() => setDueM(c.m)}>{c.label()}</button>)}
                <button type="button" role="radio" aria-checked={dueM === 'own'} data-on={dueM === 'own' || undefined} onClick={() => setDueM('own')}>{t('күнү…')}</button>
                {dueM === 'own' && <input type="date" value={own} min={today()} onChange={e => setOwn(e.target.value)} aria-label={t('Мөөнөтү')} />}
            </div>

            {/* The plan in one line, before it is kept: the number leads. */}
            {size > 0 && (
                <p className="np-preview">
                    <b className="font-display tabular">{size}</b> {unitOf(size).replace(/^\d+\s*/, '')}
                    {due && <> · {t('{0} чейин', dateLabel(due))}</>}
                    {due && weeks > 0 && <> · {t('жумасына ~{0}', unitOf(Math.max(1, Math.ceil(size / weeks))))}</>}
                </p>
            )}
            <div className="np-acts">
                <button className="btn btn-primary" disabled={busy || !ok} onClick={save}>{t('Планды баштоо')}</button>
            </div>
            <Err e={err} />
        </div>
    );
};

// ---------------------------------------------------------------- one person's plans
export const PlanList: React.FC<{ data: DataFile; memberId: string; staff?: boolean; readOnly?: boolean; onChanged: () => void }> = ({ data, memberId, staff = false, readOnly = false, onChanged }) => {
    const j = data.jattoo;
    const [track, setTrack] = useState<PlanTrack>('hifz');
    const [adding, setAdding] = useState(false);
    const [showClosed, setShowClosed] = useState(false);
    const views = useMemo(() => (j?.goals ?? []).filter(g => g.memberId === memberId).map(g => planView(g, j?.records ?? [], j?.log ?? [], today())), [j, memberId]);
    const pendingRecs = (j?.records ?? []).filter(r => r.memberId === memberId && r.verified === false);
    if (!j) return null;
    const mine = views.filter(v => v.track === track);
    const open = mine.filter(v => v.state !== 'done' && v.state !== 'dropped').sort((a, b) => attention(b) - attention(a));
    const closed = mine.filter(v => v.state === 'done' || v.state === 'dropped');
    const events = (id: number) => (j.events ?? []).filter(e => e.goalId === id);
    const entries = (v: PlanView) => entriesOf(v, j.records ?? [], j.log ?? [], staff);
    return (
        <div className="plans">
            <div className="plans-head">
                <div className="plans-tabs" role="tablist">
                    {TRACKS.map(tr => {
                        const n = views.filter(v => v.track === tr.key && v.state !== 'done' && v.state !== 'dropped').length;
                        return <button key={tr.key} role="tab" aria-selected={track === tr.key} data-on={track === tr.key || undefined} data-kind={tr.kind} onClick={() => { setTrack(tr.key); setAdding(false); }}><KindIcon kind={tr.kind} size="sm" />{tr.label()}{n > 0 && <span className="tabular">{n}</span>}</button>;
                    })}
                </div>
                {!readOnly && <button className="plans-add" onClick={() => setAdding(a => !a)} aria-expanded={adding}>{adding ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}{t('Жаңы план')}</button>}
            </div>

            {/* Recitations the person noted that no one has heard yet. */}
            {staff && !readOnly && pendingRecs.length > 0 && track === 'hifz' && (
                <div className="plans-wait">
                    <div className="eyebrow" style={{ color: 'var(--gold)' }}>{t('Угуп бериңиз')}</div>
                    {pendingRecs.map(r => (
                        <div key={r.id} className="flex items-center gap-3 py-2">
                            <span className="flex-1 min-w-0">{r.category === 'quran' ? `${r.title} ${r.ayahFrom}–${r.ayahTo}` : r.title} <span style={{ color: 'var(--text-muted)' }}>· {dateLabel(r.recitedOn)}</span></span>
                            <button className="btn btn-ghost" style={{ minHeight: '2.2rem' }} onClick={async () => { await verifyRecitation(r.id).catch(() => undefined); onChanged(); }}><Check className="w-4 h-4" />{t('Угулду')}</button>
                        </div>
                    ))}
                </div>
            )}

            {adding && <NewPlan memberId={memberId} track={track} onDone={() => { setAdding(false); onChanged(); }} />}
            {open.length === 0 && !adding && <p className="plans-empty">{track === 'hifz' ? t('Жаттоо планы жок. Кайсы сүрөнү же хадисти жаттайсыз?') : track === 'reading' ? t('Куран окуу планы жок. Мисалы, бир айда бир хатм же жумасына бир пара.') : t('Китеп планы жок. Азыр эмне окуп жатасыз?')}</p>}
            <ul>{open.map(v => <PlanCard key={v.plan.id} v={v} events={events(v.plan.id)} entries={entries(v)} staff={staff} readOnly={readOnly} onChanged={onChanged} />)}</ul>
            {closed.length > 0 && (
                <>
                    <button className="plans-closed" onClick={() => setShowClosed(s => !s)} aria-expanded={showClosed}>{t('Бүткөн жана ташталган · {0}', closed.length)}<ChevronDown className="w-3.5 h-3.5" /></button>
                    {showClosed && <ul>{closed.map(v => <PlanCard key={v.plan.id} v={v} events={events(v.plan.id)} entries={entries(v)} staff={staff} readOnly={readOnly} onChanged={onChanged} />)}</ul>}
                </>
            )}
        </div>
    );
};

// ---------------------------------------------------------------- the captain's and admin's overview
/** The house's plans as a desk: what to do now (recitations to hear, plans
 *  that need a word), then everyone as a card with their plans as bars. A
 *  tap opens that person's plans. Everyone at the desk can look through every
 *  house; a captain acts (hears a recitation, changes a plan) only in their
 *  own, the admin in any. The database holds the same rule. */
type Lens = 'all' | 'attention' | 'waiting' | 'none';
export const PlansBoard: React.FC<{ data: DataFile; houseId: string | null; onChanged: () => void; onRecord: () => void; onClose: () => void }> = ({ data, houseId: own, onChanged, onRecord, onClose }) => {
    const latest = data.weeks[data.weeks.length - 1];
    // My own house first, then the others.
    const houses = useMemo(() => (latest ? [...latest.teams].sort((a, b) => Number(b.id === own) - Number(a.id === own)) : []), [latest, own]);
    const [house, setHouse] = useState(own ?? houses[0]?.id ?? '');
    const canAct = !own || house === own;
    const [openId, setOpenId] = useState<string | null>(null);
    const [lens, setLens] = useState<Lens>('all');
    const [busy, setBusy] = useState<number | null>(null);
    const j = data.jattoo;
    const day = today();
    const members = useMemo(() => houses.find(h => h.id === house)?.members ?? [], [houses, house]);
    const people = useMemo(() => members.map(m => {
        const views = (j?.goals ?? []).filter(g => g.memberId === m.id).map(g => planView(g, j?.records ?? [], j?.log ?? [], day));
        return { m, s: planSummary(j, m.id, day), open: views.filter(v => v.state !== 'done' && v.state !== 'dropped').sort((a, b) => attention(b) - attention(a)) };
    }).sort((a, b) => b.s.score - a.s.score || b.s.active - a.s.active || a.m.name.localeCompare(b.m.name)), [members, j, day]);
    const totals = people.reduce((acc, p) => ({ active: acc.active + p.s.active, late: acc.late + p.s.late, waiting: acc.waiting + p.s.waiting, done: acc.done + p.s.done }), { active: 0, late: 0, waiting: 0, done: 0 });
    const ids = new Set(members.map(m => m.id));
    const nameOf = (id: string) => members.find(m => m.id === id)?.name ?? '';
    const toHear = (j?.records ?? []).filter(r => ids.has(r.memberId) && r.verified === false).sort((a, b) => a.recitedOn.localeCompare(b.recitedOn));
    const needWord = people.flatMap(p => p.open.filter(v => v.state === 'overdue' || v.state === 'behind' || v.state === 'stalled').map(v => ({ m: p.m, v }))).slice(0, 6);
    const shown = people.filter(p => lens === 'all' || (lens === 'attention' ? p.s.late > 0 : lens === 'waiting' ? p.s.waiting > 0 : p.s.active === 0));
    const without = people.filter(p => p.s.active === 0).length;
    const hear = async (id: number) => { setBusy(id); await verifyRecitation(id).catch(() => undefined); setBusy(null); onChanged(); };
    const open = (id: string) => { setOpenId(openId === id ? null : id); };

    return (
        <Sheet title={t('Пландар')} onClose={onClose} width="54rem">
            <div className="pb px-4 sm:px-7 py-5">
                {houses.length > 1 && (
                    <div className="pb-houses" role="tablist">
                        {houses.map(h => <button key={h.id} role="tab" aria-selected={house === h.id} data-on={house === h.id || undefined} data-own={h.id === own || undefined} onClick={() => { setHouse(h.id); setOpenId(null); setLens('all'); }}>{h.name}</button>)}
                    </div>
                )}
                {!canAct && <p className="pb-look"><Eye className="w-4 h-4" />{t('Башка үйдүн пландары, көрүү үчүн гана.')}</p>}
                {/* The holy months: the month challenge first, then the year's plans. */}
                <ChallengeDesk key={house} people={members.map(m => ({ id: m.id, name: m.name }))} canAct={canAct} selfId={own && house === own ? members.find(m => m.role === 'imam')?.id ?? null : null} />

                {/* The house in four numbers, each one a filter. */}
                <div className="pb-figs">
                    {([['all', totals.active, t('иштеп жаткан план')], ['attention', totals.late, t('көңүл керек')], ['waiting', totals.waiting, t('угула элек')], ['none', without, t('планы жок адам')]] as Array<[Lens, number, string]>).map(([k, n, l]) => (
                        <button key={k} type="button" data-lens={k} data-on={lens === k || undefined} data-zero={!n || undefined} onClick={() => setLens(lens === k && k !== 'all' ? 'all' : k)}>
                            <b className="font-display tabular">{n}</b><span>{l}</span>
                        </button>
                    ))}
                </div>

                {/* What to do now. */}
                {(toHear.length > 0 || needWord.length > 0) && (
                    <div className="pb-now">
                        {toHear.length > 0 && (
                            <section className="pb-lane is-hear">
                                <div className="pb-lane-h"><Ear className="w-4 h-4" />{t('Угуп бериңиз')}<span className="tabular">{toHear.length}</span></div>
                                <ul>
                                    {toHear.slice(0, 6).map(r => (
                                        <li key={r.id}>
                                            <KindIcon kind={r.category} size="sm" />
                                            <span className="min-w-0 flex-1"><b>{nameOf(r.memberId)}</b><small>{r.category === 'quran' ? `${r.title} ${r.ayahFrom}–${r.ayahTo}` : r.title} · {dateLabel(r.recitedOn)}</small></span>
                                            {canAct ? <button type="button" className="pb-heard" disabled={busy === r.id} onClick={() => hear(r.id)}><Check className="w-4 h-4" />{t('Угулду')}</button>
                                                : <span className="pb-pct">{t('угула элек')}</span>}
                                        </li>
                                    ))}
                                </ul>
                                {toHear.length > 6 && <p className="pb-lane-more">{t('Дагы {0}', toHear.length - 6)}</p>}
                            </section>
                        )}
                        {needWord.length > 0 && (
                            <section className="pb-lane is-word">
                                <div className="pb-lane-h"><MessageCircleWarning className="w-4 h-4" />{t('Бир ооз сөз керек')}<span className="tabular">{needWord.length}</span></div>
                                <ul>
                                    {needWord.map(({ m, v }) => (
                                        <li key={v.plan.id}>
                                            <KindIcon kind={kindOfGoal(v.plan)} size="sm" />
                                            <button type="button" className="min-w-0 flex-1 text-left" onClick={() => open(m.id)}><b>{m.name}</b><small>{v.plan.title || subtitle(v)} · <em style={{ color: PLAN_STATE[v.state].tone }}>{PLAN_STATE[v.state].label()}</em></small></button>
                                            <span className="pb-pct tabular">{Math.round(v.pct)}%</span>
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        )}
                    </div>
                )}

                {/* Everyone. */}
                <div className="pb-people-h eyebrow">{lens === 'all' ? t('Үйдүн адамдары') : lens === 'attention' ? t('Көңүл керек') : lens === 'waiting' ? t('Угула элек') : t('Планы жок')}<span className="tabular">{shown.length}</span></div>
                {shown.length === 0 && <p className="plans-empty">{t('Бул тандоо боюнча эч ким жок.')}</p>}
                <ul className="pb-people">
                    {shown.map(({ m, s, open: views }) => {
                        const isOpen = openId === m.id;
                        return (
                            <li key={m.id} className="pb-person" data-open={isOpen || undefined} data-late={s.late > 0 || undefined}>
                                <button type="button" className="pb-person-top" onClick={() => open(m.id)} aria-expanded={isOpen}>
                                    <Avatar name={m.name} role={m.role} photoUrl={m.photoUrl} size="md" />
                                    <span className="min-w-0 flex-1 text-left">
                                        <span className="pb-name font-display">{m.name}</span>
                                        <span className="pb-tags">
                                            {s.waiting > 0 && <i className="is-wait">{t('{0} угула элек', s.waiting)}</i>}
                                            {s.late > 0 && <i className="is-late">{t('{0} артта', s.late)}</i>}
                                            {s.done > 0 && <i className="is-done">{t('{0} бүттү', s.done)}</i>}
                                            {s.active === 0 && <i>{t('план жок')}</i>}
                                        </span>
                                    </span>
                                    <ChevronDown className="w-4 h-4 flex-shrink-0 transition-transform" style={{ transform: isOpen ? 'rotate(180deg)' : undefined, color: 'var(--gold)' }} />
                                </button>
                                {!isOpen && views.length > 0 && (
                                    <ul className="pb-bars">
                                        {views.slice(0, 3).map(v => (
                                            <li key={v.plan.id} data-state={v.state}>
                                                <KindIcon kind={kindOfGoal(v.plan)} size="sm" />
                                                <span className="pb-bar-t">{v.plan.title || subtitle(v)}</span>
                                                <span className="pb-bar"><i style={{ width: `${Math.min(100, v.pct)}%`, background: PLAN_STATE[v.state].tone }} /></span>
                                                <span className="pb-pct tabular">{Math.round(v.pct)}%</span>
                                            </li>
                                        ))}
                                        {views.length > 3 && <li className="pb-bars-more">{t('+{0} план', views.length - 3)}</li>}
                                    </ul>
                                )}
                                {isOpen && <div className="board-open"><PlanList data={data} memberId={m.id} staff readOnly={!canAct} onChanged={onChanged} /></div>}
                            </li>
                        );
                    })}
                </ul>
                {canAct && <button className="pb-record" onClick={onRecord}><Plus className="w-4 h-4" />{t('Пландан тышкары жатка айтып бергенин жазуу')}</button>}
            </div>
        </Sheet>
    );
};
