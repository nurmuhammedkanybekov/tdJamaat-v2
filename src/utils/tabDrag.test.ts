import { expect, it } from 'vitest';
import { dropAt } from './tabDrag';

it('the drop is under the finger and never leaves the bar', () => {
    expect(dropAt(50, 0, 500, 5)).toBe(0);
    expect(Math.round(dropAt(260, 0, 500, 5))).toBe(2);
    expect(dropAt(450, 0, 500, 5)).toBe(4);
    expect(dropAt(-300, 0, 500, 5)).toBe(0);
    expect(dropAt(9000, 0, 500, 5)).toBe(4);
    expect(dropAt(10, 0, 0, 5)).toBe(0);
});
