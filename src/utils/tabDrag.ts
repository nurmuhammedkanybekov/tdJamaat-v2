/** The place of the drop, counted in sections from 0, for a finger at `x`. It stays inside the bar however far the finger goes. */
export const dropAt = (x: number, left: number, width: number, n: number) => (width > 0 ? Math.min(n - 1, Math.max(0, ((x - left) / width) * n - .5)) : 0);
