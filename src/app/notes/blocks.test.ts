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
