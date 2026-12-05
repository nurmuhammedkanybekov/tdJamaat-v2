// A handwritten page: written with an Apple Pencil (or any pen, a finger, a
// mouse) on paper that looks like paper — plain, lined, squared or dotted —
// page after page, as in a paper notebook. Made for the iPad first:
//   · the pen's pressure gives the line its weight, and the line appears
//     under the pen as it moves (a light layer drawn once a frame);
//   · once a pen has been used on this device, fingers never write: one
//     finger scrolls as usual, two fingers pinch to zoom; the pencil never
//     scrolls the page. The hand button lets a finger write again;
//   · a pen, a marker that lies under the ink, an eraser that takes whole
//     strokes (also the pen's own eraser end); five inks, three widths; undo
//     and redo; zoom from 60% to 300%, pages drawn sharp at every zoom;
//   · only the pages near the screen hold a canvas, and a finished stroke is
//     added to its page without drawing the page again.
// The strokes are saved a moment after each one (utils/ink.ts).
import React, { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Eraser, Hand, Highlighter, Minus, PenLine, Plus, Redo2, Undo2 } from 'lucide-react';
import { t } from '../../i18n';
import type { InkDoc, InkTool, Stroke } from '../../utils/ink';
import { INK_EVENT, PAGE_H, PAGE_W, decodePoints, encodePoints, inkOf, saveInkDoc } from '../../utils/ink';
import type { Paper } from '../fasting';

const INKS = ['#1d1b18', '#9a7a2e', '#2b4c7e', '#a33b2b', '#3d6b4f'];
const INK_NAME = [() => t('Кара'), () => t('Алтын'), () => t('Көк'), () => t('Кызыл'), () => t('Жашыл')];
const WIDTHS = [2.2, 3.6, 6];
const ZOOM = { min: 0.6, max: 3, step: 0.25 };
/** The most pixels one page's canvas may hold (iPad Safari refuses huge canvases). */
// Sharp when zoomed in, and within what an iPad's browser allows for a canvas
// (only the pages near the screen hold one).
const MAX_PIXELS = 12_000_000;
type Tool = InkTool | 'eraser';
type Pt = [number, number, number];

const PEN_KEY = 'tdjamaat-ink-pen';
const penSeen = () => { try { return localStorage.getItem(PEN_KEY) === '1'; } catch { return false; } };
const rememberPen = () => { try { localStorage.setItem(PEN_KEY, '1'); } catch { /* not critical */ } };

const dark = () => document.documentElement.classList.contains('dark');
/** The black ink reads as light ink on dark paper. */
const shown = (c: string) => (dark() && c === '#1d1b18' ? '#ece6da' : c);

/** A stroke's points, decoded once. */
const ptsCache = new WeakMap<Stroke, Pt[]>();
const ptsOf = (s: Stroke): Pt[] => { let p = ptsCache.get(s); if (!p) { p = decodePoints(s.p); ptsCache.set(s, p); } return p; };

/** One stroke: smooth curves through the points, the width following the pressure. */
const drawStroke = (ctx: CanvasRenderingContext2D, s: Pick<Stroke, 't' | 'c' | 'w'>, scale: number, pts: Pt[]) => {
    if (!pts.length) return;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = shown(s.c); ctx.fillStyle = shown(s.c);
    if (s.t === 'marker') { ctx.globalAlpha = dark() ? 0.32 : 0.28; ctx.globalCompositeOperation = dark() ? 'screen' : 'multiply'; }
    const width = (p: number) => (s.t === 'marker' ? s.w * 4.2 : s.w * (0.45 + p * 0.95)) * scale;
    if (pts.length === 1) {
        ctx.beginPath(); ctx.arc(pts[0][0] * scale, pts[0][1] * scale, width(pts[0][2]) / 2, 0, Math.PI * 2); ctx.fill();
    } else if (s.t === 'marker') {
        ctx.lineWidth = width(0.5);
        ctx.beginPath(); ctx.moveTo(pts[0][0] * scale, pts[0][1] * scale);
        for (let i = 1; i < pts.length - 1; i++) {
            const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
            ctx.quadraticCurveTo(pts[i][0] * scale, pts[i][1] * scale, mx * scale, my * scale);
        }
        const l = pts[pts.length - 1]; ctx.lineTo(l[0] * scale, l[1] * scale); ctx.stroke();
    } else {
        // segment by segment, each with its own width, joined by the midpoints
        let px = pts[0][0], py = pts[0][1];
        for (let i = 1; i < pts.length; i++) {
            const [x, y, p] = pts[i];
            const mx = i < pts.length - 1 ? (x + pts[i + 1][0]) / 2 : x, my = i < pts.length - 1 ? (y + pts[i + 1][1]) / 2 : y;
            ctx.lineWidth = width(p);
            ctx.beginPath(); ctx.moveTo(px * scale, py * scale); ctx.quadraticCurveTo(x * scale, y * scale, mx * scale, my * scale); ctx.stroke();
            px = mx; py = my;
        }
    }
    ctx.restore();
};

/** Is a point (page units) within `r` of a stroke? */
const touches = (s: Stroke, x: number, y: number, r: number) => ptsOf(s).some(([a, b]) => (a - x) ** 2 + (b - y) ** 2 <= r * r);

/** A canvas's backing size for a page: sharp, within what the device allows. */
const backing = (w: number, h: number) => {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    return Math.min(dpr, Math.sqrt(MAX_PIXELS / Math.max(1, w * h)));
};

const PageCanvas = memo<{ index: number; strokes: Stroke[]; paper: Paper; width: number; near: boolean; theme: string; onDown: (e: React.PointerEvent<HTMLDivElement>, page: number, scale: number) => void }>(({ index, strokes, paper, width, near, theme, onDown }) => {
    const ref = useRef<HTMLCanvasElement>(null);
    const drawn = useRef<{ list: Stroke[]; width: number; theme: string } | null>(null);
    const scale = width / PAGE_W;
    const height = PAGE_H * scale;
    useLayoutEffect(() => {
        const c = ref.current; if (!c || !near) { drawn.current = null; return; }
        const ctx = c.getContext('2d'); if (!ctx) return;
        const prev = drawn.current;
        // A stroke added at the end: draw it alone.
        if (prev && prev.width === width && prev.theme === theme && strokes.length === prev.list.length + 1 && prev.list.every((s, i) => s === strokes[i])) {
            const s = strokes[strokes.length - 1];
            drawStroke(ctx, s, scale, ptsOf(s));
        } else {
            const r = backing(width, height);
            c.width = Math.round(width * r); c.height = Math.round(height * r);
            ctx.setTransform(r, 0, 0, r, 0, 0);
            ctx.clearRect(0, 0, width, height);
            for (const s of strokes) drawStroke(ctx, s, scale, ptsOf(s));
        }
        drawn.current = { list: strokes, width, theme };
    }, [strokes, width, height, scale, near, theme]);
    return (
        <div className={`ink-sheet paper-${paper}`} data-page={index} style={{ width, height, ['--rule' as string]: `${32 * scale}px` }} onPointerDown={e => onDown(e, index, scale)}>
            {near && <canvas ref={ref} style={{ width, height }} />}
            <span className="ink-page-n tabular" aria-hidden="true">{index + 1}</span>
        </div>
    );
});
PageCanvas.displayName = 'PageCanvas';

export const InkPage: React.FC<{ id: string; paper: Paper }> = ({ id, paper }) => {
    const [doc, setDoc] = useState<InkDoc>(() => inkOf(id));
    const docRef = useRef(doc); docRef.current = doc;
    const [tool, setTool] = useState<Tool>('pen');
    const [color, setColor] = useState(INKS[0]);
    const [wIdx, setWIdx] = useState(1);
    // Until a pen has been used on this device, a finger writes too.
    const [fingers, setFingers] = useState(() => !penSeen());
    const undo = useRef<Stroke[][]>([]);
    const redo = useRef<Stroke[][]>([]);
    const box = useRef<HTMLDivElement>(null);
    const pagesRef = useRef<HTMLDivElement>(null);
    const overlay = useRef<HTMLCanvasElement>(null);
    const [fit, setFit] = useState(720);
    const [zoom, setZoom] = useState(1);
    const width = Math.round(fit * zoom);
    const saveT = useRef(0);
    const [theme, setTheme] = useState(() => (dark() ? 'dark' : 'light'));
    const [near, setNear] = useState<Set<number>>(() => new Set([0, 1]));

    useEffect(() => {
        const measure = () => { const w = box.current?.clientWidth ?? 720; setFit(Math.max(280, Math.min(900, w))); };
        measure();
        const ro = new ResizeObserver(measure); if (box.current) ro.observe(box.current);
        // The theme changes the black ink: draw again.
        const mo = new MutationObserver(() => setTheme(dark() ? 'dark' : 'light'));
        mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
        return () => { ro.disconnect(); mo.disconnect(); };
    }, []);
    // Only the pages on or near the screen hold a canvas.
    useEffect(() => {
        const root = pagesRef.current; if (!root) return;
        const io = new IntersectionObserver(entries => {
            setNear(prev => {
                const next = new Set(prev);
                for (const en of entries) { const i = Number((en.target as HTMLElement).dataset.page); if (en.isIntersecting) next.add(i); else next.delete(i); }
                return next.size === prev.size && [...next].every(i => prev.has(i)) ? prev : next;
            });
        }, { rootMargin: '120% 0px' });
        root.querySelectorAll('.ink-sheet').forEach(el => io.observe(el));
        return () => io.disconnect();
    }, [doc.pages, width]);
    // Another device saved this page: take it (not while writing).
    useEffect(() => {
        const on = () => { if (!drawing.current) setDoc(inkOf(id)); };
        window.addEventListener(INK_EVENT, on);
        return () => window.removeEventListener(INK_EVENT, on);
    }, [id]);

    const persist = useCallback((next: InkDoc) => {
        window.clearTimeout(saveT.current);
        saveT.current = window.setTimeout(() => saveInkDoc(id, next), 500);
    }, [id]);
    // Leaving the page saves what is still waiting.
    useEffect(() => () => { if (saveT.current) { window.clearTimeout(saveT.current); saveInkDoc(id, docRef.current); } }, [id]);

    const change = (strokes: Stroke[], pages = docRef.current.pages) => {
        const d = docRef.current;
        undo.current.push(d.strokes); if (undo.current.length > 80) undo.current.shift();
        redo.current = [];
        const next = { ...d, strokes, pages };
        docRef.current = next; setDoc(next); persist(next);
    };

    // Each page's strokes, keeping the same list for a page that did not change.
    const byPage = useRef<Map<number, Stroke[]>>(new Map());
    const pageLists = useMemo(() => {
        const fresh = new Map<number, Stroke[]>();
        for (const s of doc.strokes) { const l = fresh.get(s.pg); if (l) l.push(s); else fresh.set(s.pg, [s]); }
        const out = new Map<number, Stroke[]>();
        for (let i = 0; i < doc.pages; i++) {
            const now = fresh.get(i) ?? [], old = byPage.current.get(i);
            out.set(i, old && old.length === now.length && old.every((s, k) => s === now[k]) ? old : now);
        }
        byPage.current = out;
        return out;
    }, [doc.strokes, doc.pages]);

    // ── Writing ──
    const drawing = useRef(false);
    const live = useRef<{ cancel: () => void } | null>(null);
    const onDown = useCallback((e: React.PointerEvent<HTMLDivElement>, page: number, scale: number) => {
        if (e.pointerType === 'pen') { if (fingers) setFingers(false); rememberPen(); }
        if (e.pointerType === 'touch' && !fingers) return; // a finger scrolls or pinches
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        if (live.current) return; // one stroke at a time
        e.preventDefault();
        const sheet = e.currentTarget;
        try { sheet.setPointerCapture(e.pointerId); } catch { /* the pointer may already be gone: the line still follows it */ }
        const rect = sheet.getBoundingClientRect();
        const toPage = (ev: { clientX: number; clientY: number; pressure: number; pointerType: string }): Pt =>
            [(ev.clientX - rect.left) / scale, (ev.clientY - rect.top) / scale, ev.pointerType === 'pen' ? (ev.pressure || 0.5) : 0.5];
        // The pen's own eraser end (or its eraser button) erases.
        const erasing = tool === 'eraser' || (e.pointerType === 'pen' && (e.buttons & 32) !== 0);
        const off: Array<() => void> = [];
        const listen = (type: string, fn: (ev: PointerEvent) => void) => { sheet.addEventListener(type, fn as EventListener); off.push(() => sheet.removeEventListener(type, fn as EventListener)); };
        const stop = () => { off.forEach(f => f()); live.current = null; drawing.current = false; };

        if (erasing) {
            const before = docRef.current.strokes;
            let strokes = before;
            const erase = (ev: PointerEvent | React.PointerEvent) => {
                const [x, y] = toPage(ev);
                const keep = strokes.filter(s => !(s.pg === page && touches(s, x, y, 14 / Math.max(0.6, zoom))));
                if (keep.length !== strokes.length) { strokes = keep; const next = { ...docRef.current, strokes: keep }; docRef.current = next; setDoc(next); }
            };
            erase(e);
            live.current = { cancel: stop };
            listen('pointermove', ev => { if (ev.pointerId === e.pointerId) erase(ev); });
            const up = (ev: PointerEvent) => {
                if (ev.pointerId !== e.pointerId) return;
                stop();
                if (strokes !== before) { undo.current.push(before); redo.current = []; persist(docRef.current); }
            };
            listen('pointerup', up); listen('pointercancel', up);
            return;
        }

        // The live line: on one light canvas over the page, drawn once a frame.
        drawing.current = true;
        const ov = overlay.current;
        const octx = ov?.getContext('2d') ?? null;
        if (ov && octx) {
            const r = backing(rect.width, rect.height);
            ov.style.left = `${sheet.offsetLeft}px`; ov.style.top = `${sheet.offsetTop}px`;
            ov.style.width = `${rect.width}px`; ov.style.height = `${rect.height}px`;
            ov.width = Math.round(rect.width * r); ov.height = Math.round(rect.height * r);
            octx.setTransform(r, 0, 0, r, 0, 0);
            ov.hidden = false;
        }
        const pts: Pt[] = [toPage(e)];
        const style = { t: tool as InkTool, c: color, w: WIDTHS[wIdx] };
        let frame = 0;
        const paint = () => { frame = 0; if (!octx) return; octx.clearRect(0, 0, rect.width, rect.height); drawStroke(octx, style, scale, pts); };
        const ask = () => { if (!frame) frame = requestAnimationFrame(paint); };
        const clear = () => { if (frame) cancelAnimationFrame(frame); if (ov && octx) { octx.clearRect(0, 0, ov.width, ov.height); ov.hidden = true; } };
        paint();
        live.current = { cancel: () => { stop(); clear(); } };
        listen('pointermove', ev => {
            if (ev.pointerId !== e.pointerId) return;
            const list = typeof ev.getCoalescedEvents === 'function' ? ev.getCoalescedEvents() : [];
            for (const c of list.length ? list : [ev]) pts.push(toPage(c));
            ask();
        });
        const up = (ev: PointerEvent) => {
            if (ev.pointerId !== e.pointerId) return;
            stop(); clear();
            if (ev.type === 'pointercancel' && pts.length < 3) return;
            // fewer points where the line is straight: a smaller page
            const thin = pts.filter((p, i) => i === 0 || i === pts.length - 1 || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 0.8);
            change([...docRef.current.strokes, { ...style, pg: page, p: encodePoints(thin) }]);
        };
        listen('pointerup', up); listen('pointercancel', up);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tool, color, wIdx, fingers, zoom, persist]);

    // ── Zoom: buttons, and two fingers anywhere on the pages ──
    const zoomTo = useCallback((z: number, at?: { x: number; y: number }) => {
        const nz = Math.round(Math.min(ZOOM.max, Math.max(ZOOM.min, z)) * 100) / 100;
        const root = pagesRef.current;
        if (!root) { setZoom(nz); return; }
        // Keep the point under the fingers (or the screen's middle) where it is.
        const r = root.getBoundingClientRect();
        const px = at ? at.x : window.innerWidth / 2, py = at ? at.y : window.innerHeight / 2;
        const fx = (px - r.left + root.scrollLeft) / Math.max(1, root.scrollWidth), fy = (py - r.top) / Math.max(1, r.height);
        setZoom(old => {
            if (old === nz) return old;
            requestAnimationFrame(() => {
                const r2 = root.getBoundingClientRect();
                root.scrollLeft = fx * root.scrollWidth - (px - r2.left);
                window.scrollBy(0, (r2.top + fy * r2.height) - py);
            });
            return nz;
        });
    }, []);
    useEffect(() => {
        const root = pagesRef.current; if (!root) return;
        let pinch: { d: number; z: number; x: number; y: number; sl: number; sy: number } | null = null;
        const dist = (a: Touch, b: Touch) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        const mid = (a: Touch, b: Touch) => ({ x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 });
        const stylus = (ev: TouchEvent) => Array.from(ev.touches).some(tc => (tc as Touch & { touchType?: string }).touchType === 'stylus');
        const start = (ev: TouchEvent) => {
            // The pencil never scrolls the page.
            if (stylus(ev)) { ev.preventDefault(); return; }
            if (ev.touches.length === 2) {
                live.current?.cancel(); // the first finger's line was the start of a pinch
                const [a, b] = [ev.touches[0], ev.touches[1]];
                const m = mid(a, b);
                pinch = { d: dist(a, b), z: zoom, x: m.x, y: m.y, sl: root.scrollLeft, sy: window.scrollY };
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
            // While pinching, the pages are scaled as a picture; drawn again sharp at the end.
            const s = Math.min(ZOOM.max, Math.max(ZOOM.min, pinch.z * k)) / pinch.z;
            root.style.transformOrigin = `${pinch.x - root.getBoundingClientRect().left + root.scrollLeft}px ${pinch.y - root.getBoundingClientRect().top}px`;
            root.style.transform = `translate(${m.x - pinch.x}px, ${m.y - pinch.y}px) scale(${s})`;
        };
        const end = (ev: TouchEvent) => {
            if (!pinch || ev.touches.length >= 2) return;
            const tr = root.style.transform.match(/scale\(([\d.]+)\)/);
            const s = tr ? Number(tr[1]) : 1;
            const p = pinch; pinch = null;
            root.style.transform = ''; root.style.transformOrigin = '';
            zoomTo(p.z * s, { x: p.x, y: p.y });
        };
        root.addEventListener('touchstart', start, { passive: false });
        root.addEventListener('touchmove', move, { passive: false });
        root.addEventListener('touchend', end); root.addEventListener('touchcancel', end);
        return () => { root.removeEventListener('touchstart', start); root.removeEventListener('touchmove', move); root.removeEventListener('touchend', end); root.removeEventListener('touchcancel', end); };
    }, [zoom, zoomTo]);

    const back = () => { const prev = undo.current.pop(); if (!prev) return; redo.current.push(docRef.current.strokes); const next = { ...docRef.current, strokes: prev }; docRef.current = next; setDoc(next); persist(next); };
    const fwd = () => { const n = redo.current.pop(); if (!n) return; undo.current.push(docRef.current.strokes); const next = { ...docRef.current, strokes: n }; docRef.current = next; setDoc(next); persist(next); };
    useEffect(() => {
        const key = (e: KeyboardEvent) => {
            if (!(e.metaKey || e.ctrlKey)) return;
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
                </span>
                <span className="ink-group">
                    {INKS.map((c, i) => <button key={c} type="button" className="ink-color" data-on={color === c || undefined} style={{ ['--ink' as string]: shown(c) }} onClick={() => { setColor(c); if (tool === 'eraser') setTool('pen'); }} aria-label={INK_NAME[i]()} title={INK_NAME[i]()} />)}
                </span>
                <span className="ink-group">
                    {WIDTHS.map((w, i) => <button key={w} type="button" className="ink-width" data-on={wIdx === i || undefined} onClick={() => setWIdx(i)} aria-label={t('Калыңдыгы {0}', i + 1)}><i style={{ width: `${3 + i * 3}px`, height: `${3 + i * 3}px` }} /></button>)}
                </span>
                <span className="ink-group">
                    <button type="button" onClick={back} aria-label={t('Артка кайтаруу')} title={t('Артка кайтаруу')}><Undo2 className="w-[1.1rem] h-[1.1rem]" /></button>
                    <button type="button" onClick={fwd} aria-label={t('Кайра жасоо')} title={t('Кайра жасоо')}><Redo2 className="w-[1.1rem] h-[1.1rem]" /></button>
                    <button type="button" data-on={fingers || undefined} onClick={() => setFingers(f => !f)} aria-pressed={fingers} aria-label={t('Манжа менен жазуу')} title={fingers ? t('Манжа да жазат') : t('Манжа барактайт, калем жазат')}><Hand className="w-[1.1rem] h-[1.1rem]" /></button>
                </span>
                <span className="ink-group ink-zoom" role="group" aria-label={t('Масштаб')}>
                    <button type="button" onClick={() => zoomTo(zoom - ZOOM.step)} disabled={zoom <= ZOOM.min} aria-label={t('Кичирээк')}><Minus className="w-4 h-4" /></button>
                    <button type="button" className="ink-zoom-n tabular" onClick={() => zoomTo(1)} title={t('Баштапкы өлчөм')}>{Math.round(zoom * 100)}%</button>
                    <button type="button" onClick={() => zoomTo(zoom + ZOOM.step)} disabled={zoom >= ZOOM.max} aria-label={t('Чоңураак')}><Plus className="w-4 h-4" /></button>
                </span>
            </div>
            <div className="ink-pages" ref={pagesRef} data-fingers={fingers || undefined} data-wide={zoom > 1 || undefined}>
                {Array.from({ length: doc.pages }, (_, i) => (
                    <PageCanvas key={i} index={i} strokes={pageLists.get(i) ?? []} paper={paper} width={width} near={near.has(i)} theme={theme} onDown={onDown} />
                ))}
                <canvas ref={overlay} className="ink-live" hidden aria-hidden="true" />
            </div>
            <button type="button" className="ink-add" onClick={() => change(docRef.current.strokes, docRef.current.pages + 1)}><Plus className="w-4 h-4" />{t('Дагы бир барак')}</button>
        </div>
    );
};
