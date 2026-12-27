import React, { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { Copy, Eraser, Hand, Highlighter, LassoSelect, Maximize2, Minimize2, Minus, PenLine, Plus, Redo2, Trash2, Undo2, X } from 'lucide-react';
import { t } from '../../i18n';
import type { InkDoc, InkTool, Stroke } from '../../utils/ink';
import { INK_EVENT, PAGE_H, PAGE_W, compact, inkOf, saveInkDoc } from '../../utils/ink';
import type { Box, Pt } from '../../utils/inkShape';
import { boxOf, caught, fromSpeed, moved, straight, lighten, near as touches, pack, rub, steady, unpack } from '../../utils/inkShape';
import { MARKER, drawPoints, drawStroke, inkColor, remember, shapeOf } from '../../utils/inkDraw';
import type { Paper } from '../fasting';

const INKS = ['#1d1b18', '#9a7a2e', '#2b4c7e', '#a33b2b', '#3d6b4f'];
const INK_NAME = [() => t('Кара'), () => t('Алтын'), () => t('Көк'), () => t('Кызыл'), () => t('Жашыл')];
const WIDTHS = [2.2, 3.6, 6];
const ZOOM = { min: 0.6, max: 4, step: 0.25 };
const ROW = 640, MAX_PIXELS = 8_000_000;
type Tool = InkTool | 'eraser' | 'lasso';
interface Picked { page: number; list: Stroke[]; box: Box }
const around = (list: Stroke[]): Box => list.reduce<Box>((a, s) => { const b = shapeOf(s).box; return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]; }, [Infinity, Infinity, -Infinity, -Infinity]);
const FULL_KEY = 'tdjamaat-ink-full';

const PEN_KEY = 'tdjamaat-ink-pen', TOOL_KEY = 'tdjamaat-ink-tool';
const penSeen = () => { try { return localStorage.getItem(PEN_KEY) === '1'; } catch { return false; } };
const rememberPen = () => { try { localStorage.setItem(PEN_KEY, '1'); } catch {} };
const lastTool = (): { color: string; width: number; spot: boolean } => {
    try { const v = JSON.parse(localStorage.getItem(TOOL_KEY) ?? '{}') as { color?: string; width?: number; spot?: boolean }; return { color: INKS.includes(v.color ?? '') ? v.color! : INKS[0], width: v.width === 0 || v.width === 2 ? v.width : 1, spot: v.spot === true }; } catch { return { color: INKS[0], width: 1, spot: false }; }
};
const dark = () => document.documentElement.classList.contains('dark');
const sharpness = (w: number, h: number) => Math.min(3, window.devicePixelRatio || 1, Math.sqrt(MAX_PIXELS / Math.max(1, w * h)));

/** A page is drawn in strips, so a page enlarged four times is still sharp and only the strips near the screen take memory. */
const Strip = memo<{ id: string; strokes: Stroke[]; width: number; top: number; height: number; near: boolean; theme: string }>(({ id, strokes, width, top, height, near, theme }) => {
    const ref = useRef<HTMLCanvasElement>(null);
    const drawn = useRef<{ list: Stroke[]; key: string } | null>(null);
    useEffect(() => { const c = ref.current; return () => { if (c) { c.width = 0; c.height = 0; } }; }, [near]);
    useLayoutEffect(() => {
        const c = ref.current; if (!c || !near) { drawn.current = null; return; }
        const ctx = c.getContext('2d'); if (!ctx) return;
        const scale = width / PAGE_W, y0 = top / scale, y1 = (top + height) / scale, r = sharpness(width, height);
        const list = strokes.filter(s => { const b = shapeOf(s).box; return b[3] >= y0 && b[1] <= y1; });
        const key = `${width}|${height}|${theme}`, was = drawn.current?.key === key ? drawn.current.list : null;
        const same = was ? was.every((s, i) => s === list[i]) : false;
        if (was && same && was.length === list.length) return;
        if (!(was && same && was.length < list.length)) {
            const W = Math.round(width * r), H = Math.round(height * r);
            if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
            else { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H); }
        }
        ctx.setTransform(r * scale, 0, 0, r * scale, 0, -top * r);
        for (const s of was && same ? list.slice(was.length) : list) drawStroke(ctx, s);
        drawn.current = { list, key };
    }, [strokes, width, top, height, near, theme]);
    return <div className="ink-strip" data-strip={id} style={{ top, height }}>{near && <canvas ref={ref} style={{ width, height }} />}</div>;
});
Strip.displayName = 'Strip';

const Page = memo<{ index: number; strokes: Stroke[]; paper: Paper; width: number; near: Set<string>; theme: string; onDown: (e: React.PointerEvent<HTMLDivElement>, page: number, scale: number) => void; onDrop?: (page: number) => void; children?: React.ReactNode }>(({ index, strokes, paper, width, near, theme, onDown, onDrop, children }) => {
    const scale = width / PAGE_W, height = Math.round(PAGE_H * scale);
    return (
        <div className={`ink-sheet paper-${paper}`} data-page={index} style={{ width, height, ['--rule' as string]: `${32 * scale}px` }} onPointerDown={e => onDown(e, index, scale)}>
            {Array.from({ length: Math.ceil(height / ROW) }, (_, i) => <Strip key={i} id={`${index}:${i}`} strokes={strokes} width={width} top={i * ROW} height={Math.min(ROW, height - i * ROW)} near={near.has(`${index}:${i}`)} theme={theme} />)}
            {children}
            <span className="ink-page-n tabular">{index + 1}{onDrop && <button type="button" onPointerDown={e => e.stopPropagation()} onClick={() => onDrop(index)} aria-label={t('{0}-баракты өчүрүү', index + 1)} title={t('Баракты өчүрүү')}><Trash2 className="w-3.5 h-3.5" /></button>}</span>
        </div>
    );
});
Page.displayName = 'Page';

interface Snap { strokes: Stroke[]; pages: number }

export const InkPage: React.FC<{ id: string; paper: Paper }> = ({ id, paper }) => {
    const [doc, setDoc] = useState<InkDoc>(() => compact(inkOf(id)));
    const docRef = useRef(doc); docRef.current = doc;
    const [tool, setTool] = useState<Tool>('pen');
    const [first] = useState(lastTool);
    const [color, setColor] = useState(first.color);
    const [wIdx, setWIdx] = useState(first.width);
    const [spot, setSpot] = useState(first.spot);
    useEffect(() => { try { localStorage.setItem(TOOL_KEY, JSON.stringify({ color, width: wIdx, spot })); } catch {} }, [color, wIdx, spot]);
    const [fingers, setFingers] = useState(() => !penSeen());
    const [full, setFull] = useState(false);
    const [big, setBig] = useState(() => { try { return localStorage.getItem(FULL_KEY) === '1'; } catch { return false; } });
    useEffect(() => {
        if (big) document.body.dataset.inkFull = '1'; else delete document.body.dataset.inkFull;
        try { localStorage.setItem(FULL_KEY, big ? '1' : '0'); } catch {}
        return () => { delete document.body.dataset.inkFull; };
    }, [big]);
    const [sel, setSel] = useState<Picked | null>(null);
    const selRef = useRef(sel); selRef.current = sel;
    const [held, setHeld] = useState(false);
    const undo = useRef<Snap[]>([]);
    const redo = useRef<Snap[]>([]);
    const [steps, setSteps] = useState({ back: false, fwd: false });
    const box = useRef<HTMLDivElement>(null);
    const pagesRef = useRef<HTMLDivElement>(null);
    const overlay = useRef<HTMLCanvasElement>(null);
    const [fit, setFit] = useState(720);
    const [zoom, setZoom] = useState(1);
    const width = Math.round(fit * zoom);
    const saveT = useRef(0);
    const [theme, setTheme] = useState(() => (dark() ? 'dark' : 'light'));
    const [near, setNear] = useState<Set<string>>(() => new Set(['0:0', '0:1']));

    useEffect(() => {
        const measure = () => { const w = box.current?.clientWidth ?? 720; setFit(Math.max(280, Math.min(1100, w))); };
        measure();
        const ro = new ResizeObserver(measure); if (box.current) ro.observe(box.current);
        const mo = new MutationObserver(() => setTheme(dark() ? 'dark' : 'light'));
        mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
        return () => { ro.disconnect(); mo.disconnect(); };
    }, []);
    useEffect(() => {
        const root = pagesRef.current; if (!root) return;
        const io = new IntersectionObserver(entries => {
            setNear(prev => {
                const next = new Set(prev);
                for (const en of entries) { const k = (en.target as HTMLElement).dataset.strip!; if (en.isIntersecting) next.add(k); else next.delete(k); }
                return next.size === prev.size && [...next].every(i => prev.has(i)) ? prev : next;
            });
        }, { rootMargin: '60% 0px' });
        root.querySelectorAll('.ink-strip').forEach(el => io.observe(el));
        return () => io.disconnect();
    }, [doc.pages, width]);

    const flush = useCallback(() => {
        if (!saveT.current) return;
        window.clearTimeout(saveT.current); saveT.current = 0;
        setFull(!saveInkDoc(id, docRef.current));
    }, [id]);
    const persist = useCallback(() => { window.clearTimeout(saveT.current); saveT.current = window.setTimeout(flush, 900); }, [flush]);
    useEffect(() => {
        // the tablet may close the page at any moment after it is hidden
        const hide = () => { if (document.visibilityState === 'hidden') flush(); };
        document.addEventListener('visibilitychange', hide); window.addEventListener('pagehide', flush);
        return () => { document.removeEventListener('visibilitychange', hide); window.removeEventListener('pagehide', flush); flush(); };
    }, [flush]);
    useEffect(() => {
        const on = () => { if (!live.current && !saveT.current) setDoc(compact(inkOf(id))); };
        window.addEventListener(INK_EVENT, on);
        return () => window.removeEventListener(INK_EVENT, on);
    }, [id]);

    const show = useCallback((next: InkDoc) => { docRef.current = next; setDoc(next); persist(); }, [persist]);
    const said = () => setSteps({ back: undo.current.length > 0, fwd: redo.current.length > 0 });
    const mark = useCallback((was: Snap) => { undo.current.push({ strokes: was.strokes, pages: was.pages }); if (undo.current.length > 80) undo.current.shift(); redo.current = []; said(); }, []);
    const change = useCallback((strokes: Stroke[], pages = docRef.current.pages) => { mark(docRef.current); show({ ...docRef.current, strokes, pages }); }, [mark, show]);
    const dropPage = useCallback((n: number) => {
        const d = docRef.current;
        change(d.strokes.filter(s => s.pg !== n).map(s => (s.pg > n ? { ...s, pg: s.pg - 1 } : s)), Math.max(1, d.pages - 1));
    }, [change]);

    const byPage = useRef<Map<number, Stroke[]>>(new Map());
    const pageLists = useMemo(() => {
        const fresh = new Map<number, Stroke[]>();
        for (const s of doc.strokes) { const l = fresh.get(s.pg); if (l) l.push(s); else fresh.set(s.pg, [s]); }
        const out = new Map<number, Stroke[]>();
        for (let i = 0; i < doc.pages; i++) {
            const now = fresh.get(i) ?? [], old = byPage.current.get(i);
            if (held && sel?.page === i) { out.set(i, now.filter(s => !sel.list.includes(s))); continue; }
            out.set(i, old && old.length === now.length && old.every((s, k) => s === now[k]) ? old : now);
        }
        byPage.current = out;
        return out;
    }, [doc.strokes, doc.pages, held, sel]);

    /** Puts new strokes in the place of the picked ones and keeps them picked. */
    const swap = useCallback((make: (s: Stroke) => Stroke) => {
        const p = selRef.current; if (!p) return;
        const now = new Map(p.list.map(s => [s, make(s)])), list = [...now.values()];
        change(docRef.current.strokes.map(s => now.get(s) ?? s));
        setSel({ page: p.page, list, box: around(list) });
    }, [change]);
    const shifted = (s: Stroke, dx: number, dy: number, pg = s.pg) => { const p = pack(moved(shapeOf(s).pts, dx, dy)); return remember({ ...s, pg, p }, unpack(p)); };
    // what is no longer on the page (undo, another device) cannot stay picked
    useEffect(() => { if (sel && !sel.list.every(s => doc.strokes.includes(s))) setSel(null); }, [doc.strokes, sel]);
    useEffect(() => { if (tool !== 'lasso') setSel(null); }, [tool]);

    const live = useRef<{ touch: boolean; cancel: () => void } | null>(null);
    const penAt = useRef(0);
    const onDown = useCallback((e: React.PointerEvent<HTMLDivElement>, page: number, scale: number) => {
        const pen = e.pointerType === 'pen', touch = e.pointerType === 'touch';
        if (pen) { setFingers(false); rememberPen(); penAt.current = Date.now(); }
        if (touch && (!fingers || Date.now() - penAt.current < 1000)) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        // A palm that lands first must not keep the pencil waiting
        if (live.current) { if (pen && live.current.touch) live.current.cancel(); else return; }
        e.preventDefault();
        const sheet = e.currentTarget, pid = e.pointerId;
        try { sheet.setPointerCapture(pid); } catch {}
        const rect = sheet.getBoundingClientRect();
        const erasing = tool === 'eraser' || (pen && (e.buttons & 32) !== 0);
        const off: Array<() => void> = [];
        const listen = (type: string, fn: (ev: PointerEvent) => void) => { const f = (ev: Event) => { if ((ev as PointerEvent).pointerId === pid) fn(ev as PointerEvent); }; sheet.addEventListener(type, f); off.push(() => sheet.removeEventListener(type, f)); };

        // One canvas the size of the screen, made once. The stroke being drawn lives on it until it is finished.
        const ov = overlay.current, octx = ov?.getContext('2d', { desynchronized: true }) as CanvasRenderingContext2D | null ?? null;
        const r = Math.min(3, window.devicePixelRatio || 1);
        if (ov) { const W = Math.round(window.innerWidth * r), H = Math.round(window.innerHeight * r); if (ov.width !== W || ov.height !== H) { ov.width = W; ov.height = H; } ov.style.width = `${window.innerWidth}px`; ov.style.height = `${window.innerHeight}px`; }
        const bar = box.current?.querySelector('.ink-bar')?.getBoundingClientRect().bottom ?? 0;
        let dirty: Box | null = null, frame = 0;
        const wipe = () => {
            if (!octx || !dirty) return;
            octx.setTransform(1, 0, 0, 1, 0, 0);
            const [a, b, c, d] = dirty.map((v, i) => (i % 2 ? rect.top + v * scale : rect.left + v * scale) * r);
            octx.clearRect(Math.floor(a) - 3, Math.floor(b) - 3, Math.ceil(c - a) + 6, Math.ceil(d - b) + 6);
            dirty = null;
        };
        const onSheet = (draw: (ctx: CanvasRenderingContext2D) => void, area: Box) => {
            wipe();
            if (!octx) return;
            const clipTop = Math.max(rect.top, bar <= window.innerHeight / 2 ? bar : 0);
            octx.save();
            octx.setTransform(r, 0, 0, r, 0, 0);
            octx.beginPath(); octx.rect(rect.left, clipTop, rect.width, rect.bottom - clipTop); octx.clip();
            octx.setTransform(r * scale, 0, 0, r * scale, rect.left * r, rect.top * r);
            draw(octx);
            octx.restore();
            dirty = area;
        };
        const stop = () => { off.forEach(f => f()); if (frame) cancelAnimationFrame(frame); frame = 0; live.current = null; if (pen) penAt.current = Date.now(); };
        const place = (ev: { clientX: number; clientY: number }): [number, number] => [(ev.clientX - rect.left) / scale, (ev.clientY - rect.top) / scale];

        if (erasing) {
            const before = docRef.current, size = 11 / scale;
            let from = place(e), path: Array<[number, number]> = [from];
            const pass = () => {
                frame = 0;
                const todo = path; path = [];
                const area = boxOf(todo.map(([x, y]): Pt => [x, y, 0]), size);
                let hit = false;
                const next: Stroke[] = [];
                for (const s of docRef.current.strokes) {
                    const shape = shapeOf(s), b = shape.box;
                    if (s.pg !== page || b[0] > area[2] || b[2] < area[0] || b[1] > area[3] || b[3] < area[1]) { next.push(s); continue; }
                    const reach = size + (s.t === 'marker' ? s.w * MARKER : s.w) / 2;
                    if (!spot || s.t === 'marker') { if (todo.some(([x, y]) => touches(shape.pts, x, y, reach))) hit = true; else next.push(s); continue; }
                    let bits: Pt[][] = [shape.pts], cut = false;
                    for (const [x, y] of todo) bits = bits.flatMap(p => { const left = rub(p, x, y, reach); if (left) { cut = true; return left; } return [p]; });
                    if (!cut) next.push(s); else { hit = true; for (const p of bits) { const packed = pack(p); next.push(remember({ ...s, p: packed }, unpack(packed))); } }
                }
                if (hit) { const d = { ...docRef.current, strokes: next }; docRef.current = d; setDoc(d); }
                const [x, y] = from;
                onSheet(ctx => { ctx.beginPath(); ctx.arc(x, y, size, 0, Math.PI * 2); ctx.lineWidth = 1.2 / scale; ctx.strokeStyle = dark() ? 'rgba(236,230,218,.75)' : 'rgba(29,27,24,.55)'; ctx.stroke(); }, [x - size - 2, y - size - 2, x + size + 2, y + size + 2]);
            };
            const go = (ev: PointerEvent) => {
                const to = place(ev), n = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / (size * 0.7));
                for (let i = 1; i <= n; i++) path.push([from[0] + ((to[0] - from[0]) * i) / n, from[1] + ((to[1] - from[1]) * i) / n]);
                from = to;
                if (!frame) frame = requestAnimationFrame(pass);
            };
            const end = () => { if (frame) cancelAnimationFrame(frame); if (path.length) pass(); stop(); wipe(); if (docRef.current.strokes !== before.strokes) { mark(before); persist(); } };
            live.current = { touch, cancel: end };
            pass();
            listen('pointermove', ev => { const l = ev.getCoalescedEvents?.() ?? []; for (const c of l.length ? l : [ev]) go(c); });
            listen('pointerup', end); listen('pointercancel', end);
            return;
        }

        if (tool === 'lasso') {
            const [sx, sy] = place(e), p = selRef.current;
            if (p && p.page === page && sx > p.box[0] - 8 && sx < p.box[2] + 8 && sy > p.box[1] - 8 && sy < p.box[3] + 8) {
                let dx = 0, dy = 0;
                const drag = () => { frame = 0; onSheet(ctx => { ctx.translate(dx, dy); for (const s of p.list) drawStroke(ctx, s); }, [p.box[0] + dx, p.box[1] + dy, p.box[2] + dx, p.box[3] + dy]); };
                flushSync(() => setHeld(true)); drag();
                const put = (ok: boolean) => { stop(); flushSync(() => { setHeld(false); if (ok && Math.hypot(dx, dy) > 1) swap(s => shifted(s, dx, dy)); }); wipe(); };
                live.current = { touch, cancel: () => put(false) };
                listen('pointermove', ev => { const [x, y] = place(ev); dx = Math.max(-p.box[0], Math.min(PAGE_W - p.box[2], x - sx)); dy = Math.max(-p.box[1], Math.min(PAGE_H - p.box[3], y - sy)); if (!frame) frame = requestAnimationFrame(drag); });
                listen('pointerup', () => put(true)); listen('pointercancel', () => put(false));
                return;
            }
            setSel(null);
            const loop: Array<[number, number]> = [[sx, sy]];
            const rope = () => { frame = 0; onSheet(ctx => { ctx.beginPath(); loop.forEach(([x, y], i) => { if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.setLineDash([6 / scale, 5 / scale]); ctx.lineWidth = 1.6 / scale; ctx.strokeStyle = dark() ? '#d9ad52' : '#9a7a2e'; ctx.stroke(); }, boxOf(loop.map(([x, y]): Pt => [x, y, 0]), 3)); };
            live.current = { touch, cancel: () => { stop(); wipe(); } };
            listen('pointermove', ev => { loop.push(place(ev)); if (!frame) frame = requestAnimationFrame(rope); });
            const done = () => { stop(); wipe(); const list = docRef.current.strokes.filter(s => s.pg === page && caught(shapeOf(s).pts, loop)); if (list.length) setSel({ page, list, box: around(list) }); };
            listen('pointerup', done); listen('pointercancel', done);
            return;
        }

        const style = { t: tool as InkTool, c: color, w: WIDTHS[wIdx] };
        const raw: Pt[] = [], timed: Pt[] = [];
        const take = (ev: { clientX: number; clientY: number; pressure: number; timeStamp: number }) => { const [x, y] = place(ev); if (pen) raw.push([x, y, ev.pressure]); else timed.push([x, y, ev.timeStamp]); };
        let ahead: Pt[] = [];
        const points = (more: Pt[] = []) => steady([...(pen ? raw : fromSpeed(timed)), ...more]);
        // held still at the end, the line straightens and then follows the hand as a ruler would
        let ruler = false, rest = 0, anchor = place(e);
        const hold = () => { if (straight(points())) { ruler = true; ahead = []; paint(); } };
        off.push(() => window.clearTimeout(rest));
        const shape = (more: Pt[] = []) => { const pts = points(more); return ruler ? straight([pts[0], pts[pts.length - 1]]) ?? pts : pts; };
        const paint = () => { frame = 0; const pts = shape(ahead); onSheet(ctx => { drawPoints(ctx, style, pts); }, boxOf(pts, style.t === 'marker' ? style.w * MARKER : style.w * 1.5)); };
        take(e.nativeEvent); paint();
        live.current = { touch, cancel: () => { stop(); wipe(); } };
        listen('pointermove', ev => {
            const l = ev.getCoalescedEvents?.() ?? [];
            for (const c of l.length ? l : [ev]) take(c);
            // where the browser guesses the next points, the line keeps up with the tip. The guess is never saved.
            ahead = pen ? (ev.getPredictedEvents?.() ?? []).slice(0, 2).map((c): Pt => [...place(c), ev.pressure]) : [];
            const at = place(ev);
            if (!ruler && Math.hypot(at[0] - anchor[0], at[1] - anchor[1]) > 3 / scale) { anchor = at; window.clearTimeout(rest); rest = window.setTimeout(hold, 550); }
            if (!frame) frame = requestAnimationFrame(paint);
        });
        const up = (ev: PointerEvent) => {
            const lost = ev.type === 'pointercancel';
            stop();
            const n = pen ? raw.length : timed.length;
            if (lost && (touch || n < 3)) { wipe(); return; }
            const p = pack(lighten(shape()));
            const s = remember({ ...style, pg: page, p }, unpack(p));
            flushSync(() => change([...docRef.current.strokes, s]));
            wipe();
        };
        listen('pointerup', up); listen('pointercancel', up);
    }, [tool, color, wIdx, spot, fingers, change, mark, persist, swap]);

    /** What was under the point `at` is under the point `to` afterwards. */
    const backRef = useRef<() => void>(() => undefined);
    const zoomTo = useCallback((z: number, at?: { x: number; y: number }, to = at) => {
        const nz = Math.round(Math.min(ZOOM.max, Math.max(ZOOM.min, z)) * 100) / 100;
        const root = pagesRef.current;
        const px = at?.x ?? window.innerWidth / 2, py = at?.y ?? window.innerHeight / 2, qx = to?.x ?? px, qy = to?.y ?? py;
        const sheets = [...(root?.querySelectorAll<HTMLElement>('.ink-sheet') ?? [])];
        const sheet = sheets.find(el => el.getBoundingClientRect().bottom >= py) ?? sheets[sheets.length - 1];
        const b = sheet?.getBoundingClientRect();
        flushSync(() => setZoom(nz));
        if (!root || !sheet || !b) return;
        const c = sheet.getBoundingClientRect();
        root.scrollLeft += c.left + ((px - b.left) / b.width) * c.width - qx;
        window.scrollBy({ top: c.top + ((py - b.top) / b.height) * c.height - qy, behavior: 'instant' });
    }, []);
    useEffect(() => {
        const root = pagesRef.current; if (!root) return;
        let pinch: { d: number; z: number; x: number; y: number; s: number; tx: number; ty: number } | null = null;
        let tapAt = 0;
        const dist = (a: Touch, b: Touch) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        const mid = (a: Touch, b: Touch) => ({ x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 });
        // while the pencil writes, and a moment after, the hand that rests on the glass does not move the page
        const stylus = (ev: TouchEvent) => Array.from(ev.touches).some(tc => (tc as Touch & { touchType?: string }).touchType === 'stylus') || (!!live.current && !live.current.touch) || Date.now() - penAt.current < 350;
        const start = (ev: TouchEvent) => {
            if (stylus(ev)) { if (!(ev.target as Element).closest?.('button')) ev.preventDefault(); return; }
            if (ev.touches.length === 2) {
                live.current?.cancel();
                const [a, b] = [ev.touches[0], ev.touches[1]];
                const m = mid(a, b);
                pinch = { d: dist(a, b), z: zoom, x: m.x, y: m.y, s: 1, tx: m.x, ty: m.y };
                tapAt = Date.now();
                ev.preventDefault();
            }
        };
        const move = (ev: TouchEvent) => {
            if (stylus(ev)) { ev.preventDefault(); return; }
            if (!pinch || ev.touches.length !== 2) return;
            ev.preventDefault();
            const [a, b] = [ev.touches[0], ev.touches[1]];
            const k = dist(a, b) / Math.max(1, pinch.d);
            const m = mid(a, b);
            const s = Math.min(ZOOM.max, Math.max(ZOOM.min, pinch.z * k)) / pinch.z;
            pinch.s = s; pinch.tx = m.x; pinch.ty = m.y;
            root.style.transformOrigin = `${pinch.x - root.getBoundingClientRect().left + root.scrollLeft}px ${pinch.y - root.getBoundingClientRect().top}px`;
            root.style.transform = `translate(${m.x - pinch.x}px, ${m.y - pinch.y}px) scale(${s})`;
        };
        const end = (ev: TouchEvent) => {
            if (!pinch || ev.touches.length >= 2) return;
            const p = pinch; pinch = null;
            root.style.transform = ''; root.style.transformOrigin = '';
            // a quick tap with two fingers takes the last line back
            if (Date.now() - tapAt < 260 && Math.abs(p.s - 1) < 0.04 && Math.hypot(p.tx - p.x, p.ty - p.y) < 10) { if (ev.type === 'touchend') backRef.current(); return; }
            zoomTo(p.z * p.s, { x: p.x, y: p.y }, { x: p.tx, y: p.ty });
        };
        const wheel = (ev: WheelEvent) => { if (!ev.ctrlKey && !ev.metaKey) return; ev.preventDefault(); zoomTo(zoom * Math.exp(-ev.deltaY / 220), { x: ev.clientX, y: ev.clientY }); };
        root.addEventListener('wheel', wheel, { passive: false });
        root.addEventListener('touchstart', start, { passive: false });
        root.addEventListener('touchmove', move, { passive: false });
        root.addEventListener('touchend', end); root.addEventListener('touchcancel', end);
        return () => { root.removeEventListener('wheel', wheel); root.removeEventListener('touchstart', start); root.removeEventListener('touchmove', move); root.removeEventListener('touchend', end); root.removeEventListener('touchcancel', end); };
    }, [zoom, zoomTo]);

    const step = (from: React.RefObject<Snap[]>, to: React.RefObject<Snap[]>) => {
        const n = from.current.pop(); if (!n) return;
        to.current.push({ strokes: docRef.current.strokes, pages: docRef.current.pages });
        show({ ...docRef.current, strokes: n.strokes, pages: n.pages }); said();
    };
    const back = () => step(undo, redo), fwd = () => step(redo, undo);
    backRef.current = back;
    useEffect(() => {
        const key = (e: KeyboardEvent) => {
            if (!(e.metaKey || e.ctrlKey) || /^(INPUT|TEXTAREA)$/.test((e.target as HTMLElement | null)?.tagName ?? '')) return;
            const k = e.key.toLowerCase();
            if (k === 'z') { e.preventDefault(); if (e.shiftKey) fwd(); else back(); }
            else if (k === '=' || k === '+') { e.preventDefault(); zoomTo(zoom + ZOOM.step); }
            else if (k === '-') { e.preventDefault(); zoomTo(zoom - ZOOM.step); }
        };
        window.addEventListener('keydown', key);
        return () => window.removeEventListener('keydown', key);
    });

    return (
        <div className="ink" ref={box}>
            <div className="ink-bar" role="toolbar" aria-label={t('Калем')}>
                <span className="ink-group">
                    <button type="button" data-on={tool === 'pen' || undefined} onClick={() => setTool('pen')} aria-label={t('Калем')} title={t('Калем')}><PenLine className="w-[1.1rem] h-[1.1rem]" /></button>
                    <button type="button" data-on={tool === 'marker' || undefined} onClick={() => setTool('marker')} aria-label={t('Маркер')} title={t('Маркер')}><Highlighter className="w-[1.1rem] h-[1.1rem]" /></button>
                    <button type="button" data-on={tool === 'eraser' || undefined} onClick={() => setTool('eraser')} aria-label={t('Өчүргүч')} title={t('Өчүргүч')}><Eraser className="w-[1.1rem] h-[1.1rem]" /></button>
                    <button type="button" data-on={tool === 'lasso' || undefined} onClick={() => setTool('lasso')} aria-label={t('Тандоо')} title={t('Тандап жылдыруу')}><LassoSelect className="w-[1.1rem] h-[1.1rem]" /></button>
                </span>
                {tool === 'eraser' ? <span className="ink-group ink-erase" role="radiogroup" aria-label={t('Өчүргүч')}>
                    <button type="button" role="radio" aria-checked={!spot} data-on={!spot || undefined} onClick={() => setSpot(false)}>{t('Бүт сызык')}</button>
                    <button type="button" role="radio" aria-checked={spot} data-on={spot || undefined} onClick={() => setSpot(true)}>{t('Тийген жери')}</button>
                </span> : <><span className="ink-group">
                    {INKS.map((c, i) => <button key={c} type="button" className="ink-color" data-on={color === c || undefined} style={{ ['--ink' as string]: inkColor(c) }} onClick={() => { setColor(c); if (tool === 'lasso' && sel) swap(s => remember({ ...s, c }, shapeOf(s).pts)); }} aria-label={INK_NAME[i]()} title={INK_NAME[i]()} />)}
                </span>
                <span className="ink-group">
                    {WIDTHS.map((w, i) => <button key={w} type="button" className="ink-width" data-on={wIdx === i || undefined} onClick={() => setWIdx(i)} aria-label={t('Калыңдыгы {0}', i + 1)}><i style={{ width: `${3 + i * 3}px`, height: `${3 + i * 3}px` }} /></button>)}
                </span></>}
                <span className="ink-group">
                    <button type="button" onClick={back} disabled={!steps.back} aria-label={t('Артка кайтаруу')} title={t('Артка кайтаруу')}><Undo2 className="w-[1.1rem] h-[1.1rem]" /></button>
                    <button type="button" onClick={fwd} disabled={!steps.fwd} aria-label={t('Кайра жасоо')} title={t('Кайра жасоо')}><Redo2 className="w-[1.1rem] h-[1.1rem]" /></button>
                    <button type="button" data-on={fingers || undefined} onClick={() => setFingers(f => !f)} aria-pressed={fingers} aria-label={t('Манжа менен жазуу')} title={fingers ? t('Манжа да жазат') : t('Манжа барактайт, калем жазат')}><Hand className="w-[1.1rem] h-[1.1rem]" /></button>
                </span>
                <span className="ink-group"><button type="button" data-on={big || undefined} aria-pressed={big} onClick={() => setBig(b => !b)} aria-label={big ? t('Кадимки көрүнүш') : t('Толук экран')} title={big ? t('Кадимки көрүнүш') : t('Толук экран')}>{big ? <Minimize2 className="w-[1.1rem] h-[1.1rem]" /> : <Maximize2 className="w-[1.1rem] h-[1.1rem]" />}</button></span>
                <span className="ink-group ink-zoom" role="group" aria-label={t('Масштаб')}>
                    <button type="button" onClick={() => zoomTo(zoom - ZOOM.step)} disabled={zoom <= ZOOM.min} aria-label={t('Кичирээк')}><Minus className="w-4 h-4" /></button>
                    <button type="button" className="ink-zoom-n tabular" onClick={() => zoomTo(1)} title={t('Баштапкы өлчөм')}>{Math.round(zoom * 100)}%</button>
                    <button type="button" onClick={() => zoomTo(zoom + ZOOM.step)} disabled={zoom >= ZOOM.max} aria-label={t('Чоңураак')}><Plus className="w-4 h-4" /></button>
                </span>
            </div>
            {full && <p className="ink-full" role="alert">{t('Акыркы жазганыңыз сакталган жок, браузерде орун калбады. Керексиз жазмаларды өчүрүп, себетти тазалаңыз.')}</p>}
            <div className="ink-pages" ref={pagesRef} data-fingers={fingers || undefined} data-wide={zoom > 1 || undefined}>
                {Array.from({ length: doc.pages }, (_, i) => (
                    <Page key={i} index={i} strokes={pageLists.get(i) ?? []} paper={paper} width={width} near={near} theme={theme} onDown={onDown} onDrop={doc.pages > 1 ? dropPage : undefined}>
                        {sel?.page === i && !held && <div className="ink-sel" style={{ left: sel.box[0] * width / PAGE_W, top: sel.box[1] * width / PAGE_W, width: (sel.box[2] - sel.box[0]) * width / PAGE_W, height: (sel.box[3] - sel.box[1]) * width / PAGE_W }}>
                            <span data-low={sel.box[1] * width / PAGE_W < 56 || undefined} data-right={sel.box[0] > PAGE_W * 0.6 || undefined} onPointerDown={e => e.stopPropagation()}>
                                <button type="button" onClick={() => { const add = sel.list.map(s => shifted(s, sel.box[2] < PAGE_W - 30 ? 24 : 0, sel.box[3] < PAGE_H - 30 ? 24 : 0)); change([...docRef.current.strokes, ...add]); setSel({ page: i, list: add, box: around(add) }); }}><Copy className="w-4 h-4" />{t('Көчүрмө')}</button>
                                <button type="button" onClick={() => { change(docRef.current.strokes.filter(s => !sel.list.includes(s))); setSel(null); }}><Trash2 className="w-4 h-4" />{t('Өчүрүү')}</button>
                                <button type="button" onClick={() => setSel(null)} aria-label={t('Жабуу')}><X className="w-4 h-4" /></button>
                            </span>
                        </div>}
                    </Page>
                ))}
            </div>
            <button type="button" className="ink-add" onClick={() => change(docRef.current.strokes, docRef.current.pages + 1)}><Plus className="w-4 h-4" />{t('Дагы бир барак')}</button>
            {createPortal(<canvas ref={overlay} className="ink-live" aria-hidden="true" />, document.body)}
        </div>
    );
};
