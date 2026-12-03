// #/notes — the notes book: a person's own notes, kept with the calendar (on
// this device and, with an account, on every device). A note has a title,
// its text, a colour, tags, and can be pinned; lines written "[ ] …" are a
// checklist, ticked with a tap. New notes can start from a template made for
// the way people here write: a day's journal, a lesson or khutbah, a book.
// #/notes/<id> opens one note.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, ListChecks, Pin, PinOff, Plus, Search, Tag, Trash2, X, CalendarDays, BookOpen, Feather, Mic, FileText, CalendarPlus, MoreHorizontal, Copy, Share2 } from 'lucide-react';
import type { Theme } from '../theme';
import { dateLocale, t } from '../i18n';
import { AppFrame } from './AppFrame';
import { go } from './route';
import type { CalendarStore, Doc, DocColor } from './fasting';
import { CHECK, docChecks, docsOf, editDoc, loadCalendar, newDoc, addTask, removeDoc, saveCalendar, toggleCheckLine } from './fasting';
import { DOC_COLORS } from '../utils/calendarStore';

const useStore = () => {
    const [store, setStore] = useState<CalendarStore>(loadCalendar);
    useEffect(() => {
        const on = () => setStore(loadCalendar());
        window.addEventListener('tdjamaat-calendar', on);
        window.addEventListener('storage', on);
        return () => { window.removeEventListener('tdjamaat-calendar', on); window.removeEventListener('storage', on); };
    }, []);
    return store;
};
const save = (fn: (s: CalendarStore) => CalendarStore) => saveCalendar(fn(loadCalendar()));

/** What can be done to a note right from the list: pin, colour, copy, share, delete. */
const NoteMenu: React.FC<{ doc: Doc }> = ({ doc }) => {
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!open) return;
        const off = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
        document.addEventListener('mousedown', off);
        return () => document.removeEventListener('mousedown', off);
    }, [open]);
    const act = (fn: () => void) => { fn(); setOpen(false); };
    const text = `${doc.title}\n\n${doc.body}`.trim();
    return (
        <div className="note-menu" ref={ref}>
            <button type="button" className="note-menu-b" onClick={() => setOpen(o => !o)} aria-label={t('Аракеттер')} aria-expanded={open}><MoreHorizontal className="w-4 h-4" /></button>
            {open && (
                <div className="note-menu-list pop-in" role="menu">
                    <button role="menuitem" onClick={() => act(() => save(s => editDoc(s, doc.id, { pinned: !doc.pinned })))}>{doc.pinned ? <PinOff className="w-4 h-4" /> : <Pin className="w-4 h-4" />}{doc.pinned ? t('Бекитүүнү алуу') : t('Бекитүү')}</button>
                    <div className="note-menu-colors">{DOC_COLORS.map(c => <button key={c} type="button" data-color={c} data-on={doc.color === c || undefined} aria-label={c} onClick={() => act(() => save(s => editDoc(s, doc.id, { color: c as DocColor })))} />)}</div>
                    <button role="menuitem" onClick={() => act(() => save(s => newDoc(s, { title: doc.title ? `${doc.title} (${t('көчүрмө')})` : '', body: doc.body, color: doc.color, tags: doc.tags }).store))}><Copy className="w-4 h-4" />{t('Көчүрмөсүн жасоо')}</button>
                    <button role="menuitem" onClick={() => act(() => { if (navigator.share) navigator.share({ text }).catch(() => undefined); else navigator.clipboard?.writeText(text).catch(() => undefined); })}><Share2 className="w-4 h-4" />{t('Бөлүшүү')}</button>
                    <button role="menuitem" className="is-danger" onClick={() => act(() => { if (window.confirm(t('Бул жазманы өчүрөсүзбү?'))) save(s => removeDoc(s, doc.id)); })}><Trash2 className="w-4 h-4" />{t('Өчүрүү')}</button>
                </div>
            )}
        </div>
    );
};

const KY_MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const when = (ms: number) => {
    const d = new Date(ms), now = new Date();
    if (d.toDateString() === now.toDateString()) return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    return dateLocale() ? d.toLocaleDateString(dateLocale()!, { day: 'numeric', month: 'short' }) : `${d.getDate()}-${KY_MONTHS[d.getMonth()]}`;
};
const todayLine = () => { const d = new Date(); return dateLocale() ? d.toLocaleDateString(dateLocale()!, { weekday: 'long', day: 'numeric', month: 'long' }) : `${d.getDate()}-${KY_MONTHS[d.getMonth()]}`; };

const COLOR_NAME: Record<DocColor, () => string> = {
    plain: () => t('Ак'), gold: () => t('Алтын'), green: () => t('Жашыл'), blue: () => t('Көк'), rose: () => t('Кызгылт'), violet: () => t('Кызгылтым көк')
};

/** Ways to begin a note: each fills the title and the first lines. */
const TEMPLATES: Array<{ key: string; icon: React.ComponentType<{ className?: string; strokeWidth?: number }>; label: () => string; sub: () => string; make: () => Partial<Doc> }> = [
    { key: 'blank', icon: FileText, label: () => t('Бош жазма'), sub: () => t('ой, идея, эскертүү'), make: () => ({}) },
    { key: 'list', icon: ListChecks, label: () => t('Тизме'), sub: () => t('белгилей турган иштер'), make: () => ({ title: t('Тизме'), body: '[ ] \n[ ] \n[ ] ', color: 'green' }) },
    { key: 'journal', icon: Feather, label: () => t('Күндүн дептери'), sub: () => t('шүгүр, сабак, эртеңки ниет'), make: () => ({ title: todayLine(), color: 'gold', tags: [t('дептер')], body: `${t('Бүгүн эмнеге шүгүр кылам:')}\n— \n\n${t('Бүгүн эмнени үйрөндүм:')}\n— \n\n${t('Эртеңки ниетим:')}\n[ ] ` }) },
    { key: 'lesson', icon: Mic, label: () => t('Сабак же хутба'), sub: () => t('ким, тема, негизги ойлор'), make: () => ({ title: t('Сабак: '), color: 'blue', tags: [t('сабак')], body: `${t('Ким:')} \n${t('Тема:')} \n\n${t('Негизги ойлор:')}\n— \n— \n\n${t('Аят же хадис:')}\n\n${t('Иш жүзүндө эмне кылам:')}\n[ ] ` }) },
    { key: 'book', icon: BookOpen, label: () => t('Китептен'), sub: () => t('китеп, автор, ойлор, цитаталар'), make: () => ({ title: t('Китеп: '), color: 'violet', tags: [t('китеп')], body: `${t('Автору:')} \n${t('Бет:')} \n\n${t('Негизги ойлор:')}\n— \n\n${t('Жаккан саптар:')}\n«»` }) }
];

/** The notes by time: pinned first, then today, the last seven days, earlier. */
const groupsOf = <T extends { pinned: boolean; at: number }>(list: T[], byTime: boolean): Array<{ key: string; title: string; items: T[] }> => {
    if (!byTime) return [{ key: 'all', title: '', items: list }];
    const start = new Date(); start.setHours(0, 0, 0, 0);
    const day = start.getTime(), week = day - 6 * 864e5;
    const out = [
        { key: 'pin', title: t('Бекитилген'), items: list.filter(d => d.pinned) },
        { key: 'today', title: t('Бүгүн'), items: list.filter(d => !d.pinned && d.at >= day) },
        { key: 'week', title: t('Ушул апта'), items: list.filter(d => !d.pinned && d.at < day && d.at >= week) },
        { key: 'older', title: t('Мурда'), items: list.filter(d => !d.pinned && d.at < week) }
    ].filter(g => g.items.length);
    // one group alone needs no heading
    return out.length === 1 ? [{ ...out[0], title: '' }] : out;
};

export const NotesPage: React.FC<{ arg: string | null; theme: Theme; onToggleTheme: () => void }> = ({ arg, theme, onToggleTheme }) => {
    const store = useStore();
    if (arg && store.docs[arg] && !store.docs[arg].gone) return <NoteEditor doc={store.docs[arg]} theme={theme} onToggleTheme={onToggleTheme} />;
    return <NotesList store={store} theme={theme} onToggleTheme={onToggleTheme} />;
};

/* ── the list ──────────────────────────────────────────────────────────── */

const NotesList: React.FC<{ store: CalendarStore; theme: Theme; onToggleTheme: () => void }> = ({ store, theme, onToggleTheme }) => {
    const [q, setQ] = useState('');
    const [tag, setTag] = useState<string>('');
    const [picking, setPicking] = useState(false);
    const docs = docsOf(store);
    const tags = useMemo(() => [...new Set(docs.flatMap(d => d.tags))].sort(), [docs]);
    const needle = q.trim().toLowerCase();
    const shown = docs
        .filter(d => (!tag || (tag === '📌' ? d.pinned : d.tags.includes(tag))) && (!needle || `${d.title}\n${d.body}\n${d.tags.join(' ')}`.toLowerCase().includes(needle)))
        .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.at - a.at);
    // Today's journal: the one written today, or a new one.
    const journal = () => {
        const title = todayLine();
        const found = docs.find(d => d.title === title && d.tags.includes(t('дептер')));
        if (found) { go(`#/notes/${found.id}`); return; }
        create(TEMPLATES.find(x => x.key === 'journal')!.make);
    };
    const create = (make: () => Partial<Doc>) => {
        const before = loadCalendar();
        const { store: next, id } = newDoc(before, make());
        saveCalendar(next);
        go(`#/notes/${id}`);
    };
    return (
        <AppFrame page="notes" title={t('Жазмалар')} kicker={t('Өз дептериңиз')} sub={docs.length ? t('{0} жазма', docs.length) : undefined} theme={theme} onToggleTheme={onToggleTheme}>
            <div className="max-w-[60rem] mx-auto pt-6">
                <div className="notes-bar">
                    <label className="dm-search flex-1"><Search className="w-[1.1rem] h-[1.1rem] flex-shrink-0" /><input value={q} onChange={e => setQ(e.target.value)} placeholder={t('Жазмалардан издөө')} aria-label={t('Жазмалардан издөө')} />{q && <button type="button" onClick={() => setQ('')} aria-label={t('Тазалоо')}><X className="w-4 h-4" /></button>}</label>
                    <button type="button" className="notes-journal" onClick={journal} title={t('Бүгүнкү дептер')}><Feather className="w-4 h-4" /><span>{t('Бүгүнкү дептер')}</span></button>
                    <button type="button" className="notes-new" onClick={() => setPicking(p => !p)} aria-expanded={picking}><Plus className="w-5 h-5" /><span>{t('Жаңы')}</span></button>
                </div>
                {picking && (
                    <div className="notes-templates pop-in">
                        {TEMPLATES.map(tp => (
                            <button key={tp.key} type="button" onClick={() => create(tp.make)}>
                                <tp.icon className="w-5 h-5" strokeWidth={1.5} />
                                <span><b>{tp.label()}</b><small>{tp.sub()}</small></span>
                            </button>
                        ))}
                    </div>
                )}
                {(tags.length > 0 || docs.some(d => d.pinned)) && (
                    <div className="dm-houses notes-tags" role="radiogroup" aria-label={t('Белгилер')}>
                        <button role="radio" aria-checked={!tag} data-on={!tag || undefined} onClick={() => setTag('')}>{t('Баары')}</button>
                        {docs.some(d => d.pinned) && <button role="radio" aria-checked={tag === '📌'} data-on={tag === '📌' || undefined} onClick={() => setTag(tag === '📌' ? '' : '📌')}><Pin className="w-3.5 h-3.5 inline -mt-0.5" /> {t('Бекитилген')}</button>}
                        {tags.map(x => <button key={x} role="radio" aria-checked={tag === x} data-on={tag === x || undefined} onClick={() => setTag(tag === x ? '' : x)}>#{x}</button>)}
                    </div>
                )}

                {docs.length === 0 ? (
                    <div className="notes-empty">
                        <Feather className="w-8 h-8" strokeWidth={1.2} />
                        <h2 className="font-display">{t('Биринчи жазмаңыз')}</h2>
                        <p>{t('Ойлоруңуз, сабактар, тизмелер, күндүн дептери. Баары ушул жерде, ар бир түзмөгүңүздө.')}</p>
                        <div className="notes-templates">
                            {TEMPLATES.map(tp => (
                                <button key={tp.key} type="button" onClick={() => create(tp.make)}>
                                    <tp.icon className="w-5 h-5" strokeWidth={1.5} />
                                    <span><b>{tp.label()}</b><small>{tp.sub()}</small></span>
                                </button>
                            ))}
                        </div>
                    </div>
                ) : shown.length === 0 ? (
                    <p className="py-10 text-center italic" style={{ color: 'var(--text-muted)' }}>{t('Эч нерсе табылган жок.')}</p>
                ) : (
                    <>
                        {/* Without a search or a tag, the notes by time: pinned, today, this week, earlier. */}
                        {groupsOf(shown, !tag && !q.trim()).map(g => (
                            <section key={g.key} className="notes-group">
                                {g.title && <h3 className="notes-group-h"><span>{g.title}</span><i /><b className="tabular">{g.items.length}</b></h3>}
                                <ul className="notes-grid">
                                    {g.items.map(d => {
                            const c = docChecks(d.body);
                            const preview = d.body.split('\n').map(l => l.replace(CHECK, (_m, x: string, rest: string) => `${x.toLowerCase() === 'x' ? '☑' : '☐'} ${rest}`)).filter(l => l.trim()).slice(0, 6).join('\n');
                            return (
                                <li key={d.id} className="note-cell">
                                    <NoteMenu doc={d} />
                                    <button type="button" className="note-card" data-color={d.color} onClick={() => go(`#/notes/${d.id}`)}>
                                        {d.pinned && <Pin className="note-card-pin w-3.5 h-3.5" />}
                                        <span className="note-card-t">{d.title || t('Аталышы жок')}</span>
                                        {preview && <span className="note-card-b">{preview}</span>}
                                        <span className="note-card-f">
                                            {c.all > 0 && <span className="note-card-c"><span className="note-card-track"><i style={{ width: `${(c.done / c.all) * 100}%` }} /></span><b className="tabular">{c.done}/{c.all}</b></span>}
                                            {d.tags.slice(0, 2).map(x => <em key={x}>#{x}</em>)}
                                            <span className="ml-auto tabular">{when(d.at)}</span>
                                        </span>
                                    </button>
                                </li>
                            );
                        })}
                                </ul>
                            </section>
                        ))}
                    </>
                )}
                <p className="text-[0.78rem] italic text-center mt-10" style={{ color: 'var(--text-muted)' }}>{t('Жазмалар ушул түзмөктө сакталат. Аккаунтка кирсеңиз, ар бир түзмөгүңүздө бирдей болот.')}</p>
            </div>
        </AppFrame>
    );
};

/* ── one note ──────────────────────────────────────────────────────────── */

const NoteEditor: React.FC<{ doc: Doc; theme: Theme; onToggleTheme: () => void }> = ({ doc, theme, onToggleTheme }) => {
    const [title, setTitle] = useState(doc.title);
    const [body, setBody] = useState(doc.body);
    const [editing, setEditing] = useState(() => !doc.body.trim() || Date.now() - doc.created < 15000);
    const [tagText, setTagText] = useState('');
    const [savedAt, setSavedAt] = useState(doc.at);
    const area = useRef<HTMLTextAreaElement>(null);
    // Saves itself a moment after each change.
    useEffect(() => {
        if (title === doc.title && body === doc.body) return;
        const h = window.setTimeout(() => { save(s => editDoc(s, doc.id, { title, body })); setSavedAt(Date.now()); }, 450);
        return () => window.clearTimeout(h);
    }, [title, body, doc.id, doc.title, doc.body]);
    useEffect(() => { const el = area.current; if (el) { el.style.height = 'auto'; el.style.height = `${Math.max(el.scrollHeight, 260)}px`; } }, [body, editing]);
    const flushAnd = (then: () => void) => { save(s => editDoc(s, doc.id, { title, body })); then(); };
    const c = docChecks(body);
    // The unticked checklist lines with words in them: what can go to today's plan.
    const planLines = body.split('\n').map(l => CHECK.exec(l)).filter((m): m is RegExpExecArray => !!m && m[1] === ' ' && !!m[2].trim()).map(m => m[2].trim());
    const [sent, setSent] = useState(0);
    const words = body.trim() ? body.trim().split(/\s+/).length : 0;
    const insert = (text: string) => {
        const el = area.current;
        if (!el) { setBody(b => `${b}${b && !b.endsWith('\n') ? '\n' : ''}${text}`); setEditing(true); return; }
        const a = el.selectionStart ?? body.length, b = el.selectionEnd ?? body.length;
        const before = body.slice(0, a), after = body.slice(b);
        const lead = before && !before.endsWith('\n') ? '\n' : '';
        const next = `${before}${lead}${text}${after}`;
        setBody(next);
        window.setTimeout(() => { el.focus(); const p = before.length + lead.length + text.length; el.setSelectionRange(p, p); }, 0);
    };
    const addTag = () => { const x = tagText.trim().replace(/^#/, '').toLowerCase(); if (!x || doc.tags.includes(x)) { setTagText(''); return; } save(s => editDoc(s, doc.id, { tags: [...doc.tags, x].slice(0, 8) })); setTagText(''); };
    return (
        <AppFrame page="notes" title={title || t('Жазма')} back="#/notes" theme={theme} onToggleTheme={onToggleTheme} ownBar>
            <div className="max-w-[44rem] mx-auto pt-4 pb-24">
                <div className="note-top">
                    <button type="button" className="note-back" onClick={() => flushAnd(() => go('#/notes'))}><ArrowLeft className="w-4 h-4" />{t('Жазмалар')}</button>
                    <span className="note-saved"><Check className="w-3.5 h-3.5" />{t('Сакталды')} · {when(savedAt)}</span>
                </div>
                <article className="note-paper" data-color={doc.color}>
                    <input className="note-title font-display" value={title} onChange={e => setTitle(e.target.value)} placeholder={t('Аталышы')} aria-label={t('Аталышы')} />
                    <div className="note-meta">
                        <span>{t('Түзүлгөн: {0}', when(doc.created))}</span>
                        {c.all > 0 && <span className="tabular">{t('{0} / {1} белгиленди', c.done, c.all)}</span>}
                        <span className="tabular">{t('{0} сөз', words)}</span>
                    </div>
                    {editing ? (
                        <textarea ref={area} className="note-body" value={body} onChange={e => setBody(e.target.value)} placeholder={t('Жазыңыз… «[ ]» менен башталган сап белгиленүүчү тизме болот.')} aria-label={t('Жазма')} autoFocus={!doc.body} />
                    ) : (
                        <div className="note-view" onClick={e => { if ((e.target as HTMLElement).closest('button')) return; setEditing(true); }}>
                            {body.split('\n').map((line, i) => {
                                const m = CHECK.exec(line);
                                if (m) return (
                                    <button key={i} type="button" className="note-check" data-on={m[1].toLowerCase() === 'x' || undefined} onClick={() => setBody(b => toggleCheckLine(b, i))}>
                                        <span className="note-check-box">{m[1].toLowerCase() === 'x' && <Check className="w-3 h-3" strokeWidth={3} />}</span><span>{m[2] || ' '}</span>
                                    </button>
                                );
                                return <p key={i} className={line.startsWith('— ') || line.startsWith('- ') ? 'is-dash' : ''}>{line || ' '}</p>;
                            })}
                            <span className="note-tap">{t('Өзгөртүү үчүн басыңыз')}</span>
                        </div>
                    )}
                </article>

                {/* The tools: the checklist, the date, the colour, pin, tags. */}
                <div className="note-tools">
                    <button type="button" onClick={() => { setEditing(true); insert('[ ] '); }}><ListChecks className="w-4 h-4" />{t('Белгилей турган сап')}</button>
                    <button type="button" onClick={() => { setEditing(true); insert(`${todayLine()}: `); }}><CalendarDays className="w-4 h-4" />{t('Бүгүнкү күн')}</button>
                    <button type="button" onClick={() => setEditing(e => !e)}>{editing ? <><Check className="w-4 h-4" />{t('Даяр')}</> : <><FileText className="w-4 h-4" />{t('Өзгөртүү')}</>}</button>
                    {(planLines.length > 0 || sent > 0) && <button type="button" disabled={sent > 0} onClick={() => { save(s => planLines.reduce((acc, x) => addTask(acc, new Date(), x), s)); setSent(planLines.length); }}><CalendarPlus className="w-4 h-4" />{sent ? t('{0} иш планга кошулду', sent) : t('Бүгүнкү планга ({0})', planLines.length)}</button>}
                    <button type="button" onClick={() => save(s => editDoc(s, doc.id, { pinned: !doc.pinned }))}>{doc.pinned ? <><PinOff className="w-4 h-4" />{t('Бекитүүнү алуу')}</> : <><Pin className="w-4 h-4" />{t('Бекитүү')}</>}</button>
                </div>
                <div className="note-colors" role="radiogroup" aria-label={t('Түсү')}>
                    {DOC_COLORS.map(cl => <button key={cl} type="button" role="radio" aria-checked={doc.color === cl} data-color={cl} data-on={doc.color === cl || undefined} title={COLOR_NAME[cl]()} aria-label={COLOR_NAME[cl]()} onClick={() => save(s => editDoc(s, doc.id, { color: cl }))} />)}
                </div>
                <div className="note-tagline">
                    <Tag className="w-4 h-4 flex-shrink-0" style={{ color: 'var(--text-muted)' }} />
                    {doc.tags.map(x => <button key={x} type="button" className="note-tag" onClick={() => save(s => editDoc(s, doc.id, { tags: doc.tags.filter(y => y !== x) }))} title={t('Алып салуу')}>#{x}<X className="w-3 h-3" /></button>)}
                    <input value={tagText} onChange={e => setTagText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag(); } }} onBlur={addTag} placeholder={t('белги кошуу')} aria-label={t('белги кошуу')} />
                </div>
                <button type="button" className="note-delete" onClick={() => { if (window.confirm(t('Бул жазманы өчүрөсүзбү?'))) { save(s => removeDoc(s, doc.id)); go('#/notes'); } }}><Trash2 className="w-4 h-4" />{t('Жазманы өчүрүү')}</button>
            </div>
        </AppFrame>
    );
};
