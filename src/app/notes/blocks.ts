// A note's text as blocks, the way Notion writes: each line is one block
// with its kind told by how it begins — "# " a heading, "## " a smaller one,
// "### " the smallest, "[ ] " / "[x] " a checkbox, "- " a point, "1. " a
// numbered line, "> " a quote, "💡 " a callout, "---" a rule. Two spaces in
// front put a line one level in (nested lists, up to three levels). Stored as
// the plain text it always was, so older notes open as they are and a note
// stays readable anywhere.

export type BlockKind = 'text' | 'h1' | 'h2' | 'h3' | 'todo' | 'bullet' | 'num' | 'quote' | 'callout' | 'rule';
export interface Block { id: string; kind: BlockKind; text: string; done?: boolean; indent?: number }

export const MAX_INDENT = 3;
/** Kinds that can sit one level in (lists and plain lines). */
export const INDENTABLE = new Set<BlockKind>(['text', 'todo', 'bullet', 'num']);

let seq = 0;
export const blockId = () => `b${(++seq).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const CALLOUT = '💡 ';
const PREFIX: Array<[RegExp, BlockKind]> = [
    [/^###\s(.*)$/, 'h3'],
    [/^##\s(.*)$/, 'h2'],
    [/^#\s(.*)$/, 'h1'],
    [/^\[( |x|X)\] ?(.*)$/, 'todo'],
    [/^[-—•]\s(.*)$/, 'bullet'],
    [/^\d+[.)]\s(.*)$/, 'num'],
    [/^💡\s?(.*)$/u, 'callout'],
    [/^>\s?(.*)$/, 'quote']
];

/** One stored line → its block. */
export const lineToBlock = (raw: string): Block => {
    // Leading pairs of spaces: how far in (only for lists and plain lines).
    const pad = /^((?: {2})+)(?=\S)/.exec(raw);
    const level = pad ? Math.min(MAX_INDENT, pad[1].length / 2) : 0;
    const line = pad ? raw.slice(pad[1].length) : raw;
    if (/^-{3,}\s*$/.test(raw) || /^—{2,}\s*$/.test(raw)) return { id: blockId(), kind: 'rule', text: '' };
    for (const [re, kind] of PREFIX) {
        const m = re.exec(line);
        if (!m) continue;
        const indent = INDENTABLE.has(kind) && level ? { indent: level } : {};
        if (kind === 'todo') return { id: blockId(), kind, text: m[2] ?? '', done: m[1].toLowerCase() === 'x', ...indent };
        if (!INDENTABLE.has(kind) && level) break; // a heading with spaces before it stays as it was typed
        return { id: blockId(), kind, text: m[1] ?? '', ...indent };
    }
    if (level && line !== raw) {
        // A plain line one level in, unless the spaces are just part of the text.
        return { id: blockId(), kind: 'text', text: line, indent: level };
    }
    return { id: blockId(), kind: 'text', text: raw };
};

export const parseBlocks = (body: string): Block[] => {
    const list = body.split('\n').map(lineToBlock);
    return list.length ? list : [{ id: blockId(), kind: 'text', text: '' }];
};

export const blockToLine = (b: Block, n = 1): string => {
    const pad = b.indent && INDENTABLE.has(b.kind) ? '  '.repeat(b.indent) : '';
    switch (b.kind) {
        case 'h1': return `# ${b.text}`;
        case 'h2': return `## ${b.text}`;
        case 'h3': return `### ${b.text}`;
        case 'todo': return `${pad}[${b.done ? 'x' : ' '}] ${b.text}`;
        case 'bullet': return `${pad}- ${b.text}`;
        case 'num': return `${pad}${n}. ${b.text}`;
        case 'quote': return `> ${b.text}`;
        case 'callout': return `${CALLOUT}${b.text}`;
        case 'rule': return '---';
        default: return `${pad}${b.text}`;
    }
};

/** The number a numbered block shows: counted within its run, at its own level. */
export const numbersOf = (blocks: Block[]): number[] => {
    const counters: number[] = [];
    return blocks.map(b => {
        const lv = b.indent ?? 0;
        if (b.kind !== 'num') {
            // A line at a level ends the runs at that level and deeper.
            counters.length = b.kind === 'text' && !b.text && !lv ? 0 : Math.min(counters.length, lv);
            return 0;
        }
        counters.length = lv + 1;
        counters[lv] = (counters[lv] ?? 0) + 1;
        return counters[lv];
    });
};

/** Blocks → the stored text; numbered lines count on within each run. */
export const serializeBlocks = (blocks: Block[]): string => {
    const nums = numbersOf(blocks);
    return blocks.map((b, i) => blockToLine(b, nums[i] || 1)).join('\n');
};

/** What a block typed at its start turns into ("# " → heading, …), if anything. */
export const shortcutOf = (text: string): { kind: BlockKind; text: string; done?: boolean } | null => {
    if (/^-{3}$/.test(text)) return { kind: 'rule', text: '' };
    if (/^###\s/.test(text)) return { kind: 'h3', text: text.slice(4) };
    if (/^##\s/.test(text)) return { kind: 'h2', text: text.slice(3) };
    if (/^#\s/.test(text)) return { kind: 'h1', text: text.slice(2) };
    if (/^\[\]\s|^\[ \]\s/.test(text)) return { kind: 'todo', text: text.replace(/^\[ ?\]\s/, ''), done: false };
    if (/^\[x\]\s/i.test(text)) return { kind: 'todo', text: text.slice(4), done: true };
    if (/^[-*•]\s/.test(text)) return { kind: 'bullet', text: text.slice(2) };
    if (/^1[.)]\s/.test(text)) return { kind: 'num', text: text.slice(3) };
    if (/^>\s/.test(text)) return { kind: 'quote', text: text.slice(2) };
    if (/^!\s/.test(text)) return { kind: 'callout', text: text.slice(2) };
    return null;
};

/** The kind a new block takes after Enter: lists go on, the rest is text. */
export const nextKind = (k: BlockKind): BlockKind => (k === 'todo' || k === 'bullet' || k === 'num' ? k : 'text');

/** The page's headings, for its outline. */
export const outlineOf = (blocks: Block[]) => blocks.filter(b => (b.kind === 'h1' || b.kind === 'h2' || b.kind === 'h3') && b.text.trim()).map(b => ({ id: b.id, kind: b.kind, text: b.text.trim() }));
