import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Pt } from './inkShape';
import { caught, dense, fromSpeed, moved, straight, lighten, near, pack, rub, steady, unpack } from './inkShape';

const box = new Map<string, string>();
let full = Infinity;
vi.stubGlobal('localStorage', { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => { if (v.length > full) throw new Error('quota'); box.set(k, v); } });
vi.stubGlobal('window', { dispatchEvent: () => true });
import { compact, decodePoints, inkOf, loadInk, normalizeInk, saveInkDoc } from './ink';

// a line of handwriting as a pencil gives it, 240 points a second with a tremble of a tenth of a millimetre
const hand = (n = 400): Pt[] => Array.from({ length: n }, (_, i) => { const a = i / 14; return [100 + i * 0.9 + 14 * Math.sin(a) + 0.25 * Math.sin(i * 2.3), 300 + 18 * Math.cos(a * 1.3) + 0.25 * Math.cos(i * 3.1), 0.35 + 0.2 * Math.sin(a / 2)]; });
const old = (pts: Pt[]) => { let x = 0, y = 0, p = 0; return '~' + pts.map(q => { const X = Math.round(q[0] * 10), Y = Math.round(q[1] * 10), P = Math.round(q[2] * 255); const s = `${X - x},${Y - y},${P - p}`; x = X; y = Y; p = P; return s; }).join(' '); };
const away = (a: Pt[], b: Pt[]) => Math.max(...a.map(p => { let d = Infinity; for (let i = 1; i < b.length; i++) { const [x, y] = b[i - 1], dx = b[i][0] - x, dy = b[i][1] - y, k = Math.max(0, Math.min(1, ((p[0] - x) * dx + (p[1] - y) * dy) / (dx * dx + dy * dy || 1))); d = Math.min(d, Math.hypot(x + k * dx - p[0], y + k * dy - p[1])); } return d; }));

describe('ink', () => {
    beforeEach(() => { box.clear(); full = Infinity; });
    it('packed points come back within a twentieth of a unit', () => {
        const pts = hand(80), back = unpack(pack(pts));
        expect(back).toHaveLength(80);
        back.forEach((p, i) => { expect(Math.abs(p[0] - pts[i][0])).toBeLessThanOrEqual(0.051); expect(Math.abs(p[2] - pts[i][2])).toBeLessThan(0.01); });
        expect(unpack(pack([[-3.2, 0, 0], [999.9, 1413.9, 1]]))).toEqual([[-3.2, 0, 0], [999.9, 1413.9, 1]]);
    });
    it('a saved stroke looks like the drawn one and is at least five times smaller', () => {
        const drawn = steady(hand()), saved = unpack(pack(lighten(drawn)));
        expect(away(dense(drawn), dense(saved))).toBeLessThan(0.5);
        expect(pack(lighten(drawn)).length * 5).toBeLessThan(old(hand()).length);
    });
    it('steadying takes the tremble out but keeps the size of the letters', () => {
        const clean = Array.from({ length: 400 }, (_, i): Pt => { const a = i / 14; return [100 + i * 0.9 + 14 * Math.sin(a), 300 + 18 * Math.cos(a * 1.3), 0.5]; });
        const turn = (p: Pt[]) => p.slice(2).reduce((n, q, i) => n + Math.abs(Math.atan2(q[1] - p[i + 1][1], q[0] - p[i + 1][0]) - Math.atan2(p[i + 1][1] - p[i][1], p[i + 1][0] - p[i][0])), 0);
        expect(away(steady(hand()), clean)).toBeLessThan(0.7);
        expect(turn(steady(hand()))).toBeLessThan(turn(hand()) / 2);
    });
    it('a quick corner stays a corner', () => {
        const z: Pt[] = [[0, 0, .5], [40, 0, .5], [80, 0, .5], [40, 40, .5], [0, 80, .5]];
        expect(steady(z).map(p => [p[0], p[1]])).toEqual(z.map(p => [p[0], p[1]]));
    });
    it('a finger draws thinner when it goes quickly', () => {
        const slow = fromSpeed([[0, 0, 0], [1, 0, 16], [2, 0, 32]]), quick = fromSpeed([[0, 0, 0], [90, 0, 16], [180, 0, 32]]);
        expect(quick[2][2]).toBeLessThan(slow[2][2]);
    });
    it('the eraser finds the line between two far points and cuts out only what it touched', () => {
        const line: Pt[] = [[0, 0, .5], [100, 0, .5], [200, 0, .5]];
        expect(near(line, 50, 3, 5)).toBe(true);
        expect(rub(line, 50, 30, 5)).toBeNull();
        const left = rub(line, 100, 0, 10)!;
        expect(left).toHaveLength(2);
        expect(left[0][left[0].length - 1][0]).toBeLessThanOrEqual(90);
        expect(left[1][0][0]).toBeGreaterThanOrEqual(110);
        expect(rub([[0, 0, .5], [300, 0, .5]], 150, 0, 6)).toHaveLength(2);
        expect(rub([[5, 5, .5]], 5, 5, 3)).toEqual([]);
    });
    it('a loop takes the word it goes around and leaves its neighbour', () => {
        const loop: Array<[number, number]> = [[0, 0], [100, 0], [100, 100], [0, 100]];
        expect(caught([[10, 50, .5], [90, 50, .5]], loop)).toBe(true);
        expect(caught([[10, 50, .5], [110, 50, .5]], loop)).toBe(true);
        expect(caught([[80, 50, .5], [300, 50, .5]], loop)).toBe(false);
        expect(moved([[1, 2, .5]], 10, -1)).toEqual([[11, 1, .5]]);
    });
    it('a held line becomes straight, a letter does not', () => {
        expect(straight([[0, 0, .4], [50, 3, .4], [100, 2, .4]])).toEqual([[0, 0, .4], [100, 0, .4]].map(p => [p[0], p[1], expect.closeTo(.4)]));
        expect(straight(hand(200))).toBeNull();
        expect(straight([[0, 0, .4], [50, 40, .4], [100, 0, .4]])).toBeNull();
    });
    it('still read the strokes saved before', () => {
        expect(decodePoints('10,20,128 2,3,0')).toEqual([[10, 20, 128 / 255], [12, 23, 128 / 255]]);
        const d = compact({ pages: 1, at: 5, strokes: [{ t: 'pen', c: '#1d1b18', w: 3, pg: 0, p: old(hand()) }] });
        expect(d.strokes[0].p[0]).toBe('!');
        expect(compact(d)).toBe(d);
    });
    it('a long note is never cut', () => {
        const strokes = Array.from({ length: 900 }, () => ({ t: 'pen', c: '#1d1b18', w: 3, pg: 0, p: old(hand(120)) }));
        expect(normalizeInk({ a: { pages: 3, strokes, at: 1 } }).a.strokes).toHaveLength(900);
    });
    it('says when there is no room, after making the old pages smaller', () => {
        const strokes = Array.from({ length: 10 }, () => ({ t: 'pen' as const, c: '#1d1b18', w: 3, pg: 0, p: old(hand()) }));
        expect(saveInkDoc('a', { pages: 1, strokes, at: 0 })).toBe(true);
        full = 20000;
        expect(saveInkDoc('b', { pages: 1, strokes: strokes.slice(0, 2), at: 0 })).toBe(true);
        expect(inkOf('a').strokes).toHaveLength(10);
        full = 100;
        expect(saveInkDoc('c', { pages: 1, strokes, at: 0 })).toBe(false);
        expect(Object.keys(loadInk())).toEqual(['a', 'b']);
    });
});
