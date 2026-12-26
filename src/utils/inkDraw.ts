import type { Stroke } from './ink';
import { decodePoints } from './ink';
import type { Box, Pt } from './inkShape';
import { boxOf, flow, radius } from './inkShape';

const isDark = () => document.documentElement.classList.contains('dark');
export const inkColor = (c: string, dark = isDark()) => (dark && c === '#1d1b18' ? '#ece6da' : c);
export const MARKER = 4.2;

interface Shape { pts: Pt[]; box: Box; path?: Path2D }
const shapes = new WeakMap<Stroke, Shape>();
export const shapeOf = (s: Stroke): Shape => {
    let x = shapes.get(s);
    if (!x) { const pts = decodePoints(s.p); x = { pts, box: boxOf(pts, s.t === 'marker' ? s.w * MARKER : s.w * 1.5) }; shapes.set(s, x); }
    return x;
};
export const remember = (s: Stroke, pts: Pt[]) => { shapes.set(s, { pts, box: boxOf(pts, s.t === 'marker' ? s.w * MARKER : s.w * 1.5) }); return s; };

/** One closed shape for a pen line whose width follows the pressure: circles joined by their common edges, all wound the same way. */
export const penPath = (pts: Pt[], w: number): Path2D => {
    const path = new Path2D();
    const line = flow(pts);
    line.forEach(([x, y, p], i) => {
        const r = radius(w, p);
        path.moveTo(x + r, y); path.arc(x, y, r, 0, Math.PI * 2);
        if (!i) return;
        const [a, b, q] = line[i - 1], d = Math.hypot(x - a, y - b);
        if (d < 1e-3) return;
        const s = radius(w, q), nx = -(y - b) / d, ny = (x - a) / d;
        path.moveTo(a - nx * s, b - ny * s); path.lineTo(x - nx * r, y - ny * r); path.lineTo(x + nx * r, y + ny * r); path.lineTo(a + nx * s, b + ny * s); path.closePath();
    });
    return path;
};
const markerPath = (pts: Pt[]) => {
    const path = new Path2D(), line = flow(pts);
    line.forEach(([x, y], i) => { if (i) path.lineTo(x, y); else path.moveTo(x, y); });
    if (line.length === 1) path.lineTo(line[0][0] + 0.01, line[0][1]);
    return path;
};

/** The context already has page units. */
export const drawPoints = (ctx: CanvasRenderingContext2D, s: Pick<Stroke, 't' | 'c' | 'w'>, pts: Pt[], ready?: Path2D, dark = isDark()) => {
    if (!pts.length) return undefined;
    const path = ready ?? (s.t === 'marker' ? markerPath(pts) : penPath(pts, s.w));
    ctx.save();
    if (s.t === 'marker') {
        ctx.globalAlpha = dark ? 0.32 : 0.28; ctx.globalCompositeOperation = dark ? 'screen' : 'multiply';
        ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = s.w * MARKER; ctx.strokeStyle = inkColor(s.c, dark); ctx.stroke(path);
    } else { ctx.fillStyle = inkColor(s.c, dark); ctx.fill(path); }
    ctx.restore();
    return path;
};
export const drawStroke = (ctx: CanvasRenderingContext2D, s: Stroke, dark?: boolean) => { const x = shapeOf(s); x.path = drawPoints(ctx, s, x.pts, x.path, dark); };
