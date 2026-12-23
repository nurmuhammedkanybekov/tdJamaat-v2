import { describe, expect, it } from 'vitest';
import { joinBoxes, markOnly, sheetOf } from './tajweedPaint';

const box = (x: number, w: number, g = 'gh', y = 0) => ({ x, y, w, h: 40, g });

describe('tajweed colours laid under the text', () => {
    it('makes one box of touching pieces of the same colour, from either side', () => {
        expect(joinBoxes([box(30, 10), box(20, 10)])).toEqual([box(20, 20)]);
        expect(joinBoxes([box(20, 10), box(30, 10)])).toEqual([box(20, 20)]);
    });
    it('keeps other colours, other lines and distant pieces apart', () => {
        expect(joinBoxes([box(30, 10), box(20, 10, 'tf')])).toHaveLength(2);
        expect(joinBoxes([box(30, 10), box(20, 10, 'gh', 60)])).toHaveLength(2);
        expect(joinBoxes([box(30, 10), box(5, 10)])).toHaveLength(2);
    });
    it('draws one path for each colour, in that colour', () => {
        const svg = decodeURIComponent(sheetOf([box(0, 5), box(50, 5), box(9, 3, 'tf')], 100, 40, g => (g === 'tf' ? '#5b2fa6' : '#2f8a46')));
        expect(svg.match(/<path/g)).toHaveLength(2);
        expect(svg).toContain('fill="#5b2fa6" d="M9 0h3v40h-3z"');
        expect(svg).toContain('width="100" height="40"');
    });
    it('knows a colour that belongs to the tanween alone', () => {
        const damm = '\u0631\u065E', kasr = '\u0631\u0656';
        expect(markOnly(damm, 1, 2)).toEqual({ base: 0, below: false });
        expect(markOnly(kasr, 1, 2)).toEqual({ base: 0, below: true });
        expect(markOnly(damm, 0, 2)).toBeNull();
    });
});
