// The notes book as a tree, the way Notion's sidebar is: folders and pages,
// each one opening to show what lives inside it. Also the small dialog that
// moves a note into a folder or page.
import React, { useState } from 'react';
import { ChevronRight, FileText, Folder, FolderOpen, PenLine, Plus, X } from 'lucide-react';
import { t } from '../../i18n';
import { go } from '../route';
import type { CalendarStore, Doc } from '../fasting';
import { childrenOf, descendantsOf } from '../fasting';

const OPEN_KEY = 'tdjamaat-notes-open';
const readOpen = (): string[] => { try { return JSON.parse(localStorage.getItem(OPEN_KEY) ?? '[]'); } catch { return []; } };

/** A doc's mark: its own emoji, or the sign of its kind. */
export const DocMark: React.FC<{ doc: Doc; open?: boolean; className?: string }> = ({ doc, open, className = 'w-4 h-4' }) => {
    if (doc.icon) return <span className="doc-emoji" aria-hidden="true">{doc.icon}</span>;
    if (doc.kind === 'folder') return open ? <FolderOpen className={className} strokeWidth={1.5} /> : <Folder className={className} strokeWidth={1.5} />;
    if (doc.kind === 'ink') return <PenLine className={className} strokeWidth={1.5} />;
    return <FileText className={className} strokeWidth={1.5} />;
};

export const NotesTree: React.FC<{ store: CalendarStore; current: string | null; onAdd: (parent: string) => void }> = ({ store, current, onAdd }) => {
    const [open, setOpen] = useState<string[]>(readOpen);
    const toggle = (id: string) => setOpen(o => { const next = o.includes(id) ? o.filter(x => x !== id) : [...o, id]; try { localStorage.setItem(OPEN_KEY, JSON.stringify(next)); } catch { /* not critical */ } return next; });
    // The way to the open note is always unfolded.
    const lit = new Set<string>();
    if (current) { let p = store.docs[current]?.parent; while (p && store.docs[p] && !lit.has(p)) { lit.add(p); p = store.docs[p].parent; } }
    const row = (d: Doc, depth: number): React.ReactNode => {
        const kids = childrenOf(store, d.id);
        const isOpen = open.includes(d.id) || lit.has(d.id);
        return (
            <li key={d.id}>
                <div className="nt-row" data-on={current === d.id || undefined} data-doc-id={d.id} data-doc-kind={d.kind ?? 'page'} data-doc-axis="y" style={{ paddingLeft: `${0.35 + depth * 0.95}rem` }}>
                    <button type="button" className="nt-fold" aria-label={isOpen ? t('Жыйуу') : t('Ачуу')} aria-expanded={isOpen} disabled={!kids.length} onClick={() => toggle(d.id)}>
                        {kids.length > 0 && <ChevronRight className="w-3.5 h-3.5" style={{ transform: isOpen ? 'rotate(90deg)' : undefined }} />}
                    </button>
                    <button type="button" className="nt-name" onClick={() => go(`#/notes/${d.id}`)}>
                        <DocMark doc={d} open={isOpen && d.kind === 'folder'} />
                        <span data-doc-label>{d.title || (d.kind === 'folder' ? t('Аты жок папка') : t('Аталышы жок'))}</span>
                    </button>
                    {d.kind !== 'ink' && <button type="button" data-no-drag className="nt-add" aria-label={t('Ичине барак кошуу')} title={t('Ичине барак кошуу')} onClick={() => onAdd(d.id)}><Plus className="w-3.5 h-3.5" /></button>}
                </div>
                {isOpen && kids.length > 0 && <ul>{kids.map(k => row(k, depth + 1))}</ul>}
            </li>
        );
    };
    const top = childrenOf(store, null);
    return (
        <nav className="nt" aria-label={t('Жазмалардын дарагы')}>
            <button type="button" className="nt-home" data-drop-parent="" data-on={!current || undefined} onClick={() => go('#/notes')}>{t('Бардык жазмалар')}</button>
            <ul>{top.map(d => row(d, 0))}</ul>
        </nav>
    );
};

/** Where to move a note: the top, or any folder or page that is not the note itself or inside it. */
export const MovePicker: React.FC<{ store: CalendarStore; doc: Doc; onPick: (parent: string | null) => void; onClose: () => void }> = ({ store, doc, onPick, onClose }) => {
    const banned = new Set([doc.id, ...descendantsOf(store, doc.id)]);
    const rows: Array<{ d: Doc; depth: number }> = [];
    const walk = (parent: string | null, depth: number) => {
        for (const d of childrenOf(store, parent)) {
            if (banned.has(d.id) || d.kind === 'ink') continue;
            rows.push({ d, depth });
            walk(d.id, depth + 1);
        }
    };
    walk(null, 0);
    return (
        <div className="nmove-back" onClick={onClose}>
            <div className="nmove pop-in" role="dialog" aria-label={t('Кайда жылдыруу')} onClick={e => e.stopPropagation()}>
                <div className="nmove-h"><span className="eyebrow">{t('Кайда жылдыруу')}</span><button type="button" onClick={onClose} aria-label={t('Жабуу')}><X className="w-4 h-4" /></button></div>
                <ul>
                    <li><button type="button" data-on={!doc.parent || undefined} onClick={() => onPick(null)}><Folder className="w-4 h-4" strokeWidth={1.5} />{t('Жогорку деңгээл')}</button></li>
                    {rows.map(({ d, depth }) => (
                        <li key={d.id}><button type="button" data-on={doc.parent === d.id || undefined} style={{ paddingLeft: `${0.8 + (depth + 1) * 0.95}rem` }} onClick={() => onPick(d.id)}><DocMark doc={d} />{d.title || t('Аталышы жок')}</button></li>
                    ))}
                </ul>
                {rows.length === 0 && <p className="nmove-empty">{t('Азырынча папка жок. Жазмалар бетинде «Жаңы» → «Папка».')}</p>}
            </div>
        </div>
    );
};
