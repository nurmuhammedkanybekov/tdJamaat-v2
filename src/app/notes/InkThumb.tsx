import { memo, useEffect, useRef } from 'react';
import type { InkDoc } from '../../utils/ink';
import { PAGE_W } from '../../utils/ink';
import { drawStroke, shapeOf } from '../../utils/inkDraw';

/** The first lines of a handwritten page, as large as they fit. */
export const InkThumb = memo<{ doc: InkDoc }>(({ doc }) => {
    const ref = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
        const c = ref.current;
        if (!c) return;
        const first = Math.min(...doc.strokes.map(s => s.pg)), list = doc.strokes.filter(s => s.pg === first);
        const draw = () => {
            const w = c.clientWidth, h = c.clientHeight, r = Math.min(2, window.devicePixelRatio || 1), ctx = c.getContext('2d');
            if (!ctx || !w || !h) return;
            c.width = Math.round(w * r); c.height = Math.round(h * r);
            const box = list.map(s => shapeOf(s).box), x = Math.max(0, Math.min(...box.map(b => b[0]))), y = Math.max(0, Math.min(...box.map(b => b[1])));
            const k = Math.max(w / PAGE_W, Math.min(0.55, w / Math.max(60, Math.max(...box.map(b => b[2])) - x)));
            ctx.setTransform(r * k, 0, 0, r * k, -x * k * r, -y * k * r);
            for (const s of list) if (shapeOf(s).box[1] < y + h / k) drawStroke(ctx, s);
        };
        draw();
        const mo = new MutationObserver(draw);
        mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
        return () => { mo.disconnect(); c.width = 0; c.height = 0; };
    }, [doc]);
    return <canvas ref={ref} className="ink-thumb" aria-hidden="true" />;
});
InkThumb.displayName = 'InkThumb';
