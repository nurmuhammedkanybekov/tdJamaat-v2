// The page's text, written block by block (see blocks.ts): always ready to
// type into, no "edit" switch, as in Notion.
//   Typing   — Enter starts the next block (a list goes on; Enter on an empty
//              list line steps it out, then ends the list); Backspace at the
//              start undoes a block's kind, then its level, then joins it to
//              the one above; "/" on an empty line opens the list of kinds;
//              "# ", "## ", "### ", "[ ] ", "- ", "1. ", "> ", "! ", "---"
//              typed at the start turn the line into that kind.
//   Keys     — Tab / Shift+Tab: one level in / out (lists and lines);
//              Ctrl/Cmd+Shift+↑/↓: move the block; Ctrl/Cmd+D: duplicate it;
//              Ctrl/Cmd+Enter: tick a checkbox; Ctrl/Cmd+Z / Shift+Z: undo,
//              redo (the whole page, not one line); Ctrl/Cmd+A twice: all.
//   The handle — on a wide screen, beside each block: "+" adds a block under
//              it, "⋮⋮" opens its menu (turn into, duplicate, move, delete)
//              and drags it to another place.
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Check, CheckSquare, ChevronDown, Copy, GripVertical, Heading1, Heading2, Heading3, IndentDecrease, IndentIncrease, Lightbulb, List, ListOrdered, Minus, Plus, Quote, Trash2, Type } from 'lucide-react';
import { t } from '../../i18n';
import type { Block, BlockKind } from './blocks';
import { INDENTABLE, MAX_INDENT, blockId, nextKind, numbersOf, parseBlocks, serializeBlocks, shortcutOf } from './blocks';

const KINDS: Array<{ kind: BlockKind; icon: React.ComponentType<{ className?: string }>; label: () => string; hint: string; bar?: boolean }> = [
    { kind: 'text', icon: Type, label: () => t('Текст'), hint: '', bar: true },
    { kind: 'h1', icon: Heading1, label: () => t('Чоң башкы сөз'), hint: '#', bar: true },
    { kind: 'h2', icon: Heading2, label: () => t('Кичи башкы сөз'), hint: '##', bar: true },
    { kind: 'h3', icon: Heading3, label: () => t('Эң кичи башкы сөз'), hint: '###' },
    { kind: 'todo', icon: CheckSquare, label: () => t('Белгилей турган иш'), hint: '[ ]', bar: true },
    { kind: 'bullet', icon: List, label: () => t('Тизме'), hint: '-', bar: true },
    { kind: 'num', icon: ListOrdered, label: () => t('Номерленген тизме'), hint: '1.', bar: true },
    { kind: 'quote', icon: Quote, label: () => t('Цитата'), hint: '>', bar: true },
    { kind: 'callout', icon: Lightbulb, label: () => t('Эскертме'), hint: '!', bar: true },
    { kind: 'rule', icon: Minus, label: () => t('Бөлүүчү сызык'), hint: '---', bar: true }
];

type Focus = { id: string; at: number | 'end' };
const fresh = (kind: BlockKind = 'text', indent = 0): Block => ({ id: blockId(), kind, text: '', ...(kind === 'todo' ? { done: false } : {}), ...(indent && INDENTABLE.has(kind) ? { indent } : {}) });

export const BlockEditor: React.FC<{ body: string; onChange: (body: string) => void; autoFocus?: boolean }> = ({ body, onChange, autoFocus }) => {
    const [blocks, setBlocks] = useState<Block[]>(() => parseBlocks(body));
    const refs = useRef(new Map<string, HTMLTextAreaElement | HTMLButtonElement>());
    const focusNext = useRef<Focus | null>(autoFocus ? { id: '', at: 'end' } : null);
    const [slash, setSlash] = useState<{ id: string; q: string; i: number } | null>(null);
    // The block the caret is in (or was last): the bar above acts on it.
    const [cur, setCur] = useState<string | null>(null);
    const [typing, setTyping] = useState(false);
    // The whole note selected (a second Cmd/Ctrl+A), as in Notion: Cmd/Ctrl+C copies it all.
    const [allSel, setAllSel] = useState(false);
    const [menu, setMenu] = useState<string | null>(null);
    const [drag, setDrag] = useState<{ id: string; over: string | null; after: boolean } | null>(null);
    const dragAt = useRef<{ id: string; over: string | null; after: boolean } | null>(null);
    const last = useRef(body);
    // Undo and redo for the whole page: a step is kept when a pause or a new
    // kind of change ends the one before (not one step per letter).
    const past = useRef<Block[][]>([]);
    const future = useRef<Block[][]>([]);
    const lastPush = useRef({ at: 0, kind: '' });

    // Another device (or the list) changed the note: take its text.
    useEffect(() => { if (body !== last.current) { last.current = body; setBlocks(parseBlocks(body)); } }, [body]);

    const commit = (next: Block[], focus?: Focus, kind = 'edit') => {
        const now = Date.now();
        if (kind !== 'type' || lastPush.current.kind !== 'type' || now - lastPush.current.at > 900) {
            past.current.push(blocks);
            if (past.current.length > 200) past.current.shift();
            future.current = [];
        }
        lastPush.current = { at: now, kind };
        setBlocks(next);
        if (focus) focusNext.current = focus;
        const text = serializeBlocks(next);
        last.current = text;
        onChange(text);
    };
    const restore = (from: React.MutableRefObject<Block[][]>, to: React.MutableRefObject<Block[][]>) => {
        const prev = from.current.pop();
        if (!prev) return;
        to.current.push(blocks);
        lastPush.current = { at: 0, kind: '' };
        setBlocks(prev);
        const text = serializeBlocks(prev);
        last.current = text;
        onChange(text);
        const keep = prev.find(b => b.id === cur) ?? prev[prev.length - 1];
        if (keep) focusNext.current = { id: keep.id, at: 'end' };
    };

    // Each textarea as tall as its text.
    // Measured without moving the page: collapsing a line to measure it shrinks
    // the page for a moment, and at the bottom of a note the browser would pull
    // the page up on every key (the jumping at the last line).
    const grow = (el: HTMLTextAreaElement | null) => {
        if (!el) return;
        const y = window.scrollY;
        el.style.height = '0px';
        el.style.height = `${el.scrollHeight}px`;
        if (window.scrollY !== y) window.scrollTo(0, y);
    };
    // The line being written keeps air under it (above the keyboard on a phone),
    // as in a writing app: never typed at the very edge of the screen.
    const keepInView = (el: HTMLElement) => {
        const vv = window.visualViewport;
        const bottom = vv ? vv.offsetTop + vv.height : window.innerHeight;
        const r = el.getBoundingClientRect();
        const room = Math.min(160, (bottom - (vv?.offsetTop ?? 0)) * 0.25);
        if (r.bottom > bottom - room) window.scrollBy({ top: r.bottom - (bottom - room), behavior: 'auto' });
    };
    useLayoutEffect(() => {
        refs.current.forEach(el => { if (el instanceof HTMLTextAreaElement) grow(el); });
        const f = focusNext.current;
        if (!f) return;
        focusNext.current = null;
        const id = f.id || blocks[blocks.length - 1]?.id;
        const el = id ? refs.current.get(id) : undefined;
        if (!el) return;
        el.focus({ preventScroll: true });
        if (el instanceof HTMLTextAreaElement) { const p = f.at === 'end' ? el.value.length : Math.min(f.at, el.value.length); el.setSelectionRange(p, p); }
        keepInView(el);
    });
    // The block menu closes on a click elsewhere or Escape.
    useEffect(() => {
        if (!menu) return;
        const off = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest('.blk-menu, .blk-grip')) setMenu(null); };
        const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(null); };
        document.addEventListener('mousedown', off);
        document.addEventListener('keydown', esc);
        return () => { document.removeEventListener('mousedown', off); document.removeEventListener('keydown', esc); };
    }, [menu]);

    const at = (id: string) => blocks.findIndex(b => b.id === id);
    const replace = (i: number, b: Block, focus?: Focus, kind?: string) => commit(blocks.map((x, k) => (k === i ? b : x)), focus, kind);
    const caretOf = (id: string) => { const el = refs.current.get(id); return el instanceof HTMLTextAreaElement ? el.selectionStart : 'end' as const; };

    const setText = (b: Block, text: string) => {
        const i = at(b.id);
        if (b.kind === 'text') {
            const s = shortcutOf(text);
            if (s) {
                if (s.kind === 'rule') {
                    const f = fresh();
                    commit([...blocks.slice(0, i), { ...b, kind: 'rule', text: '', indent: undefined }, f, ...blocks.slice(i + 1)], { id: f.id, at: 0 });
                    return;
                }
                replace(i, { ...b, kind: s.kind, text: s.text, done: s.done, indent: INDENTABLE.has(s.kind) ? b.indent : undefined }, { id: b.id, at: s.text.length });
                return;
            }
        }
        if (text.startsWith('/') && !b.text) setSlash({ id: b.id, q: '', i: 0 });
        if (slash && slash.id === b.id) {
            if (!text.startsWith('/')) setSlash(null);
            else setSlash({ ...slash, q: text.slice(1), i: 0 });
        }
        replace(i, { ...b, text }, undefined, 'type');
    };

    const options = useMemo(() => {
        if (!slash) return [];
        const q = slash.q.toLowerCase();
        return KINDS.filter(k => !q || k.label().toLowerCase().includes(q) || k.kind.includes(q));
    }, [slash]);

    /** A block turned into another kind (its text kept, unless it was the "/" typed to choose). */
    const turnInto = (b: Block, kind: BlockKind, clear = false) => {
        const i = at(b.id);
        setSlash(null);
        setMenu(null);
        if (kind === 'rule') {
            const f = fresh();
            if (!b.text || clear) commit([...blocks.slice(0, i), { id: b.id, kind: 'rule', text: '' }, f, ...blocks.slice(i + 1)], { id: f.id, at: 0 });
            else commit([...blocks.slice(0, i + 1), { id: blockId(), kind: 'rule', text: '' }, f, ...blocks.slice(i + 1)], { id: f.id, at: 0 });
            return;
        }
        if (b.kind === 'rule') {
            const f = fresh(kind);
            commit([...blocks.slice(0, i + 1), f, ...blocks.slice(i + 1)], { id: f.id, at: 0 });
            return;
        }
        const text = clear ? '' : b.text;
        replace(i, { ...b, kind, text, done: kind === 'todo' ? !!b.done : undefined, indent: INDENTABLE.has(kind) ? b.indent : undefined }, { id: b.id, at: clear ? 0 : caretOf(b.id) });
    };

    /** From the bar: the line the caret is in becomes this kind (again: plain text). */
    const apply = (kind: BlockKind) => {
        const id = cur && blocks.some(b => b.id === cur) ? cur : blocks[blocks.length - 1]?.id;
        const b = id ? blocks[at(id)] : undefined;
        if (!b) return;
        turnInto(b, b.kind === kind && kind !== 'rule' ? 'text' : kind);
    };
    const curBlock = blocks.find(b => b.id === cur) ?? null;

    const indentBy = (b: Block, by: number) => {
        if (!INDENTABLE.has(b.kind)) return false;
        const i = at(b.id);
        const lv = b.indent ?? 0;
        // One level deeper than the block above, at most.
        const above = i > 0 && INDENTABLE.has(blocks[i - 1].kind) ? (blocks[i - 1].indent ?? 0) + 1 : 0;
        const next = Math.max(0, Math.min(MAX_INDENT, above, lv + by));
        if (next === lv) return by > 0;
        replace(i, { ...b, indent: next || undefined }, { id: b.id, at: caretOf(b.id) });
        return true;
    };
    const move = (b: Block, by: number) => {
        const i = at(b.id), j = i + by;
        if (j < 0 || j >= blocks.length) return;
        const next = [...blocks];
        [next[i], next[j]] = [next[j], next[i]];
        commit(next, { id: b.id, at: caretOf(b.id) });
    };
    const duplicate = (b: Block) => {
        const i = at(b.id);
        const copy = { ...b, id: blockId() };
        commit([...blocks.slice(0, i + 1), copy, ...blocks.slice(i + 1)], { id: copy.id, at: 'end' });
        setMenu(null);
    };
    const remove = (b: Block) => {
        const i = at(b.id);
        const next = blocks.filter(x => x.id !== b.id);
        const keep = next.length ? next : [fresh()];
        commit(keep, { id: (blocks[i - 1] ?? keep[0]).id, at: 'end' });
        setMenu(null);
    };
    const addBelow = (b: Block) => {
        const i = at(b.id);
        const f = fresh('text', INDENTABLE.has(b.kind) ? b.indent ?? 0 : 0);
        commit([...blocks.slice(0, i + 1), f, ...blocks.slice(i + 1)], { id: f.id, at: 0 });
        setSlash({ id: f.id, q: '', i: 0 });
    };

    const onKey = (b: Block, e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        const el = e.currentTarget;
        const i = at(b.id);
        if (slash && slash.id === b.id && options.length) {
            if (e.key === 'ArrowDown') { e.preventDefault(); setSlash({ ...slash, i: (slash.i + 1) % options.length }); return; }
            if (e.key === 'ArrowUp') { e.preventDefault(); setSlash({ ...slash, i: (slash.i - 1 + options.length) % options.length }); return; }
            if (e.key === 'Enter') { e.preventDefault(); turnInto(b, options[slash.i].kind, true); return; }
            if (e.key === 'Escape') { e.preventDefault(); setSlash(null); return; }
        }
        const start = el.selectionStart, end = el.selectionEnd;
        const mod = e.metaKey || e.ctrlKey;
        // Undo / redo, for the page.
        if (mod && (e.key === 'z' || e.key === 'Z')) { e.preventDefault(); if (e.shiftKey) restore(future, past); else restore(past, future); return; }
        if (mod && (e.key === 'y' || e.key === 'Y')) { e.preventDefault(); restore(future, past); return; }
        if (mod && e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); move(b, e.key === 'ArrowUp' ? -1 : 1); return; }
        if (mod && (e.key === 'd' || e.key === 'D')) { e.preventDefault(); duplicate(b); return; }
        if (mod && e.key === 'Enter' && b.kind === 'todo') { e.preventDefault(); replace(i, { ...b, done: !b.done }, { id: b.id, at: start }); return; }
        if (e.key === 'Tab') {
            if (indentBy(b, e.shiftKey ? -1 : 1) || INDENTABLE.has(b.kind)) e.preventDefault();
            return;
        }
        if (mod && (e.key === 'a' || e.key === 'A')) {
            // First press: this line (the browser's own). Again, with the line already whole: the note.
            if (allSel || (start === 0 && end === el.value.length && blocks.length > 1)) { e.preventDefault(); setAllSel(true); return; }
        } else if (allSel) {
            if (mod && (e.key === 'c' || e.key === 'C' || e.key === 'x' || e.key === 'X')) {
                e.preventDefault();
                navigator.clipboard?.writeText(serializeBlocks(blocks)).catch(() => undefined);
                if (e.key === 'x' || e.key === 'X') { const f = fresh(); commit([f], { id: f.id, at: 0 }); }
                setAllSel(false);
                return;
            }
            if ((e.key === 'Backspace' || e.key === 'Delete') && !mod) { e.preventDefault(); const f = fresh(); commit([f], { id: f.id, at: 0 }); setAllSel(false); return; }
            if (e.key !== 'Shift' && e.key !== 'Meta' && e.key !== 'Control') setAllSel(false);
        }
        if (e.key === 'Enter' && !e.shiftKey && !mod && !e.nativeEvent.isComposing) {
            e.preventDefault();
            // An empty list line steps out a level, then ends the list.
            if (!b.text && b.kind !== 'text') {
                if (b.indent) { replace(i, { ...b, indent: b.indent - 1 || undefined }, { id: b.id, at: 0 }); return; }
                replace(i, { ...b, kind: 'text', done: undefined }, { id: b.id, at: 0 });
                return;
            }
            const before = b.text.slice(0, start), after = b.text.slice(end);
            const lv = INDENTABLE.has(b.kind) ? b.indent ?? 0 : 0;
            if (start === 0 && b.text) {
                // at the very start: a new block above, the caret stays with the text
                commit([...blocks.slice(0, i), fresh(nextKind(b.kind), lv), ...blocks.slice(i)], { id: b.id, at: 0 });
            } else {
                const f = { ...fresh(nextKind(b.kind), lv), text: after };
                commit([...blocks.slice(0, i), { ...b, text: before }, f, ...blocks.slice(i + 1)], { id: f.id, at: 0 });
            }
            return;
        }
        if (e.key === 'Backspace' && start === 0 && end === 0) {
            // First the kind goes, then the level, then the line joins the one above.
            if (b.kind !== 'text') { e.preventDefault(); replace(i, { ...b, kind: 'text', done: undefined, indent: b.indent }, { id: b.id, at: 0 }); return; }
            if (b.indent) { e.preventDefault(); replace(i, { ...b, indent: b.indent - 1 || undefined }, { id: b.id, at: 0 }); return; }
            if (i > 0) {
                e.preventDefault();
                const prev = blocks[i - 1];
                if (prev.kind === 'rule') { commit([...blocks.slice(0, i - 1), ...blocks.slice(i)], { id: b.id, at: 0 }); return; }
                const join = prev.text.length;
                commit([...blocks.slice(0, i - 1), { ...prev, text: prev.text + b.text }, ...blocks.slice(i + 1)], { id: prev.id, at: join });
            }
            return;
        }
        if (e.key === 'ArrowUp' && start === 0 && i > 0) { e.preventDefault(); focusNext.current = { id: blocks[i - 1].id, at: 'end' }; setBlocks([...blocks]); return; }
        if (e.key === 'ArrowDown' && end === b.text.length && i < blocks.length - 1) { e.preventDefault(); focusNext.current = { id: blocks[i + 1].id, at: 0 }; setBlocks([...blocks]); return; }
    };

    // Several lines pasted: several blocks.
    const onPaste = (b: Block, e: React.ClipboardEvent<HTMLTextAreaElement>) => {
        const text = e.clipboardData.getData('text/plain');
        if (!text.includes('\n')) return;
        e.preventDefault();
        const el = e.currentTarget;
        const i = at(b.id);
        const before = b.text.slice(0, el.selectionStart), after = b.text.slice(el.selectionEnd);
        const lines = text.replace(/\r\n?/g, '\n').split('\n');
        const parsed = parseBlocks(lines.slice(1).join('\n'));
        const first: Block = { ...b, text: before + lines[0] };
        const lastB = parsed[parsed.length - 1];
        const tail = { ...lastB, text: lastB.text + after };
        const mid = [...parsed.slice(0, -1), tail];
        commit([...blocks.slice(0, i), first, ...mid, ...blocks.slice(i + 1)], { id: tail.id, at: lastB.text.length });
    };

    // Dragging a block by its handle: where it would land is drawn as a gold line.
    const startDrag = (b: Block, e: React.PointerEvent<HTMLButtonElement>) => {
        if (e.button !== 0) return;
        const x0 = e.clientX, y0 = e.clientY;
        let moved = false;
        const onMove = (ev: PointerEvent) => {
            if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return;
            moved = true;
            const rows = [...document.querySelectorAll<HTMLElement>('.blk [data-blk]')];
            let over: string | null = null, after = false;
            for (const r of rows) {
                const box = r.getBoundingClientRect();
                if (ev.clientY < box.top + box.height / 2) { over = r.dataset.blk!; after = false; break; }
                over = r.dataset.blk!; after = true;
            }
            dragAt.current = { id: b.id, over, after };
            setDrag(dragAt.current);
        };
        const onUp = () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            const d = dragAt.current;
            dragAt.current = null;
            setDrag(null);
            if (moved && d && d.over && d.over !== b.id) {
                const rest = blocks.filter(x => x.id !== b.id);
                const k = rest.findIndex(x => x.id === d.over);
                const pos = d.after ? k + 1 : k;
                commit([...rest.slice(0, pos), b, ...rest.slice(pos)]);
            } else if (!moved) setMenu(m => (m === b.id ? null : b.id));
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
    };

    const nums = numbersOf(blocks);
    return (
        <div className="blk" data-all={allSel || undefined} data-dragging={drag ? true : undefined} onMouseDown={() => { if (allSel) setAllSel(false); }}>
            <div className="blk-bar" role="toolbar" aria-label={t('Блоктун түрү')} data-typing={typing || undefined} onMouseDown={e => e.preventDefault()}>
                {KINDS.filter(k => k.bar).map(k => (
                    <button key={k.kind} type="button" title={k.hint ? `${k.label()}  ${k.hint}` : k.label()} aria-label={k.label()}
                        aria-pressed={k.kind !== 'rule' && curBlock?.kind === k.kind} data-on={(k.kind !== 'rule' && curBlock?.kind === k.kind) || undefined}
                        onClick={() => apply(k.kind)}><k.icon className="w-[1.05rem] h-[1.05rem]" /></button>
                ))}
                {/* Levels: for lists on a phone, where there is no Tab key. */}
                <button type="button" className="blk-lv" aria-label={t('Сыртка чыгаруу')} title={`${t('Сыртка чыгаруу')}  Shift+Tab`} disabled={!curBlock || !curBlock.indent} onClick={() => curBlock && indentBy(curBlock, -1)}><IndentDecrease className="w-[1.05rem] h-[1.05rem]" /></button>
                <button type="button" aria-label={t('Ичке киргизүү')} title={`${t('Ичке киргизүү')}  Tab`} disabled={!curBlock || !INDENTABLE.has(curBlock.kind)} onClick={() => curBlock && indentBy(curBlock, 1)}><IndentIncrease className="w-[1.05rem] h-[1.05rem]" /></button>
                {typing && <button type="button" className="blk-done" onClick={() => { (document.activeElement as HTMLElement | null)?.blur(); setTyping(false); }}><ChevronDown className="w-4 h-4" />{t('Даяр')}</button>}
            </div>
            {blocks.map((b, idx) => {
                const handle = (
                    <span className="blk-handle" aria-hidden={menu === b.id ? undefined : true}>
                        <button type="button" className="blk-plus" tabIndex={-1} aria-label={t('Астына блок кошуу')} title={t('Астына блок кошуу')} onClick={() => addBelow(b)}><Plus className="w-4 h-4" /></button>
                        <button type="button" className="blk-grip" tabIndex={-1} aria-label={t('Блоктун аракеттери')} title={t('Сүйрөп жылдыруу же басып меню ачуу')} onPointerDown={e => startDrag(b, e)}><GripVertical className="w-4 h-4" /></button>
                    </span>
                );
                const menuEl = menu === b.id && (
                    <div className="blk-menu pop-in" role="menu" aria-label={t('Блоктун аракеттери')}>
                        <span className="blk-menu-h">{t('Башка түргө')}</span>
                        <div className="blk-menu-kinds">
                            {KINDS.map(k => <button key={k.kind} type="button" role="menuitem" data-on={b.kind === k.kind || undefined} title={k.label()} aria-label={k.label()} onClick={() => turnInto(b, k.kind)}><k.icon className="w-4 h-4" /></button>)}
                        </div>
                        <button type="button" role="menuitem" onClick={() => duplicate(b)}><Copy className="w-4 h-4" />{t('Көчүрмөсү')}<kbd>Ctrl D</kbd></button>
                        <button type="button" role="menuitem" disabled={idx === 0} onClick={() => { move(b, -1); setMenu(null); }}><ArrowUp className="w-4 h-4" />{t('Жогору')}<kbd>Ctrl ⇧ ↑</kbd></button>
                        <button type="button" role="menuitem" disabled={idx === blocks.length - 1} onClick={() => { move(b, 1); setMenu(null); }}><ArrowDown className="w-4 h-4" />{t('Төмөн')}<kbd>Ctrl ⇧ ↓</kbd></button>
                        <button type="button" role="menuitem" className="is-danger" onClick={() => remove(b)}><Trash2 className="w-4 h-4" />{t('Өчүрүү')}</button>
                    </div>
                );
                const dropMark = drag && drag.over === b.id && drag.id !== b.id ? (drag.after ? 'after' : 'before') : undefined;
                if (b.kind === 'rule') return (
                    <div key={b.id} className="blk-row is-rule" data-blk={b.id} data-drop={dropMark} data-drag={drag?.id === b.id || undefined}>
                        {handle}{menuEl}
                        <button type="button" className="blk-rule" aria-label={t('Бөлүүчү сызык')}
                            ref={el => { if (el) refs.current.set(b.id, el); else refs.current.delete(b.id); }}
                            onKeyDown={e => {
                                if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); remove(b); }
                                if (e.key === 'Enter') { e.preventDefault(); const f = fresh(); commit([...blocks.slice(0, idx + 1), f, ...blocks.slice(idx + 1)], { id: f.id, at: 0 }); }
                            }}><i /></button>
                    </div>
                );
                const empty = !b.text;
                const placeholder = idx === 0 && blocks.length === 1 ? t('Жазыңыз же «/» басыңыз…')
                    : b.kind === 'h1' || b.kind === 'h2' || b.kind === 'h3' ? t('Башкы сөз') : b.kind === 'todo' ? t('Иш') : b.kind === 'quote' ? t('Цитата') : b.kind === 'callout' ? t('Эскертме') : b.kind === 'text' ? t('«/» — блоктун түрү') : t('Тизме');
                const lv = INDENTABLE.has(b.kind) ? b.indent ?? 0 : 0;
                return (
                    <div key={b.id} className={`blk-row is-${b.kind}`} data-blk={b.id} data-done={b.done || undefined} data-drop={dropMark} data-drag={drag?.id === b.id || undefined}
                        style={lv ? { paddingLeft: `${lv * 1.6}rem` } : undefined}>
                        {handle}{menuEl}
                        {b.kind === 'todo' && (
                            <button type="button" className="blk-check" aria-pressed={!!b.done} aria-label={b.done ? t('Белгини алуу') : t('Белгилөө')}
                                onClick={() => replace(idx, { ...b, done: !b.done })}>{b.done && <Check className="w-3 h-3" strokeWidth={3} />}</button>
                        )}
                        {b.kind === 'bullet' && <span className={`blk-dot lv-${lv % 3}`} aria-hidden="true" />}
                        {b.kind === 'num' && <span className="blk-n tabular" aria-hidden="true">{lv % 3 === 1 ? String.fromCharCode(96 + Math.min(26, nums[idx])) : nums[idx]}.</span>}
                        {b.kind === 'callout' && <Lightbulb className="blk-bulb w-[1.1rem] h-[1.1rem]" aria-hidden="true" />}
                        <textarea
                            ref={el => { if (el) { refs.current.set(b.id, el); grow(el); } else refs.current.delete(b.id); }}
                            className="blk-in" rows={1} value={b.text} spellCheck
                            placeholder={empty ? placeholder : undefined}
                            aria-label={KINDS.find(k => k.kind === b.kind)?.label()}
                            onChange={e => { setText(b, e.target.value); grow(e.target); keepInView(e.target); }}
                            onKeyDown={e => onKey(b, e)}
                            onPaste={e => onPaste(b, e)}
                            onFocus={() => { setCur(b.id); setTyping(true); }}
                            onBlur={() => { window.setTimeout(() => setSlash(s => (s && s.id === b.id ? null : s)), 150); window.setTimeout(() => { if (!(document.activeElement instanceof HTMLTextAreaElement)) setTyping(false); }, 120); }}
                        />
                        {slash && slash.id === b.id && options.length > 0 && (
                            <div className="blk-slash pop-in" role="listbox" aria-label={t('Блоктун түрү')}>
                                {options.map((o, k) => (
                                    <button key={o.kind} type="button" role="option" aria-selected={k === slash.i} data-on={k === slash.i || undefined}
                                        onMouseDown={e => { e.preventDefault(); turnInto(b, o.kind, true); }}>
                                        <o.icon className="w-4 h-4" /><span>{o.label()}</span>{o.hint && <kbd>{o.hint}</kbd>}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                );
            })}
            {/* A tap below the last block writes on. */}
            <button type="button" className="blk-tail" aria-label={t('Улантуу')} onClick={() => {
                const lastBlock = blocks[blocks.length - 1];
                if (lastBlock && lastBlock.kind !== 'rule' && !lastBlock.text) { focusNext.current = { id: lastBlock.id, at: 0 }; setBlocks([...blocks]); return; }
                const f = fresh();
                commit([...blocks, f], { id: f.id, at: 0 });
            }} />
        </div>
    );
};
