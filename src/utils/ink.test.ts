import { describe, expect, it } from 'vitest';
import { decodePoints, encodePoints } from './ink';

describe('ink points', () => {
    it('keep a tenth of a unit, so a zoomed page shows no steps', () => {
        const pts: Array<[number, number, number]> = [[10.26, 20.04, 0.5], [11.73, 22.4, 0.62], [13.05, 25.91, 1]];
        const back = decodePoints(encodePoints(pts));
        back.forEach((p, i) => {
            expect(Math.abs(p[0] - pts[i][0])).toBeLessThanOrEqual(0.05);
            expect(Math.abs(p[1] - pts[i][1])).toBeLessThanOrEqual(0.05);
            expect(Math.abs(p[2] - pts[i][2])).toBeLessThan(0.01);
        });
    });
    it('still read the strokes saved before, in whole units', () => {
        expect(decodePoints('10,20,128 2,3,0')).toEqual([[10, 20, 128 / 255], [12, 23, 128 / 255]]);
    });
});
