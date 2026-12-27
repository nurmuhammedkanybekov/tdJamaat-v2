/** Points of a stroke in page units (a page is 1000 wide), pressure from 0 to 1. Nothing here touches the screen. */
export type Pt = [number, number, number];

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

/** Takes the tremble out of a hand without a delay and without cutting corners. Points that stand close are averaged with their neighbours, points of a quick line are left alone. */
export const steady = (raw: Pt[]): Pt[] => {
    if (raw.length < 3) return raw;
    let pts: Pt[] = [raw[0]];
    for (let i = 1; i < raw.length; i++) {
        const a = pts[pts.length - 1], b = raw[i];
        if (Math.hypot(b[0] - a[0], b[1] - a[1]) >= 0.7) pts.push(b);
        else a[2] = Math.max(a[2], b[2]);
    }
    const last = raw[raw.length - 1];
    if (pts.length === 1) return [pts[0], last];
    if (pts[pts.length - 1] !== last) pts.push(last);
    for (let pass = 0; pass < 3; pass++) {
        const src = pts;
        pts = src.map((p, i) => {
            if (i === 0 || i === src.length - 1) return p;
            const a = src[i - 1], b = src[i + 1];
            const gap = (Math.hypot(p[0] - a[0], p[1] - a[1]) + Math.hypot(b[0] - p[0], b[1] - p[1])) / 2;
            const k = 0.5 * clamp(1 - gap / 14);
            return [p[0] + ((a[0] + b[0]) / 2 - p[0]) * k, p[1] + ((a[1] + b[1]) / 2 - p[1]) * k, p[2]];
        });
    }
    // Pressure changes slower than the hand moves. A pencil often reports nothing for its first point.
    const press = pts.map(p => p[2]);
    if (press.length > 2) press[0] = Math.min(press[0] || 1, press[1]);
    for (let pass = 0; pass < 3; pass++) for (let i = 1; i < press.length - 1; i++) press[i] = (press[i - 1] + 2 * press[i] + press[i + 1]) / 4;
    return pts.map((p, i) => [p[0], p[1], press[i]]);
};

/** A finger and a mouse have no pressure, so a quick line is made a little thinner. */
export const fromSpeed = (raw: Array<[number, number, number]>): Pt[] => {
    let v = 0;
    return raw.map(([x, y, time], i) => {
        if (i) { const [a, b, was] = raw[i - 1]; v += (Math.hypot(x - a, y - b) / Math.max(1, time - was) - v) * 0.25; }
        return [x, y, clamp(0.62 - v * 0.09, 0.3, 0.62)];
    });
};

/** Leaves only the points the curve needs, which makes a saved page many times smaller. */
export const lighten = (pts: Pt[], tol = 0.16): Pt[] => {
    if (pts.length < 3) return pts;
    const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
    const stack: Array<[number, number]> = [[0, pts.length - 1]];
    while (stack.length) {
        const [a, b] = stack.pop()!;
        const [ax, ay, ap] = pts[a], [bx, by, bp] = pts[b];
        const dx = bx - ax, dy = by - ay, dp = (bp - ap) * 5, len = dx * dx + dy * dy + dp * dp || 1;
        let far = 0, at = -1;
        for (let i = a + 1; i < b; i++) {
            const x = pts[i][0] - ax, y = pts[i][1] - ay, p = (pts[i][2] - ap) * 5;
            const k = clamp((x * dx + y * dy + p * dp) / len);
            const d = Math.hypot(x - k * dx, y - k * dy, p - k * dp);
            if (d > far) { far = d; at = i; }
        }
        if (far > tol) { keep[at] = 1; stack.push([a, at], [at, b]); }
    }
    return pts.filter((_, i) => keep[i]);
};

/** A smooth curve that goes through every point (centripetal Catmull-Rom, so it neither loops nor overshoots). */
export const dense = (pts: Pt[], step = 1.6, most = 64): Pt[] => {
    if (pts.length < 2) return pts;
    const out: Pt[] = [pts[0]];
    const at = (i: number): Pt => {
        if (i < 0) return [2 * pts[0][0] - pts[1][0], 2 * pts[0][1] - pts[1][1], pts[0][2]];
        if (i >= pts.length) { const a = pts[pts.length - 1], b = pts[pts.length - 2]; return [2 * a[0] - b[0], 2 * a[1] - b[1], a[2]]; }
        return pts[i];
    };
    const gap = (a: Pt, b: Pt) => Math.max(1e-3, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])));
    for (let i = 0; i < pts.length - 1; i++) {
        const p0 = at(i - 1), p1 = pts[i], p2 = pts[i + 1], p3 = at(i + 2);
        const n = Math.min(most, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
        if (n > 1) {
            const t1 = gap(p0, p1), t2 = t1 + gap(p1, p2), t3 = t2 + gap(p2, p3);
            for (let k = 1; k < n; k++) {
                const u = k / n, T = t1 + (t2 - t1) * u;
                const mix = (a: number, b: number, ta: number, tb: number) => ((tb - T) * a + (T - ta) * b) / (tb - ta);
                const xy = [0, 1].map(d => {
                    const a1 = mix(p0[d], p1[d], 0, t1), a2 = mix(p1[d], p2[d], t1, t2), a3 = mix(p2[d], p3[d], t2, t3);
                    return mix(mix(a1, a2, 0, t2), mix(a2, a3, t1, t3), t1, t2);
                });
                out.push([xy[0], xy[1], p1[2] + (p2[2] - p1[2]) * u]);
            }
        }
        out.push(p2);
    }
    return out;
};

/** The line as it is painted: the last small angles between the saved points are rounded off. */
export const flow = (pts: Pt[]): Pt[] => {
    let line = dense(pts);
    for (let pass = 0; pass < 4 && pts.length > 2; pass++) {
        const src = line;
        line = src.map((p, i) => (i === 0 || i === src.length - 1 ? p : [(src[i - 1][0] + 2 * p[0] + src[i + 1][0]) / 4, (src[i - 1][1] + 2 * p[1] + src[i + 1][1]) / 4, p[2]]));
    }
    return line;
};

export const radius = (w: number, p: number) => (w * (0.42 + 1.0 * Math.pow(clamp(p), 0.75))) / 2;

const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const BACK = new Map([...ABC].map((c, i) => [c, i]));
const put = (n: number) => {
    let v = n < 0 ? -n * 2 - 1 : n * 2, s = '';
    do { const low = v % 32; v = Math.floor(v / 32); s += ABC[low + (v ? 32 : 0)]; } while (v);
    return s;
};
/** Steps between the points in tenths of a unit, five bits to a letter. */
export const pack = (pts: Pt[]): string => {
    let x = 0, y = 0, p = 0, s = '!';
    for (const q of pts) {
        const X = Math.round(q[0] * 10), Y = Math.round(q[1] * 10), P = Math.round(clamp(q[2]) * 63);
        s += put(X - x) + put(Y - y) + put(P - p); x = X; y = Y; p = P;
    }
    return s;
};
export const unpack = (s: string): Pt[] => {
    const out: Pt[] = [], row: number[] = [];
    let v = 0, mul = 1, x = 0, y = 0, p = 0;
    for (let i = 1; i < s.length; i++) {
        const c = BACK.get(s[i]);
        if (c === undefined) break;
        v += (c % 32) * mul; mul *= 32;
        if (c >= 32) continue;
        row.push(v % 2 ? -(v + 1) / 2 : v / 2); v = 0; mul = 1;
        if (row.length === 3) { x += row[0]; y += row[1]; p += row[2]; out.push([x / 10, y / 10, p / 63]); row.length = 0; }
    }
    return out;
};

/** How far a point is from the line itself, not from its nearest saved point. */
export const near = (pts: Pt[], x: number, y: number, r: number): boolean => {
    if (pts.length === 1) return Math.hypot(pts[0][0] - x, pts[0][1] - y) <= r;
    for (let i = 1; i < pts.length; i++) {
        const [ax, ay] = pts[i - 1], dx = pts[i][0] - ax, dy = pts[i][1] - ay;
        const k = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1));
        if (Math.hypot(ax + k * dx - x, ay + k * dy - y) <= r) return true;
    }
    return false;
};
/** What is left of a stroke when a round eraser passes over it. */
export const rub = (pts: Pt[], x: number, y: number, r: number): Pt[][] | null => {
    if (!near(pts, x, y, r)) return null;
    const out: Pt[][] = [];
    let run: Pt[] = [];
    for (const p of dense(pts, 1.6, Infinity)) {
        if (Math.hypot(p[0] - x, p[1] - y) > r) run.push(p);
        else { if (run.length > 1) out.push(lighten(run)); run = []; }
    }
    if (run.length > 1) out.push(lighten(run));
    return out;
};
export type Box = [number, number, number, number];
export const boxOf = (pts: Pt[], pad: number): Box => {
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    for (const [x, y] of pts) { if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y; }
    return [a - pad, b - pad, c + pad, d + pad];
};

const inside = (loop: Array<[number, number]>, x: number, y: number) => {
    let odd = false;
    for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
        const [ax, ay] = loop[i], [bx, by] = loop[j];
        if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) odd = !odd;
    }
    return odd;
};
/** A stroke is picked when most of it lies in the loop, so a loop drawn carelessly still takes the whole word. */
export const caught = (pts: Pt[], loop: Array<[number, number]>) => {
    if (loop.length < 3) return false;
    const line = dense(pts, 4);
    return line.filter(([x, y]) => inside(loop, x, y)).length > line.length * 0.6;
};
export const moved = (pts: Pt[], dx: number, dy: number): Pt[] => pts.map(([x, y, p]) => [x + dx, y + dy, p]);
/** For a line held still at its end: straight if it was meant to be straight. A nearly level or upright one is made exactly so. */
export const straight = (pts: Pt[]): Pt[] | null => {
    if (pts.length < 2) return null;
    const a = pts[0], b = pts[pts.length - 1], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
    if (len < 40 || pts.some(([x, y]) => Math.abs((x - a[0]) * dy - (y - a[1]) * dx) / len > len * 0.09)) return null;
    const p = pts.reduce((n, q) => n + q[2], 0) / pts.length;
    return [[a[0], a[1], p], [Math.abs(dx) < len * 0.035 ? a[0] : b[0], Math.abs(dy) < len * 0.035 ? a[1] : b[1], p]];
};
