import { describe, expect, it } from 'vitest';
import { parseBlocks, serializeBlocks, shortcutOf } from './blocks';

describe('note blocks', () => {
    it('reads every kind and writes it back the same', () => {
        const body = ['# Heading', '## Smaller', '[ ] to do', '[x] done', '- point', '1. first', '2. second', '> a quote', '---', 'plain text', ''].join('\n');
        const blocks = parseBlocks(body);
        expect(blocks.map(b => b.kind)).toEqual(['h1', 'h2', 'todo', 'todo', 'bullet', 'num', 'num', 'quote', 'rule', 'text', 'text']);
        expect(blocks[3].done).toBe(true);
        expect(serializeBlocks(blocks)).toBe(body);
    });
    it('numbers each run from one', () => {
        const blocks = parseBlocks('1. a\n1. b\ntext\n5. c');
        expect(serializeBlocks(blocks)).toBe('1. a\n2. b\ntext\n1. c');
    });
    it('keeps older notes as they were (dash points, checklists)', () => {
        const body = '— a thought\n[ ] \n[x] read';
        expect(serializeBlocks(parseBlocks(body))).toBe('- a thought\n[ ] \n[x] read');
    });
    it('turns typed beginnings into blocks', () => {
        expect(shortcutOf('# ')).toEqual({ kind: 'h1', text: '' });
        expect(shortcutOf('[] buy')).toEqual({ kind: 'todo', text: 'buy', done: false });
        expect(shortcutOf('- x')).toEqual({ kind: 'bullet', text: 'x' });
        expect(shortcutOf('---')).toEqual({ kind: 'rule', text: '' });
        expect(shortcutOf('hello')).toBeNull();
    });
});

describe('nested and new blocks', () => {
    it('keeps levels, a third heading and the callout', () => {
        const body = ['### Small', '- top', '  - inside', '    [ ] deeper', '💡 remember this', '1. a', '  1. a-one', '  2. a-two', '2. b'].join('\n');
        const blocks = parseBlocks(body);
        expect(blocks.map(b => [b.kind, b.indent ?? 0])).toEqual([['h3', 0], ['bullet', 0], ['bullet', 1], ['todo', 2], ['callout', 0], ['num', 0], ['num', 1], ['num', 1], ['num', 0]]);
        expect(serializeBlocks(blocks)).toBe(body);
    });
    it('counts numbered lines per level', () => {
        expect(serializeBlocks(parseBlocks('1. a\n  1. x\n  1. y\n1. b'))).toBe('1. a\n  1. x\n  2. y\n2. b');
    });
    it('turns "### " and "! " into blocks', () => {
        expect(shortcutOf('### ')).toEqual({ kind: 'h3', text: '' });
        expect(shortcutOf('! note')).toEqual({ kind: 'callout', text: 'note' });
    });
});
