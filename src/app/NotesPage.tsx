// #/notes — the notes book. Everything is a file: a page of text, a page
// written by hand (iPad and pencil), or a folder; a page can hold pages too,
// as in Notion. #/notes/<id> opens one (a folder opens to what is inside).
// Kept with the calendar, on this device and, with an account, on every
// device; handwriting is kept apart (utils/ink.ts).
import React, { Suspense, createContext, lazy, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { shareText } from '../utils/shareText';
import { ArrowLeft, Check, ClipboardCopy, LayoutGrid, List as ListIcon, AlignLeft, Maximize2, Type as TypeIcon, RotateCcw, Undo2, ChevronRight, Copy, CalendarPlus, FileText, Folder, FolderInput, Feather, ListChecks, MoreHorizontal, Mic, PenLine, Pin, PinOff, Plus, Search, Share2, Tag, Trash2, X, BookOpen } from 'lucide-react';
import type { Theme } from '../theme';
import { dateLocale, t } from '../i18n';
import { AppFrame } from './AppFrame';
import { go } from './route';
import type { CalendarStore, Doc, DocColor, Paper } from './fasting';
import { CHECK, TRASH_DAYS, addTask, alive, childrenOf, descendantsOf, docChecks, docsOf, editDoc, emptyTrash, loadCalendar, moveDoc, newDoc, pathOf, placeDoc, restoreDoc, saveCalendar, trashDoc, trashOf } from './fasting';
import type { DropAt } from './notes/drag';
import { useDocDrag } from './notes/drag';
import { DOC_COLORS, PAPERS } from '../utils/calendarStore';
import { dropInk, inkOf } from '../utils/ink';
import { BlockEditor } from './notes/BlockEditor';
import { DocMark, MovePicker, NotesTree } from './notes/NotesTree';
import { withReload } from '../lazyLoad';
import { QuickFind } from './notes/QuickFind';
import { outlineOf, parseBlocks } from './notes/blocks';
import type { NoteFont, NotesView } from './notes/noteStyle';
import { loadView, saveView, setStyle, useNoteStyle } from './notes/noteStyle';

const InkPage = lazy(() => withReload(() => import('./notes/InkPage'))().then(m => ({ default: m.InkPage })));

const useStore = () => {
    const [store, setStore] = useState<CalendarStore>(loadCalendar);
    useEffect(() => {
        const on = () => setStore(loadCalendar());
        window.addEventListener('tdjamaat-calendar', on);
        window.addEventListener('tdjamaat-cloud', on);
        window.addEventListener('storage', on);
        return () => { window.removeEventListener('tdjamaat-calendar', on); window.removeEventListener('tdjamaat-cloud', on); window.removeEventListener('storage', on); };
    }, []);
    return store;
};
const save = (fn: (s: CalendarStore) => CalendarStore) => saveCalendar(fn(loadCalendar()));
/** Where a note was dropped: before or after another, or inside it. */
const dropDoc = ({ id, target, zone }: DropAt) => save(s => {
    if (zone === 'into') return placeDoc(s, id, target, Number.MAX_SAFE_INTEGER);
    const near = target ? s.docs[target] : null;
    if (!near) return s;
    const parent = near.parent && alive(s.docs[near.parent]) ? near.parent : null;
    const row = childrenOf(s, parent).filter(x => x.id !== id);
    const i = row.findIndex(x => x.id === near.id);
    return placeDoc(s, id, parent, zone === 'after' ? i + 1 : i);
});
/** Emptied for good: the notes go, and their handwriting with them. */
const purge = (all: boolean) => { const { store, ids } = emptyTrash(loadCalendar(), all); if (ids.length) { dropInk(ids); saveCalendar(store); } };

/* Removing a note puts it in the trash and offers to undo it, for a few
   seconds, at the bottom of the screen. */
type Trashed = { id: string; title: string } | null;
const TrashCtx = createContext<(id: string) => void>(() => undefined);
const useTrash = () => useContext(TrashCtx);
/** Quick find (Ctrl/Cmd+K), from any button that asks for it. */
const FindCtx = createContext<() => void>(() => undefined);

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
const PAPER_NAME: Record<Paper, () => string> = { plain: () => t('Таза'), lined: () => t('Сызыктуу'), grid: () => t('Торчолуу'), dots: () => t('Чекиттүү') };
const ICONS = ['📖', '🕌', '🌙', '⭐', '🤲', '📿', '✍️', '💡', '🎯', '📚', '🗂️', '🏠', '💼', '🌿', '❤️', '🕰️'];

/** Ways to begin: each fills the title and the first lines. */
const TEMPLATES: Array<{ key: string; icon: React.ComponentType<{ className?: string; strokeWidth?: number }>; label: () => string; sub: () => string; make: () => Partial<Doc> }> = [
    { key: 'list', icon: ListChecks, label: () => t('Тизме'), sub: () => t('белгилей турган иштер'), make: () => ({ title: t('Тизме'), body: '[ ] \n[ ] \n[ ] ', color: 'green' }) },
    { key: 'journal', icon: Feather, label: () => t('Күндүн дептери'), sub: () => t('шүгүр, сабак, эртеңки ниет'), make: () => ({ title: todayLine(), color: 'gold', tags: [t('дептер')], body: `## ${t('Бүгүн эмнеге шүгүр кылам')}\n- \n\n## ${t('Бүгүн эмнени үйрөндүм')}\n- \n\n## ${t('Эртеңки ниетим')}\n[ ] ` }) },
    { key: 'lesson', icon: Mic, label: () => t('Сабак же хутба'), sub: () => t('ким, тема, негизги ойлор'), make: () => ({ title: t('Сабак: '), color: 'blue', tags: [t('сабак')], body: `${t('Ким:')} \n${t('Тема:')} \n\n## ${t('Негизги ойлор')}\n- \n- \n\n## ${t('Аят же хадис')}\n> \n\n## ${t('Иш жүзүндө эмне кылам')}\n[ ] ` }) },
    { key: 'book', icon: BookOpen, label: () => t('Китептен'), sub: () => t('китеп, автор, ойлор, цитаталар'), make: () => ({ title: t('Китеп: '), color: 'violet', tags: [t('китеп')], body: `${t('Автору:')} \n${t('Бет:')} \n\n## ${t('Негизги ойлор')}\n- \n\n## ${t('Жаккан саптар')}\n> ` }) }
];

const create = (init: Partial<Doc>) => {
    const { store, id } = newDoc(loadCalendar(), init);
    saveCalendar(store);
    go(`#/notes/${id}`);
};

export const NotesPage: React.FC<{ arg: string | null; theme: Theme; onToggleTheme: () => void }> = ({ arg, theme, onToggleTheme }) => {
    const store = useStore();
    const doc = arg && alive(store.docs[arg]) ? store.docs[arg] : null;
    const [undo, setUndo] = useState<Trashed>(null);
    // What has been in the trash for thirty days is emptied, once per visit.
    useEffect(() => { purge(false); }, []);
    useEffect(() => { if (!undo) return; const h = window.setTimeout(() => setUndo(null), 6000); return () => window.clearTimeout(h); }, [undo]);
    const trash = useCallback((id: string) => {
        const s = loadCalendar(), d = s.docs[id];
        if (!d) return;
        saveCalendar(trashDoc(s, id));
        setUndo({ id, title: d.title || (d.kind === 'folder' ? t('Папка') : t('Жазма')) });
        if (arg === id || (arg && descendantsOf(s, id).includes(arg))) go(d.parent && alive(s.docs[d.parent]) ? `#/notes/${d.parent}` : '#/notes');
    }, [arg]);
    const title = arg === 'trash' ? t('Себет') : doc ? (doc.title || (doc.kind === 'folder' ? t('Папка') : t('Жазма'))) : t('Жазмалар');
    const shell = useRef<HTMLDivElement>(null);
    useDocDrag(shell, dropDoc);
    const [finding, setFinding] = useState(false);
    useEffect(() => {
        const on = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && !e.shiftKey && (e.key === 'k' || e.key === 'K' || e.key === 'p' || e.key === 'P')) { e.preventDefault(); setFinding(true); }
        };
        window.addEventListener('keydown', on);
        return () => window.removeEventListener('keydown', on);
    }, []);
    return (
        <AppFrame page="notes" title={title} back={doc ? (doc.parent ? `#/notes/${doc.parent}` : '#/notes') : arg === 'trash' ? '#/notes' : undefined} theme={theme} onToggleTheme={onToggleTheme} ownBar={!!doc}>
            <TrashCtx.Provider value={trash}>
            <FindCtx.Provider value={() => setFinding(true)}>
            <div className="notes-shell" ref={shell}>
                <aside className="notes-side">
                    <NotesTree store={store} current={doc?.id ?? null} onAdd={parent => create({ parent })} />
                </aside>
                <div className="notes-main">
                    {arg === 'trash' ? <TrashView store={store} />
                        : !doc || doc.kind === 'folder'
                        ? <NotesHome key={doc?.id ?? 'top'} store={store} folder={doc} />
                        : doc.kind === 'ink'
                            ? <InkView key={doc.id} store={store} doc={doc} />
                            : <PageView key={doc.id} store={store} doc={doc} />}
                </div>
            </div>
            </FindCtx.Provider>
            </TrashCtx.Provider>
            <QuickFind store={store} open={finding} onClose={() => setFinding(false)} />
            {undo && (
                <div className="notes-undo pop-in" role="status">
                    <span>{t('«{0}» себетке салынды', undo.title)}</span>
                    <button type="button" onClick={() => { saveCalendar(restoreDoc(loadCalendar(), undo.id)); setUndo(null); }}><Undo2 className="w-4 h-4" />{t('Кайтаруу')}</button>
                </div>
            )}
        </AppFrame>
    );
};

/* ── the way to here ───────────────────────────────────────────────────── */

const Crumbs: React.FC<{ store: CalendarStore; doc: Doc | null }> = ({ store, doc }) => {
    const path = doc ? pathOf(store, doc.id) : [];
    return (
        <nav className="notes-crumbs" aria-label={t('Жол')}>
            <button type="button" data-drop-parent="" onClick={() => go('#/notes')}>{t('Жазмалар')}</button>
            {path.map(p => <React.Fragment key={p.id}><ChevronRight className="w-3 h-3" aria-hidden="true" /><button type="button" data-drop-parent={p.id} onClick={() => go(`#/notes/${p.id}`)}>{p.title || t('Аталышы жок')}</button></React.Fragment>)}
            {doc && <><ChevronRight className="w-3 h-3" aria-hidden="true" /><span>{doc.title || t('Аталышы жок')}</span></>}
        </nav>
    );
};

/* ── a folder (or the top): what lives in it ───────────────────────────── */

const NewMenu: React.FC<{ parent: string | null }> = ({ parent }) => {
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!open) return;
        const off = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
        document.addEventListener('mousedown', off);
        return () => document.removeEventListener('mousedown', off);
    }, [open]);
    const p = parent ? { parent } : {};
    return (
        <div className="notes-newwrap" ref={ref}>
            <button type="button" className="notes-new" aria-label={t('Жаңы')} onClick={() => setOpen(o => !o)} aria-expanded={open}><Plus className="w-5 h-5" /><span>{t('Жаңы')}</span></button>
            {open && (
                <div className="notes-newmenu pop-in" role="menu">
                    <button role="menuitem" onClick={() => create({ ...p })}><FileText className="w-[1.1rem] h-[1.1rem]" strokeWidth={1.5} /><span><b>{t('Текст барагы')}</b><small>{t('текст, тизме, башкы сөздөр')}</small></span></button>
                    <button role="menuitem" onClick={() => create({ ...p, kind: 'ink', paper: 'lined' })}><PenLine className="w-[1.1rem] h-[1.1rem]" strokeWidth={1.5} /><span><b>{t('Колжазма')}</b><small>{t('iPad жана калем менен')}</small></span></button>
                    <button role="menuitem" onClick={() => create({ ...p, kind: 'folder' })}><Folder className="w-[1.1rem] h-[1.1rem]" strokeWidth={1.5} /><span><b>{t('Папка')}</b><small>{t('жазмаларды бир жерге')}</small></span></button>
                    <i aria-hidden="true" />
                    {TEMPLATES.map(tp => (
                        <button key={tp.key} role="menuitem" onClick={() => create({ ...p, ...tp.make() })}><tp.icon className="w-[1.1rem] h-[1.1rem]" strokeWidth={1.5} /><span><b>{tp.label()}</b><small>{tp.sub()}</small></span></button>
                    ))}
                </div>
            )}
        </div>
    );
};

const DocCard: React.FC<{ store: CalendarStore; d: Doc; showPath?: boolean; drag?: boolean }> = ({ store, d, showPath, drag }) => {
    const c = docChecks(d.body);
    const preview = d.kind === 'ink'
        ? ''
        : d.body.split('\n').map(l => l.replace(/^(?: {2})+/, '').replace(CHECK, (_m, x: string, rest: string) => `${x.toLowerCase() === 'x' ? '☑' : '☐'} ${rest}`).replace(/^#{1,3}\s/, '').replace(/^💡\s?/u, '💡 ').replace(/^>\s?/, '“').replace(/^-{3,}$/, '').replace(/^[-—]\s/, '· ')).filter(l => l.trim()).slice(0, 6).join('\n');
    const inside = childrenOf(store, d.id).length;
    const ink = d.kind === 'ink' ? inkOf(d.id) : null;
    const path = showPath ? pathOf(store, d.id).map(p => p.title || '…').join(' / ') : '';
    return (
        <li className="note-cell" {...(drag ? { 'data-doc-id': d.id, 'data-doc-kind': d.kind ?? 'page', 'data-doc-axis': 'x' } : {})}>
            <button type="button" className="note-card" data-color={d.color} data-kind={d.kind ?? 'page'} onClick={() => go(`#/notes/${d.id}`)}>
                {d.pinned && <Pin className="note-card-pin w-3.5 h-3.5" />}
                <span className="note-card-t"><DocMark doc={d} className="w-4 h-4 inline -mt-0.5 mr-1.5 opacity-60" /><span data-doc-label>{d.title || t('Аталышы жок')}</span></span>
                {path && <span className="note-card-path">{path}</span>}
                {preview && <span className="note-card-b">{preview}</span>}
                {ink && <span className="note-card-ink">{t('{0} бет · {1} сызык', ink.pages, ink.strokes.length)}</span>}
                <span className="note-card-f">
                    {c.all > 0 && <span className="note-card-c"><span className="note-card-track"><i style={{ width: `${(c.done / c.all) * 100}%` }} /></span><b className="tabular">{c.done}/{c.all}</b></span>}
                    {inside > 0 && <em>{t('{0} ичинде', inside)}</em>}
                    {d.tags.slice(0, 2).map(x => <em key={x}>#{x}</em>)}
                    <span className="ml-auto tabular">{when(d.at)}</span>
                </span>
            </button>
        </li>
    );
};

/** A note as one row (the list view). */
const DocRow: React.FC<{ store: CalendarStore; d: Doc; showPath?: boolean; drag?: boolean }> = ({ store, d, showPath, drag }) => {
    const c = docChecks(d.body);
    const inside = childrenOf(store, d.id).length;
    const path = showPath ? pathOf(store, d.id).map(p => p.title || '…').join(' / ') : '';
    return (
        <li className="note-row" {...(drag ? { 'data-doc-id': d.id, 'data-doc-kind': d.kind ?? 'page', 'data-doc-axis': 'y' } : {})}>
            <button type="button" onClick={() => go(`#/notes/${d.id}`)} data-color={d.color}>
                <DocMark doc={d} className="w-[1.1rem] h-[1.1rem]" />
                <span className="note-row-t"><b data-doc-label>{d.title || t('Аталышы жок')}</b>{path && <small>{path}</small>}</span>
                {d.pinned && <Pin className="w-3.5 h-3.5 note-row-pin" />}
                {c.all > 0 && <span className="note-row-c tabular">{c.done}/{c.all}</span>}
                {inside > 0 && <span className="note-row-in tabular">{t('{0} ичинде', inside)}</span>}
                {d.tags.slice(0, 1).map(x => <em key={x}>#{x}</em>)}
                <span className="note-row-when tabular">{when(d.at)}</span>
            </button>
        </li>
    );
};

const NotesHome: React.FC<{ store: CalendarStore; folder: Doc | null }> = ({ store, folder }) => {
    const trash = useTrash();
    const find = useContext(FindCtx);
    const [view, setViewState] = useState<NotesView>(loadView);
    const setView = (patch: Partial<NotesView>) => setViewState(v => { const next = { ...v, ...patch }; saveView(next); return next; });
    const order = (a: Doc, b: Doc) => view.sort === 'manual' ? 0 : view.sort === 'title' ? (a.title || '').localeCompare(b.title || '') : view.sort === 'created' ? b.created - a.created : b.at - a.at;
    const Item: React.FC<{ store: CalendarStore; d: Doc; showPath?: boolean; drag?: boolean }> = view.layout === 'list' ? DocRow : DocCard;
    const listCls = view.layout === 'list' ? 'notes-rows' : 'notes-grid';
    const [q, setQ] = useState('');
    const [tag, setTag] = useState('');
    const [moving, setMoving] = useState(false);
    const docs = docsOf(store);
    const tags = useMemo(() => [...new Set(docs.flatMap(d => d.tags))].sort(), [docs]);
    const needle = q.trim().toLowerCase();
    const searching = !!needle || !!tag;
    const found = searching ? docs
        .filter(d => d.kind !== 'folder' || needle)
        .filter(d => (!tag || d.tags.includes(tag)) && (!needle || `${d.title}\n${d.body}\n${d.tags.join(' ')}`.toLowerCase().includes(needle)))
        // A match in the title first, then the pinned, then the latest.
        .sort((a, b) => Number(!!needle && b.title.toLowerCase().includes(needle)) - Number(!!needle && a.title.toLowerCase().includes(needle)) || Number(b.pinned) - Number(a.pinned) || b.at - a.at) : [];
    const here = childrenOf(store, folder?.id ?? null);
    const folders = here.filter(d => d.kind === 'folder');
    // At the top: the pinned notes from anywhere, first; then what lives here.
    const pinned = !folder ? docs.filter(d => d.pinned && d.kind !== 'folder').sort((a, b) => b.at - a.at) : [];
    const pages = here.filter(d => d.kind !== 'folder' && !(pinned.length && d.pinned));
    const inTrash = !folder ? trashOf(store).length : 0;
    const recent = !folder ? docs.filter(d => d.kind !== 'folder' && d.parent && !d.pinned).sort((a, b) => b.at - a.at).slice(0, 4) : [];
    const journal = () => {
        const title = todayLine();
        const f = docs.find(d => d.title === title && d.tags.includes(t('дептер')));
        if (f) { go(`#/notes/${f.id}`); return; }
        create(TEMPLATES.find(x => x.key === 'journal')!.make());
    };
    return (
        <div className="notes-home">
            <div className="notes-bar">
                <label className="dm-search flex-1"><Search className="w-[1.1rem] h-[1.1rem] flex-shrink-0" /><input value={q} onChange={e => setQ(e.target.value)} placeholder={t('Жазмалардан издөө')} aria-label={t('Жазмалардан издөө')} />{q && <button type="button" onClick={() => setQ('')} aria-label={t('Тазалоо')}><X className="w-4 h-4" /></button>}</label>
                <button type="button" className="notes-journal" onClick={journal} title={t('Бүгүнкү дептер')}><Feather className="w-4 h-4" /><span>{t('Бүгүнкү дептер')}</span></button>
                <NewMenu parent={folder?.id ?? null} />
            </div>
            {folder && (
                <div className="notes-folder-head">
                    <Crumbs store={store} doc={folder} />
                    <div className="notes-folder-title">
                        <Folder className="w-6 h-6" strokeWidth={1.3} />
                        <input className="font-display" value={folder.title} onChange={e => save(s => editDoc(s, folder.id, { title: e.target.value }))} placeholder={t('Папканын аты')} aria-label={t('Папканын аты')} />
                        <button type="button" onClick={() => setMoving(true)} aria-label={t('Жылдыруу')} title={t('Жылдыруу')}><FolderInput className="w-4 h-4" /></button>
                        <button type="button" className="is-danger" aria-label={t('Себетке салуу')} title={t('Себетке салуу')} onClick={() => trash(folder.id)}><Trash2 className="w-4 h-4" /></button>
                    </div>
                </div>
            )}
            {tags.length > 0 && (
                <div className="dm-houses notes-tags" role="radiogroup" aria-label={t('Белгилер')}>
                    <button role="radio" aria-checked={!tag} data-on={!tag || undefined} onClick={() => setTag('')}>{t('Баары')}</button>
                    {tags.map(x => <button key={x} role="radio" aria-checked={tag === x} data-on={tag === x || undefined} onClick={() => setTag(tag === x ? '' : x)}>#{x}</button>)}
                </div>
            )}

            {docs.length > 0 && !searching && (
                <div className="notes-viewbar">
                    <span className="notes-seg" role="radiogroup" aria-label={t('Көрүнүшү')}>
                        <button type="button" role="radio" aria-checked={view.layout === 'cards'} data-on={view.layout === 'cards' || undefined} onClick={() => setView({ layout: 'cards' })} title={t('Карточкалар')} aria-label={t('Карточкалар')}><LayoutGrid className="w-4 h-4" /></button>
                        <button type="button" role="radio" aria-checked={view.layout === 'list'} data-on={view.layout === 'list' || undefined} onClick={() => setView({ layout: 'list' })} title={t('Тизме')} aria-label={t('Тизме')}><ListIcon className="w-4 h-4" /></button>
                    </span>
                    <label className="notes-sort">
                        <span>{t('Тартиби')}</span>
                        <select value={view.sort} onChange={e => setView({ sort: e.target.value as NotesView['sort'] })}>
                            <option value="manual">{t('Өз тартибим')}</option>
                            <option value="edited">{t('Акыркы өзгөртүлгөн')}</option>
                            <option value="created">{t('Акыркы түзүлгөн')}</option>
                            <option value="title">{t('Аты боюнча')}</option>
                        </select>
                    </label>
                    <button type="button" className="notes-find" onClick={find}><Search className="w-3.5 h-3.5" />{t('Тез табуу')}<kbd>Ctrl K</kbd></button>
                </div>
            )}
            {searching ? (
                found.length === 0
                    ? <p className="py-10 text-center italic" style={{ color: 'var(--text-muted)' }}>{t('Эч нерсе табылган жок.')}</p>
                    : <ul className={listCls}>{found.map(d => <Item key={d.id} store={store} d={d} showPath />)}</ul>
            ) : docs.length === 0 ? (
                <div className="notes-empty">
                    <Feather className="w-8 h-8" strokeWidth={1.2} />
                    <h2 className="font-display">{t('Биринчи жазмаңыз')}</h2>
                    <p>{t('Ойлор, сабактар, тизмелер жана папкалар.')}</p>
                    <div className="notes-templates">
                        <button type="button" onClick={() => create({})}><FileText className="w-5 h-5" strokeWidth={1.5} /><span><b>{t('Текст барагы')}</b><small>{t('текст, тизме, башкы сөздөр')}</small></span></button>
                        <button type="button" onClick={() => create({ kind: 'ink', paper: 'lined' })}><PenLine className="w-5 h-5" strokeWidth={1.5} /><span><b>{t('Колжазма')}</b><small>{t('iPad жана калем менен')}</small></span></button>
                        <button type="button" onClick={() => create({ kind: 'folder' })}><Folder className="w-5 h-5" strokeWidth={1.5} /><span><b>{t('Папка')}</b><small>{t('жазмаларды бир жерге')}</small></span></button>
                        {TEMPLATES.map(tp => (
                            <button key={tp.key} type="button" onClick={() => create(tp.make())}><tp.icon className="w-5 h-5" strokeWidth={1.5} /><span><b>{tp.label()}</b><small>{tp.sub()}</small></span></button>
                        ))}
                    </div>
                </div>
            ) : (
                <>
                    {pinned.length > 0 && (
                        <section className="notes-group">
                            <h3 className="notes-group-h"><span><Pin className="w-3 h-3 inline -mt-0.5 mr-1" />{t('Бекитилгендер')}</span><i /><b className="tabular">{pinned.length}</b></h3>
                            <ul className={listCls}>{pinned.map(d => <Item key={d.id} store={store} d={d} showPath={!!d.parent} />)}</ul>
                        </section>
                    )}
                    {folders.length > 0 && (
                        <section className="notes-group">
                            <h3 className="notes-group-h"><span>{t('Папкалар')}</span><i /><b className="tabular">{folders.length}</b></h3>
                            <ul className="notes-folders">
                                {folders.map(f => {
                                    const n = descendantsOf(store, f.id).length;
                                    return <li key={f.id} data-doc-id={f.id} data-doc-kind="folder" data-doc-axis="y"><button type="button" onClick={() => go(`#/notes/${f.id}`)}><DocMark doc={f} className="w-5 h-5" /><b data-doc-label>{f.title || t('Аты жок папка')}</b><small className="tabular">{n ? t('{0} жазма', n) : t('бош')}</small><ChevronRight className="w-4 h-4" /></button></li>;
                                })}
                            </ul>
                        </section>
                    )}
                    {pages.length > 0 && (
                        <section className="notes-group">
                            {(folders.length > 0 || recent.length > 0) && <h3 className="notes-group-h"><span>{folder ? t('Ичиндеги жазмалар') : t('Жазмалар')}</span><i /><b className="tabular">{pages.length}</b></h3>}
                            <ul className={listCls}>{[...pages].sort(order).map(d => <Item key={d.id} store={store} d={d} drag={view.sort === 'manual'} />)}</ul>
                        </section>
                    )}
                    {folder && here.length === 0 && <p className="py-8 text-center italic" style={{ color: 'var(--text-muted)' }}>{t('Папка бош. «Жаңы» менен ушул жерге жазма кошуңуз.')}</p>}
                    {recent.length > 0 && (
                        <section className="notes-group">
                            <h3 className="notes-group-h"><span>{t('Акыркы жазмалар папкаларда')}</span><i /></h3>
                            <ul className={listCls}>{recent.map(d => <Item key={d.id} store={store} d={d} showPath />)}</ul>
                        </section>
                    )}
                </>
            )}
            {moving && folder && <MovePicker store={store} doc={folder} onClose={() => setMoving(false)} onPick={p => { save(s => moveDoc(s, folder.id, p)); setMoving(false); }} />}
            {inTrash > 0 && !searching && <button type="button" className="notes-trash-link" onClick={() => go('#/notes/trash')}><Trash2 className="w-3.5 h-3.5" />{t('Себет')}<b className="tabular">{inTrash}</b></button>}
            {docs.length > 1 && !searching && <p className="notes-hint">{t('Жазманы сүйрөп жылдырыңыз (телефондо бир аз басып туруп). Папкага таштасаңыз, ичине кирет.')}</p>}
            <p className="text-[0.78rem] italic text-center mt-10" style={{ color: 'var(--text-muted)' }}>{t('Жазмалар ушул түзмөктө сакталат. Аккаунтка кирсеңиз, ар бир түзмөгүңүздө бирдей болот.')}</p>
        </div>
    );
};

/* ── what can be done with a note ──────────────────────────────────────── */

const DocMenu: React.FC<{ doc: Doc; onMove: () => void; extra?: React.ReactNode }> = ({ doc, onMove, extra }) => {
    const trash = useTrash();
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
        <div className="note-menu is-top" ref={ref}>
            <button type="button" className="note-menu-b" onClick={() => setOpen(o => !o)} aria-label={t('Аракеттер')} aria-expanded={open}><MoreHorizontal className="w-[1.1rem] h-[1.1rem]" /></button>
            {open && (
                <div className="note-menu-list pop-in" role="menu">
                    <button role="menuitem" onClick={() => act(onMove)}><FolderInput className="w-4 h-4" />{t('Папкага жылдыруу')}</button>
                    <button role="menuitem" onClick={() => act(() => save(s => editDoc(s, doc.id, { pinned: !doc.pinned })))}>{doc.pinned ? <PinOff className="w-4 h-4" /> : <Pin className="w-4 h-4" />}{doc.pinned ? t('Бекитүүнү алуу') : t('Бекитүү')}</button>
                    {doc.kind !== 'ink' && <button role="menuitem" onClick={() => act(() => { const { store, id } = newDoc(loadCalendar(), { title: doc.title ? `${doc.title} (${t('көчүрмө')})` : '', body: doc.body, color: doc.color, tags: doc.tags, ...(doc.parent ? { parent: doc.parent } : {}) }); saveCalendar(store); go(`#/notes/${id}`); })}><Copy className="w-4 h-4" />{t('Көчүрмөсүн жасоо')}</button>}
                    {doc.kind !== 'ink' && <button role="menuitem" onClick={() => act(() => { navigator.clipboard?.writeText(text).catch(() => { void shareText(text); }); })}><ClipboardCopy className="w-4 h-4" />{t('Текстти көчүрүү')}</button>}
                    {doc.kind !== 'ink' && <button role="menuitem" onClick={() => act(() => { void shareText(text); })}><Share2 className="w-4 h-4" />{t('Бөлүшүү')}</button>}
                    {extra}
                    {doc.kind !== 'ink' && doc.kind !== 'folder' && <StyleRows id={doc.id} />}
                    <button role="menuitem" className="is-danger" onClick={() => act(() => trash(doc.id))}><Trash2 className="w-4 h-4" />{t('Себетке салуу')}</button>
                </div>
            )}
        </div>
    );
};

/** The page's style, as in Notion: the typeface, small text, full width. */
const FONTS: Array<{ f: NoteFont; label: () => string }> = [{ f: 'serif', label: () => t('Классика') }, { f: 'sans', label: () => t('Жөнөкөй') }, { f: 'mono', label: () => t('Машинка') }];
const StyleRows: React.FC<{ id: string }> = ({ id }) => {
    const st = useNoteStyle(id);
    return (
        <div className="note-style" role="group" aria-label={t('Барактын стили')}>
            <span className="note-style-h">{t('Барактын стили')}</span>
            <span className="note-style-fonts">
                {FONTS.map(x => (
                    <button key={x.f} type="button" data-font={x.f} data-on={st.font === x.f || undefined} aria-pressed={st.font === x.f} onClick={() => setStyle(id, { font: x.f })}>
                        <b>Аа</b><small>{x.label()}</small>
                    </button>
                ))}
            </span>
            <button type="button" role="menuitemcheckbox" aria-checked={st.small} onClick={() => setStyle(id, { small: !st.small })}><TypeIcon className="w-4 h-4" />{t('Майда текст')}<i className="note-switch" data-on={st.small || undefined} /></button>
            <button type="button" role="menuitemcheckbox" aria-checked={st.wide} className="note-style-wide" onClick={() => setStyle(id, { wide: !st.wide })}><Maximize2 className="w-4 h-4" />{t('Толук туурасы')}<i className="note-switch" data-on={st.wide || undefined} /></button>
        </div>
    );
};

/** The page's headings, to jump to (a wide screen shows it beside the text). */
const Outline: React.FC<{ body: string }> = ({ body }) => {
    const items = useMemo(() => outlineOf(parseBlocks(body)), [body]);
    if (items.length < 2) return null;
    const jump = (n: number) => {
        const el = document.querySelectorAll<HTMLElement>('.blk .blk-row.is-h1, .blk .blk-row.is-h2, .blk .blk-row.is-h3')[n];
        if (!el) return;
        window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 120, behavior: 'smooth' });
        el.querySelector('textarea')?.focus({ preventScroll: true });
    };
    // Only non-empty headings are listed: count among them.
    const nonEmpty: number[] = [];
    parseBlocks(body).forEach(b => { if (b.kind === 'h1' || b.kind === 'h2' || b.kind === 'h3') nonEmpty.push(b.text.trim() ? 1 : 0); });
    const order = nonEmpty.map((v, i) => (v ? i : -1)).filter(i => i >= 0);
    return (
        <nav className="note-outline" aria-label={t('Мазмуну')}>
            <span className="note-outline-h"><AlignLeft className="w-3.5 h-3.5" />{t('Мазмуну')}</span>
            {items.map((x, k) => <button key={x.id} type="button" data-kind={x.kind} onClick={() => jump(order[k])}>{x.text}</button>)}
        </nav>
    );
};

const IconPick: React.FC<{ doc: Doc }> = ({ doc }) => {
    const [open, setOpen] = useState(false);
    return (
        <span className="note-icon-wrap">
            <button type="button" className="note-icon" onClick={() => setOpen(o => !o)} aria-label={t('Белги тандоо')} title={t('Белги тандоо')}>
                <DocMark doc={doc} className="w-6 h-6" />
            </button>
            {open && (
                <span className="note-icons pop-in" role="listbox" aria-label={t('Белги тандоо')}>
                    {ICONS.map(i => <button key={i} type="button" role="option" aria-selected={doc.icon === i} onClick={() => { save(s => editDoc(s, doc.id, { icon: i })); setOpen(false); }}>{i}</button>)}
                    {doc.icon && <button type="button" className="is-none" onClick={() => { save(s => editDoc(s, doc.id, { icon: '' })); setOpen(false); }}>{t('Жок')}</button>}
                </span>
            )}
        </span>
    );
};

/* ── a page of text ───────────────────────────────────────────────────── */

const PageView: React.FC<{ store: CalendarStore; doc: Doc }> = ({ store, doc }) => {
    const [title, setTitle] = useState(doc.title);
    const [body, setBody] = useState(doc.body);
    const [savedAt, setSavedAt] = useState(doc.at);
    const [moving, setMoving] = useState(false);
    const [tagText, setTagText] = useState('');
    const [details, setDetails] = useState(false);
    const [sent, setSent] = useState(0);
    const fresh = useRef(Date.now() - doc.created < 15000);
    // Saves itself a moment after each change.
    useEffect(() => {
        if (title === doc.title && body === doc.body) return;
        const h = window.setTimeout(() => { save(s => editDoc(s, doc.id, { title, body })); setSavedAt(Date.now()); }, 450);
        return () => window.clearTimeout(h);
    }, [title, body, doc.id, doc.title, doc.body]);
    // …and at once when leaving.
    const latest = useRef({ title, body });
    latest.current = { title, body };
    useEffect(() => () => { const cur = loadCalendar().docs[doc.id]; if (cur && !cur.gone && (cur.title !== latest.current.title || cur.body !== latest.current.body)) save(s => editDoc(s, doc.id, latest.current)); }, [doc.id]);
    // Another device changed this note while it was open.
    useEffect(() => { if (doc.at > savedAt && doc.body !== body) { setBody(doc.body); setTitle(doc.title); setSavedAt(doc.at); } }, [doc.at]); // eslint-disable-line react-hooks/exhaustive-deps

    const st = useNoteStyle(doc.id);
    const find = useContext(FindCtx);
    const hasOutline = useMemo(() => outlineOf(parseBlocks(body)).length >= 2, [body]);
    const c = docChecks(body);
    const words = body.trim() ? body.replace(/^(#{1,2}|\[.\]|[-—>]|\d+\.)\s/gm, '').trim().split(/\s+/).filter(Boolean).length : 0;
    const planLines = body.split('\n').map(l => CHECK.exec(l)).filter((m): m is RegExpExecArray => !!m && m[1] === ' ' && !!m[2].trim()).map(m => m[2].trim());
    const kids = childrenOf(store, doc.id);
    const addTag = () => { const x = tagText.trim().replace(/^#/, '').toLowerCase(); if (!x || doc.tags.includes(x)) { setTagText(''); return; } save(s => editDoc(s, doc.id, { tags: [...doc.tags, x].slice(0, 8) })); setTagText(''); };
    return (
        <div className={`note-page ${hasOutline && !st.wide ? 'has-outline' : ''}`} data-wide={st.wide || undefined}>
            <div className="note-top">
                <button type="button" className="note-back" onClick={() => go(doc.parent ? `#/notes/${doc.parent}` : '#/notes')}><ArrowLeft className="w-4 h-4" /></button>
                <Crumbs store={store} doc={doc} />
                <span className="note-saved"><Check className="w-3.5 h-3.5" />{when(savedAt)}</span>
                <button type="button" className="note-findb" onClick={find} aria-label={t('Тез табуу')} title={`${t('Тез табуу')}  Ctrl K`}><Search className="w-[1.05rem] h-[1.05rem]" /></button>
                <DocMenu doc={doc} onMove={() => setMoving(true)} extra={(planLines.length > 0 || sent > 0) ? (
                    <button role="menuitem" disabled={sent > 0} onClick={() => { save(s => planLines.reduce((acc, x) => addTask(acc, new Date(), x), s)); setSent(planLines.length); }}><CalendarPlus className="w-4 h-4" />{sent ? t('{0} иш планга кошулду', sent) : t('Бүгүнкү планга ({0})', planLines.length)}</button>
                ) : null} />
            </div>
            <Outline body={body} />
            <article className="note-paper" data-color={doc.color} data-font={st.font} data-small={st.small || undefined}>
                <div className="note-head">
                    <IconPick doc={doc} />
                    <textarea className="note-title font-display" rows={1} value={title} onChange={e => { setTitle(e.target.value.replace(/\n/g, '')); e.target.style.height = '0px'; e.target.style.height = `${e.target.scrollHeight}px`; }}
                        ref={el => { if (el) { el.style.height = '0px'; el.style.height = `${el.scrollHeight}px`; } }}
                        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); (document.querySelector('.blk .blk-in') as HTMLTextAreaElement | null)?.focus(); } }}
                        placeholder={t('Аталышы')} aria-label={t('Аталышы')} autoFocus={fresh.current && !doc.title} />
                </div>
                <div className="note-props">
                    <span className="note-meta-line">
                        <span>{t('Түзүлгөн: {0}', when(doc.created))}</span>
                        {c.all > 0 && <span className="tabular">{t('{0} / {1} белгиленди', c.done, c.all)}</span>}
                        <span className="tabular">{t('{0} сөз', words)}</span>
                        {doc.pinned && <span><Pin className="w-3 h-3 inline -mt-0.5" /> {t('Бекитилген')}</span>}
                        {!details && doc.tags.map(x => <span key={x} className="note-tag-q">#{x}</span>)}
                        <button type="button" className="note-details" aria-expanded={details} onClick={() => setDetails(o => !o)}><Tag className="w-3 h-3" />{details ? t('Жабуу') : t('Белги жана түс')}</button>
                    </span>
                    {details && <>
                    <span className="note-tagline">
                        <Tag className="w-3.5 h-3.5 flex-shrink-0" />
                        {doc.tags.map(x => <button key={x} type="button" className="note-tag" onClick={() => save(s => editDoc(s, doc.id, { tags: doc.tags.filter(y => y !== x) }))} title={t('Алып салуу')}>#{x}<X className="w-3 h-3" /></button>)}
                        <input value={tagText} onChange={e => setTagText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag(); } }} onBlur={addTag} placeholder={t('белги кошуу')} aria-label={t('белги кошуу')} />
                    </span>
                    <span className="note-colors" role="radiogroup" aria-label={t('Түсү')}>
                        {DOC_COLORS.map(cl => <button key={cl} type="button" role="radio" aria-checked={doc.color === cl} data-color={cl} data-on={doc.color === cl || undefined} title={COLOR_NAME[cl]()} aria-label={COLOR_NAME[cl]()} onClick={() => save(s => editDoc(s, doc.id, { color: cl }))} />)}
                    </span>
                    </>}
                </div>
                <BlockEditor body={body} onChange={setBody} autoFocus={fresh.current && !!doc.title && !doc.body} />
            </article>

            {/* Pages inside this page, as in Notion. */}
            <section className="note-kids">
                {kids.length > 0 && <h3 className="notes-group-h"><span>{t('Ичиндеги барактар')}</span><i /><b className="tabular">{kids.length}</b></h3>}
                {kids.length > 0 && (
                    <ul className="note-kids-list">
                        {kids.map(k => <li key={k.id} data-doc-id={k.id} data-doc-kind={k.kind ?? 'page'} data-doc-axis="y"><button type="button" onClick={() => go(`#/notes/${k.id}`)}><DocMark doc={k} /><span data-doc-label>{k.title || t('Аталышы жок')}</span><ChevronRight className="w-4 h-4" /></button></li>)}
                    </ul>
                )}
                <div className="note-kids-add">
                    <button type="button" onClick={() => create({ parent: doc.id })}><Plus className="w-4 h-4" />{t('Текст барагы')}</button>
                    <button type="button" onClick={() => create({ parent: doc.id, kind: 'ink', paper: 'lined' })}><PenLine className="w-4 h-4" />{t('Колжазма')}</button>
                </div>
            </section>
            {moving && <MovePicker store={store} doc={doc} onClose={() => setMoving(false)} onPick={p => { save(s => moveDoc(s, doc.id, p)); setMoving(false); }} />}
        </div>
    );
};

/* ── a page written by hand ───────────────────────────────────────────── */

const InkView: React.FC<{ store: CalendarStore; doc: Doc }> = ({ store, doc }) => {
    const [moving, setMoving] = useState(false);
    const paper = doc.paper ?? 'lined';
    return (
        <div className="note-page is-ink">
            <div className="note-top">
                <button type="button" className="note-back" onClick={() => go(doc.parent ? `#/notes/${doc.parent}` : '#/notes')}><ArrowLeft className="w-4 h-4" /></button>
                <Crumbs store={store} doc={doc} />
                <DocMenu doc={doc} onMove={() => setMoving(true)} />
            </div>
            <div className="ink-head">
                <IconPick doc={doc} />
                <input className="note-title font-display" value={doc.title} onChange={e => save(s => editDoc(s, doc.id, { title: e.target.value }))} placeholder={t('Аталышы')} aria-label={t('Аталышы')} />
                <span className="ink-papers" role="radiogroup" aria-label={t('Кагаз')}>
                    {PAPERS.map(p => <button key={p} type="button" role="radio" aria-checked={paper === p} data-on={paper === p || undefined} onClick={() => save(s => editDoc(s, doc.id, { paper: p }))}><i className={`paper-${p}`} />{PAPER_NAME[p]()}</button>)}
                </span>
            </div>
            <Suspense fallback={<p className="py-10 text-center" style={{ color: 'var(--text-muted)' }}>…</p>}>
                <InkPage id={doc.id} paper={paper} />
            </Suspense>
            {moving && <MovePicker store={store} doc={doc} onClose={() => setMoving(false)} onPick={p => { save(s => moveDoc(s, doc.id, p)); setMoving(false); }} />}
        </div>
    );
};

/* ── the trash ────────────────────────────────────────────────────────── */

const TrashView: React.FC<{ store: CalendarStore }> = ({ store }) => {
    const list = trashOf(store);
    const left = (d: Doc) => Math.max(1, TRASH_DAYS - Math.floor((Date.now() - (d.trashed ?? 0)) / 86400000));
    return (
        <div className="notes-home notes-trash">
            <p className="notes-trash-note">{t('Себеттеги жазмалар {0} күндөн кийин биротоло өчөт.', TRASH_DAYS)}</p>
            {list.length === 0
                ? <p className="py-10 text-center italic" style={{ color: 'var(--text-muted)' }}>{t('Себет бош.')}</p>
                : (
                    <ul className="notes-trash-list">
                        {list.map(d => {
                            const n = descendantsOf(store, d.id, true).length;
                            return (
                                <li key={d.id}>
                                    <DocMark doc={d} className="w-5 h-5 flex-shrink-0" />
                                    <span className="min-w-0 flex-1"><b>{d.title || t('Аталышы жок')}</b><small>{n ? `${t('{0} ичинде', n)} · ` : ''}{t('{0} күн калды', left(d))}</small></span>
                                    <button type="button" onClick={() => saveCalendar(restoreDoc(loadCalendar(), d.id))}><RotateCcw className="w-4 h-4" /><span>{t('Кайтаруу')}</span></button>
                                </li>
                            );
                        })}
                    </ul>
                )}
            {list.length > 0 && <button type="button" className="notes-trash-empty" onClick={() => { if (window.confirm(t('Себеттеги баарын биротоло өчүрөсүзбү? Кайтаруу мүмкүн болбойт.'))) purge(true); }}><Trash2 className="w-4 h-4" />{t('Себетти тазалоо')}</button>}
        </div>
    );
};
