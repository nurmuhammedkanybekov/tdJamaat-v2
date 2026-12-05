// The page's text, written block by block (see blocks.ts): always ready to
// type into, no "edit" switch. Enter starts the next block (a list goes on;
// Enter on an empty list line ends the list), Backspace at the start undoes
// a block's kind and then joins it to the one above, the arrows walk between
// blocks, "/" on an empty line opens the list of kinds, and "# ", "[ ] ",
// "- ", "1. ", "> ", "---" typed at the start turn the line into that kind.
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, CheckSquare, ChevronDown, Heading1, Heading2, List, ListOrdered, Minus, Quote, Type } from 'lucide-react';
import { t } from '../../i18n';
import type { Block, BlockKind } from './blocks';
import { blockId, nextKind, parseBlocks, serializeBlocks, shortcutOf } from './blocks';

const KINDS: Array<{ kind: BlockKind; icon: React.ComponentType<{ className?: string }>; label: () => string; hint: string }> = [
    { kind: 'text', icon: Type, label: () => t('Текст'), hint: '' },
    { kind: 'h1', icon: Heading1, label: () => t('Чоң башкы сөз'), hint: '#' },
    { kind: 'h2', icon: Heading2, label: () => t('Кичи башкы сөз'), hint: '##' },
    { kind: 'todo', icon: CheckSquare, label: () => t('Белгилей турган иш'), hint: '[ ]' },
    { kind: 'bullet', icon: List, label: () => t('Тизме'), hint: '-' },
    { kind: 'num', icon: ListOrdered, label: () => t('Номерленген тизме'), hint: '1.' },
    { kind: 'quote', icon: Quote, label: () => t('Цитата'), hint: '>' },
    { kind: 'rule', icon: Minus, label: () => t('Бөлүүчү сызык'), hint: '---' }
];

type Focus = { id: string; at: number | 'end' };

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
    const last = useRef(body);

    // Another device (or the list) changed the note: take its text.
    useEffect(() => { if (body !== last.current) { last.current = body; setBlocks(parseBlocks(body)); } }, [body]);

    const commit = (next: Block[], focus?: Focus) => {
        setBlocks(next);
        if (focus) focusNext.current = focus;
        const text = serializeBlocks(next);
        last.current = text;
        onChange(text);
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

    const at = (id: string) => blocks.findIndex(b => b.id === id);
    const replace = (i: number, b: Block, focus?: Focus) => commit(blocks.map((x, k) => (k === i ? b : x)), focus);

    const setText = (b: Block, text: string) => {
        const i = at(b.id);
        if (b.kind === 'text') {
            const s = shortcutOf(text);
            if (s) {
                if (s.kind === 'rule') {
                    const fresh: Block = { id: blockId(), kind: 'text', text: '' };
                    commit([...blocks.slice(0, i), { ...b, kind: 'rule', text: '' }, fresh, ...blocks.slice(i + 1)], { id: fresh.id, at: 0 });
                    return;
                }
                replace(i, { ...b, kind: s.kind, text: s.text, done: s.done }, { id: b.id, at: s.text.length });
                return;
            }
        }
        if (text.startsWith('/') && !b.text) setSlash({ id: b.id, q: '', i: 0 });
        if (slash && slash.id === b.id) {
            if (!text.startsWith('/')) setSlash(null);
            else setSlash({ ...slash, q: text.slice(1), i: 0 });
        }
        replace(i, { ...b, text });
    };

    const options = useMemo(() => {
        if (!slash) return [];
        const q = slash.q.toLowerCase();
        return KINDS.filter(k => !q || k.label().toLowerCase().includes(q) || k.kind.includes(q));
    }, [slash]);

    const pick = (b: Block, kind: BlockKind) => {
        const i = at(b.id);
        setSlash(null);
        if (kind === 'rule') {
            const fresh: Block = { id: blockId(), kind: 'text', text: '' };
            commit([...blocks.slice(0, i), { ...b, kind: 'rule', text: '' }, fresh, ...blocks.slice(i + 1)], { id: fresh.id, at: 0 });
        } else replace(i, { ...b, kind, text: '', done: kind === 'todo' ? false : undefined }, { id: b.id, at: 0 });
    };

    /** From the bar: the line the caret is in becomes this kind (again: plain text). */
    const apply = (kind: BlockKind) => {
        const id = cur && blocks.some(b => b.id === cur) ? cur : blocks[blocks.length - 1]?.id;
        const i = id ? at(id) : -1;
        if (i < 0) return;
        const b = blocks[i];
        const el = refs.current.get(b.id);
        const caret = el instanceof HTMLTextAreaElement ? el.selectionStart : b.text.length;
        if (kind === 'rule') {
            const fresh: Block = { id: blockId(), kind: 'text', text: '' };
            const rule: Block = { id: blockId(), kind: 'rule', text: '' };
            // An empty line turns into the rule; otherwise it goes below.
            if (!b.text && b.kind === 'text') commit([...blocks.slice(0, i), { ...b, kind: 'rule' }, fresh, ...blocks.slice(i + 1)], { id: fresh.id, at: 0 });
            else commit([...blocks.slice(0, i + 1), rule, fresh, ...blocks.slice(i + 1)], { id: fresh.id, at: 0 });
            return;
        }
        if (b.kind === 'rule') {
            const fresh: Block = { id: blockId(), kind, text: '', done: kind === 'todo' ? false : undefined };
            commit([...blocks.slice(0, i + 1), fresh, ...blocks.slice(i + 1)], { id: fresh.id, at: 0 });
            return;
        }
        const next = b.kind === kind ? 'text' : kind;
        replace(i, { ...b, kind: next, done: next === 'todo' ? !!b.done : undefined }, { id: b.id, at: caret });
    };
    const curKind = blocks.find(b => b.id === cur)?.kind ?? null;

    const onKey = (b: Block, e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        const el = e.currentTarget;
        const i = at(b.id);
        if (slash && slash.id === b.id && options.length) {
            if (e.key === 'ArrowDown') { e.preventDefault(); setSlash({ ...slash, i: (slash.i + 1) % options.length }); return; }
            if (e.key === 'ArrowUp') { e.preventDefault(); setSlash({ ...slash, i: (slash.i - 1 + options.length) % options.length }); return; }
            if (e.key === 'Enter') { e.preventDefault(); pick(b, options[slash.i].kind); return; }
            if (e.key === 'Escape') { e.preventDefault(); setSlash(null); return; }
        }
        const start = el.selectionStart, end = el.selectionEnd;
        const mod = e.metaKey || e.ctrlKey;
        if (mod && (e.key === 'a' || e.key === 'A')) {
            // First press: this line (the browser's own). Again, with the line already whole: the note.
            if (allSel || (start === 0 && end === el.value.length && blocks.length > 1)) { e.preventDefault(); setAllSel(true); return; }
        } else if (allSel) {
            if (mod && (e.key === 'c' || e.key === 'C' || e.key === 'x' || e.key === 'X')) {
                e.preventDefault();
                navigator.clipboard?.writeText(serializeBlocks(blocks)).catch(() => undefined);
                if (e.key === 'x' || e.key === 'X') { const fresh: Block = { id: blockId(), kind: 'text', text: '' }; commit([fresh], { id: fresh.id, at: 0 }); }
                setAllSel(false);
                return;
            }
            if (e.key !== 'Shift' && e.key !== 'Meta' && e.key !== 'Control') setAllSel(false);
        }
        if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            // An empty list line ends the list.
            if (!b.text && b.kind !== 'text') { replace(i, { ...b, kind: 'text', done: undefined }, { id: b.id, at: 0 }); return; }
            const before = b.text.slice(0, start), after = b.text.slice(end);
            const fresh: Block = { id: blockId(), kind: start === 0 && b.text ? b.kind : nextKind(b.kind), text: start === 0 && b.text ? '' : after, done: false };
            if (start === 0 && b.text) {
                // at the very start: a new block above, the caret stays with the text
                commit([...blocks.slice(0, i), { ...fresh, kind: nextKind(b.kind) }, ...blocks.slice(i)], { id: b.id, at: 0 });
            } else {
                commit([...blocks.slice(0, i), { ...b, text: before }, fresh, ...blocks.slice(i + 1)], { id: fresh.id, at: 0 });
            }
            return;
        }
        if (e.key === 'Backspace' && start === 0 && end === 0) {
            if (b.kind !== 'text') { e.preventDefault(); replace(i, { ...b, kind: 'text', done: undefined }, { id: b.id, at: 0 }); return; }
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

    let n = 0;
    return (
        <div className="blk" data-all={allSel || undefined} onMouseDown={() => { if (allSel) setAllSel(false); }}>
            <div className="blk-bar" role="toolbar" aria-label={t('Блоктун түрү')} data-typing={typing || undefined} onMouseDown={e => e.preventDefault()}>
                {KINDS.map(k => (
                    <button key={k.kind} type="button" title={k.hint ? `${k.label()}  ${k.hint}` : k.label()} aria-label={k.label()}
                        aria-pressed={k.kind !== 'rule' && curKind === k.kind} data-on={(k.kind !== 'rule' && curKind === k.kind) || undefined}
                        onClick={() => apply(k.kind)}><k.icon className="w-[1.05rem] h-[1.05rem]" /></button>
                ))}
                {typing && <button type="button" className="blk-done" onClick={() => { (document.activeElement as HTMLElement | null)?.blur(); setTyping(false); }}><ChevronDown className="w-4 h-4" />{t('Даяр')}</button>}
            </div>
            {blocks.map((b, idx) => {
                n = b.kind === 'num' ? n + 1 : 0;
                if (b.kind === 'rule') return (
                    <button key={b.id} type="button" className="blk-rule" aria-label={t('Бөлүүчү сызык')}
                        ref={el => { if (el) refs.current.set(b.id, el); else refs.current.delete(b.id); }}
                        onKeyDown={e => {
                            if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); const next = blocks.filter(x => x.id !== b.id); commit(next.length ? next : [{ id: blockId(), kind: 'text', text: '' }], { id: (blocks[idx - 1] ?? blocks[idx + 1])?.id ?? '', at: 'end' }); }
                            if (e.key === 'Enter') { e.preventDefault(); const fresh: Block = { id: blockId(), kind: 'text', text: '' }; commit([...blocks.slice(0, idx + 1), fresh, ...blocks.slice(idx + 1)], { id: fresh.id, at: 0 }); }
                        }}><i /></button>
                );
                const empty = !b.text;
                const placeholder = idx === 0 && blocks.length === 1 ? t('Жазыңыз же «/» басыңыз…')
                    : b.kind === 'h1' || b.kind === 'h2' ? t('Башкы сөз') : b.kind === 'todo' ? t('Иш') : b.kind === 'quote' ? t('Цитата') : b.kind === 'text' ? '' : t('Тизме');
                return (
                    <div key={b.id} className={`blk-row is-${b.kind}`} data-done={b.done || undefined}>
                        {b.kind === 'todo' && (
                            <button type="button" className="blk-check" aria-pressed={!!b.done} aria-label={b.done ? t('Белгини алуу') : t('Белгилөө')}
                                onClick={() => replace(idx, { ...b, done: !b.done })}>{b.done && <Check className="w-3 h-3" strokeWidth={3} />}</button>
                        )}
                        {b.kind === 'bullet' && <span className="blk-dot" aria-hidden="true" />}
                        {b.kind === 'num' && <span className="blk-n tabular" aria-hidden="true">{n}.</span>}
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
                                        onMouseDown={e => { e.preventDefault(); pick(b, o.kind); }}>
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
                const fresh: Block = { id: blockId(), kind: 'text', text: '' };
                commit([...blocks, fresh], { id: fresh.id, at: 0 });
            }} />
        </div>
    );
};
