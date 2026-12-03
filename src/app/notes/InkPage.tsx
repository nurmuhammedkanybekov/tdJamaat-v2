// A handwritten page: written with an Apple Pencil (or any pen, a finger, a
// mouse) on paper that looks like paper — plain, lined, squared or dotted —
// page after page, as in a paper notebook. Made for the iPad first:
//   · the pen's pressure gives the line its weight;
//   · once a pen has touched the page, a hand resting on the glass draws
//     nothing (palm rejection): fingers scroll, the pen writes;
//   · a pen, a marker that lies under the ink, an eraser that takes whole
//     strokes; five inks, three widths; undo and redo; more pages.
// The strokes are saved a moment after each one (utils/ink.ts).
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Eraser, Hand, Highlighter, PenLine, Plus, Redo2, Undo2 } from 'lucide-react';
import { t } from '../../i18n';
import type { InkDoc, InkTool, Stroke } from '../../utils/ink';
import { INK_EVENT, PAGE_H, PAGE_W, decodePoints, encodePoints, inkOf, saveInkDoc } from '../../utils/ink';
import type { Paper } from '../fasting';

const INKS = ['#1d1b18', '#9a7a2e', '#2b4c7e', '#a33b2b', '#3d6b4f'];
const INK_NAME = [() => t('Кара'), () => t('Алтын'), () => t('Көк'), () => t('Кызыл'), () => t('Жашыл')];
const WIDTHS = [2.2, 3.6, 6];
type Tool = InkTool | 'eraser';

const dark = () => document.documentElement.classList.contains('dark');
/** The black ink reads as light ink on dark paper. */
const shown = (c: string) => (dark() && c === '#1d1b18' ? '#ece6da' : c);

/** One stroke on a page's canvas: smooth curves through the points, the width following the pressure. */
const drawStroke = (ctx: CanvasRenderingContext2D, s: Stroke, scale: number, pts = decodePoints(s.p)) => {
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
const touches = (s: Stroke, x: number, y: number, r: number) => decodePoints(s.p).some(([a, b]) => (a - x) ** 2 + (b - y) ** 2 <= r * r);

const PageCanvas: React.FC<{ index: number; strokes: Stroke[]; paper: Paper; width: number; onDown: (e: React.PointerEvent<HTMLCanvasElement>, page: number, scale: number, ctx: CanvasRenderingContext2D) => void }> = ({ index, strokes, paper, width, onDown }) => {
    const ref = useRef<HTMLCanvasElement>(null);
    const scale = width / PAGE_W;
    const height = PAGE_H * scale;
    useEffect(() => {
        const c = ref.current; if (!c) return;
        const dpr = Math.min(3, window.devicePixelRatio || 1);
        c.width = Math.round(width * dpr); c.height = Math.round(height * dpr);
        const ctx = c.getContext('2d'); if (!ctx) return;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);
        for (const s of strokes) if (s.pg === index) drawStroke(ctx, s, scale);
    }, [strokes, width, height, scale, index]);
    return (
        <div className={`ink-sheet paper-${paper}`} style={{ width, height, ['--rule' as string]: `${32 * scale}px` }}>
            <canvas ref={ref} style={{ width, height }} onPointerDown={e => { const ctx = ref.current?.getContext('2d'); if (ctx) onDown(e, index, scale, ctx); }} />
            <span className="ink-page-n tabular" aria-hidden="true">{index + 1}</span>
        </div>
    );
};

export const InkPage: React.FC<{ id: string; paper: Paper }> = ({ id, paper }) => {
    const [doc, setDoc] = useState<InkDoc>(() => inkOf(id));
    const [tool, setTool] = useState<Tool>('pen');
    const [color, setColor] = useState(INKS[0]);
    const [wIdx, setWIdx] = useState(1);
    const [fingers, setFingers] = useState(true); // until a pen is seen, a finger writes too
    const undo = useRef<Stroke[][]>([]);
    const redo = useRef<Stroke[][]>([]);
    const box = useRef<HTMLDivElement>(null);
    const [width, setWidth] = useState(720);
    const saveT = useRef(0);

    useEffect(() => {
        const fit = () => { const w = box.current?.clientWidth ?? 720; setWidth(Math.max(280, Math.min(900, w))); };
        fit();
        const ro = new ResizeObserver(fit); if (box.current) ro.observe(box.current);
        return () => ro.disconnect();
    }, []);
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
    useEffect(() => () => { window.clearTimeout(saveT.current); }, []);

    const change = (strokes: Stroke[], pages = doc.pages) => {
        undo.current.push(doc.strokes); if (undo.current.length > 80) undo.current.shift();
        redo.current = [];
        const next = { ...doc, strokes, pages };
        setDoc(next); persist(next);
    };

    const drawing = useRef(false);
    const onDown = (e: React.PointerEvent<HTMLCanvasElement>, page: number, scale: number, ctx: CanvasRenderingContext2D) => {
        if (e.pointerType === 'pen' && fingers) setFingers(false);
        // Palm rejection: with a pen in use, a touch scrolls the page instead.
        if (e.pointerType === 'touch' && !fingers) {
            const startY = e.clientY, startScroll = window.scrollY;
            const move = (ev: PointerEvent) => { if (ev.pointerId === e.pointerId) window.scrollTo(0, startScroll - (ev.clientY - startY)); };
            const up = (ev: PointerEvent) => { if (ev.pointerId !== e.pointerId) return; window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
            window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
            return;
        }
        e.preventDefault();
        const canvas = e.currentTarget;
        canvas.setPointerCapture(e.pointerId);
        const rect = canvas.getBoundingClientRect();
        const toPage = (ev: { clientX: number; clientY: number; pressure: number; pointerType: string }): [number, number, number] =>
            [(ev.clientX - rect.left) / scale, (ev.clientY - rect.top) / scale, ev.pointerType === 'pen' ? (ev.pressure || 0.5) : 0.5];
        if (tool === 'eraser') {
            let strokes = doc.strokes;
            const before = strokes;
            const erase = (ev: { clientX: number; clientY: number; pressure: number; pointerType: string }) => {
                const [x, y] = toPage(ev);
                const keep = strokes.filter(s => !(s.pg === page && touches(s, x, y, 14)));
                if (keep.length !== strokes.length) { strokes = keep; setDoc(d => ({ ...d, strokes: keep })); }
            };
            erase(e);
            const move = (ev: PointerEvent) => { if (ev.pointerId === e.pointerId) erase(ev); };
            const up = (ev: PointerEvent) => {
                if (ev.pointerId !== e.pointerId) return;
                canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up);
                if (strokes !== before) { undo.current.push(before); redo.current = []; const next = { ...doc, strokes }; setDoc(next); persist(next); }
            };
            canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
            return;
        }
        drawing.current = true;
        const pts: Array<[number, number, number]> = [toPage(e)];
        const live: Stroke = { t: tool, c: color, w: WIDTHS[wIdx], pg: page, p: '' };
        const paint = () => {
            // the newest part only, so long strokes stay fast
            const n = pts.length;
            const from = Math.max(0, n - 3);
            drawStroke(ctx, { ...live, p: encodePoints(pts.slice(from)) }, scale, pts.slice(from));
        };
        if (tool === 'pen') paint();
        const move = (ev: PointerEvent) => {
            if (ev.pointerId !== e.pointerId) return;
            const list = typeof ev.getCoalescedEvents === 'function' ? ev.getCoalescedEvents() : [ev];
            for (const c of list.length ? list : [ev]) pts.push(toPage(c));
            if (tool === 'pen') paint();
        };
        const up = (ev: PointerEvent) => {
            if (ev.pointerId !== e.pointerId) return;
            canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up);
            drawing.current = false;
            // fewer points where the line is straight: a smaller page
            const thin = pts.filter((p, i) => i === 0 || i === pts.length - 1 || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 0.8);
            change([...doc.strokes, { ...live, p: encodePoints(thin) }]);
        };
        canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    };

    const back = () => { const prev = undo.current.pop(); if (!prev) return; redo.current.push(doc.strokes); const next = { ...doc, strokes: prev }; setDoc(next); persist(next); };
    const fwd = () => { const n = redo.current.pop(); if (!n) return; undo.current.push(doc.strokes); const next = { ...doc, strokes: n }; setDoc(next); persist(next); };
    useEffect(() => {
        const key = (e: KeyboardEvent) => {
            if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z') return;
            e.preventDefault(); if (e.shiftKey) fwd(); else back();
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
            </div>
            <div className="ink-pages">
                {Array.from({ length: doc.pages }, (_, i) => (
                    <PageCanvas key={i} index={i} strokes={doc.strokes} paper={paper} width={width} onDown={onDown} />
                ))}
            </div>
            <button type="button" className="ink-add" onClick={() => change(doc.strokes, doc.pages + 1)}><Plus className="w-4 h-4" />{t('Дагы бир барак')}</button>
        </div>
    );
};
