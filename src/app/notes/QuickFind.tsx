// Quick find, as Notion's Ctrl/Cmd+K (or Ctrl/Cmd+P): one box to reach any
// note by its title or a word inside it; the arrows choose, Enter opens. With
// nothing typed, the latest notes.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CornerDownLeft, Plus, Search } from 'lucide-react';
import { t } from '../../i18n';
import { go } from '../route';
import type { CalendarStore, Doc } from '../fasting';
import { docsOf, newDoc, loadCalendar, saveCalendar, pathOf } from '../fasting';
import { DocMark } from './NotesTree';

/** A line of the body around the word found, for context. */
const around = (body: string, needle: string) => {
    const i = body.toLowerCase().indexOf(needle);
    if (i < 0) return '';
    const from = Math.max(0, body.lastIndexOf('\n', i) + 1);
    const to = body.indexOf('\n', i);
    const line = body.slice(from, to < 0 ? undefined : to).replace(/^(\s*)(#{1,3}|\[.\]|[-—>]|\d+\.|💡)\s/u, '$1').trim();
    return line.length > 90 ? `${line.slice(Math.max(0, i - from - 30), i - from + 60)}…` : line;
};

export const QuickFind: React.FC<{ store: CalendarStore; open: boolean; onClose: () => void }> = ({ store, open, onClose }) => {
    const [q, setQ] = useState('');
    const [i, setI] = useState(0);
    const input = useRef<HTMLInputElement>(null);
    useEffect(() => { if (open) { setQ(''); setI(0); window.setTimeout(() => input.current?.focus(), 10); } }, [open]);
    const needle = q.trim().toLowerCase();
    const list = useMemo(() => {
        const docs = docsOf(store);
        if (!needle) return [...docs].sort((a, b) => b.at - a.at).slice(0, 8).map(d => ({ d, hit: '' }));
        return docs
            .map(d => ({ d, inTitle: d.title.toLowerCase().includes(needle), inBody: d.body.toLowerCase().includes(needle) }))
            .filter(x => x.inTitle || x.inBody)
            .sort((a, b) => Number(b.inTitle) - Number(a.inTitle) || b.d.at - a.d.at)
            .slice(0, 12)
            .map(x => ({ d: x.d, hit: x.inTitle ? '' : around(x.d.body, needle) }));
    }, [store, needle]);
    if (!open) return null;
    const openDoc = (d: Doc) => { onClose(); go(`#/notes/${d.id}`); };
    const createNew = () => { const { store: s, id } = newDoc(loadCalendar(), { title: q.trim() }); saveCalendar(s); onClose(); go(`#/notes/${id}`); };
    const total = list.length + (needle ? 1 : 0);
    return createPortal(
        <div className="qf-back" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
            <div className="qf pop-in" role="dialog" aria-label={t('Жазма табуу')}>
                <label className="qf-in">
                    <Search className="w-[1.1rem] h-[1.1rem]" />
                    <input ref={input} value={q} onChange={e => { setQ(e.target.value); setI(0); }} placeholder={t('Жазманын аты же андагы сөз…')} aria-label={t('Жазма табуу')}
                        onKeyDown={e => {
                            if (e.key === 'Escape') { e.preventDefault(); onClose(); }
                            if (e.key === 'ArrowDown') { e.preventDefault(); setI(x => (x + 1) % Math.max(1, total)); }
                            if (e.key === 'ArrowUp') { e.preventDefault(); setI(x => (x - 1 + Math.max(1, total)) % Math.max(1, total)); }
                            if (e.key === 'Enter') { e.preventDefault(); if (i < list.length) openDoc(list[i].d); else if (needle) createNew(); }
                        }} />
                    <kbd>Esc</kbd>
                </label>
                <div className="qf-h">{needle ? t('Табылгандар') : t('Акыркылар')}</div>
                <ul className="qf-list" role="listbox">
                    {list.map(({ d, hit }, k) => (
                        <li key={d.id}>
                            <button type="button" role="option" aria-selected={k === i} data-on={k === i || undefined} onMouseEnter={() => setI(k)} onClick={() => openDoc(d)}>
                                <DocMark doc={d} />
                                <span className="qf-t">
                                    <b>{d.title || t('Аталышы жок')}</b>
                                    <small>{hit || pathOf(store, d.id).map(p => p.title || '…').join(' / ')}</small>
                                </span>
                                {k === i && <CornerDownLeft className="w-3.5 h-3.5 qf-enter" />}
                            </button>
                        </li>
                    ))}
                    {needle && (
                        <li>
                            <button type="button" role="option" aria-selected={i === list.length} data-on={i === list.length || undefined} onMouseEnter={() => setI(list.length)} onClick={createNew}>
                                <Plus className="w-4 h-4" /><span className="qf-t"><b>{t('«{0}» деген жаңы барак', q.trim())}</b></span>
                            </button>
                        </li>
                    )}
                    {!needle && list.length === 0 && <li className="qf-empty">{t('Азырынча жазма жок.')}</li>}
                </ul>
                <div className="qf-foot"><span><kbd>↑</kbd><kbd>↓</kbd> {t('тандоо')}</span><span><kbd>Enter</kbd> {t('ачуу')}</span><span><kbd>Ctrl K</kbd> {t('каалаган жерден')}</span></div>
            </div>
        </div>,
        document.body
    );
};
