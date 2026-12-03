// A note's text as blocks, the way Notion writes: each line is one block
// with its kind told by how it begins — "# " a heading, "## " a smaller one,
// "[ ] " / "[x] " a checkbox, "- " a point, "1. " a numbered line, "> " a
// quote, "---" a rule. Stored as the plain text it always was, so older
// notes open as they are and a note stays readable anywhere.

export type BlockKind = 'text' | 'h1' | 'h2' | 'todo' | 'bullet' | 'num' | 'quote' | 'rule';
export interface Block { id: string; kind: BlockKind; text: string; done?: boolean }

let seq = 0;
export const blockId = () => `b${(++seq).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const PREFIX: Array<[RegExp, BlockKind]> = [
    [/^##\s(.*)$/, 'h2'],
    [/^#\s(.*)$/, 'h1'],
    [/^\[( |x|X)\] ?(.*)$/, 'todo'],
    [/^[-—•]\s(.*)$/, 'bullet'],
    [/^\d+[.)]\s(.*)$/, 'num'],
    [/^>\s?(.*)$/, 'quote']
];

/** One stored line → its block. */
export const lineToBlock = (line: string): Block => {
    if (/^-{3,}\s*$/.test(line) || /^—{2,}\s*$/.test(line)) return { id: blockId(), kind: 'rule', text: '' };
    for (const [re, kind] of PREFIX) {
        const m = re.exec(line);
        if (!m) continue;
        if (kind === 'todo') return { id: blockId(), kind, text: m[2] ?? '', done: m[1].toLowerCase() === 'x' };
        return { id: blockId(), kind, text: m[1] ?? '' };
    }
    return { id: blockId(), kind: 'text', text: line };
};

export const parseBlocks = (body: string): Block[] => {
    const list = body.split('\n').map(lineToBlock);
    return list.length ? list : [{ id: blockId(), kind: 'text', text: '' }];
};

export const blockToLine = (b: Block, n = 1): string => {
    switch (b.kind) {
        case 'h1': return `# ${b.text}`;
        case 'h2': return `## ${b.text}`;
        case 'todo': return `[${b.done ? 'x' : ' '}] ${b.text}`;
        case 'bullet': return `- ${b.text}`;
        case 'num': return `${n}. ${b.text}`;
        case 'quote': return `> ${b.text}`;
        case 'rule': return '---';
        default: return b.text;
    }
};

/** Blocks → the stored text; numbered lines count on within each run. */
export const serializeBlocks = (blocks: Block[]): string => {
    let n = 0;
    return blocks.map(b => { n = b.kind === 'num' ? n + 1 : 0; return blockToLine(b, n || 1); }).join('\n');
};

/** What a block typed at its start turns into ("# " → heading, …), if anything. */
export const shortcutOf = (text: string): { kind: BlockKind; text: string; done?: boolean } | null => {
    if (/^-{3}$/.test(text)) return { kind: 'rule', text: '' };
    if (/^##\s/.test(text)) return { kind: 'h2', text: text.slice(3) };
    if (/^#\s/.test(text)) return { kind: 'h1', text: text.slice(2) };
    if (/^\[\]\s|^\[ \]\s/.test(text)) return { kind: 'todo', text: text.replace(/^\[ ?\]\s/, ''), done: false };
    if (/^\[x\]\s/i.test(text)) return { kind: 'todo', text: text.slice(4), done: true };
    if (/^[-*•]\s/.test(text)) return { kind: 'bullet', text: text.slice(2) };
    if (/^1[.)]\s/.test(text)) return { kind: 'num', text: text.slice(3) };
    if (/^>\s/.test(text)) return { kind: 'quote', text: text.slice(2) };
    return null;
};

/** The kind a new block takes after Enter: lists go on, the rest is text. */
export const nextKind = (k: BlockKind): BlockKind => (k === 'todo' || k === 'bullet' || k === 'num' ? k : 'text');
