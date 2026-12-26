import type { Paper } from './calendarStore';
import type { InkDoc } from './ink';
import { PAGE_H, PAGE_W } from './ink';
import { drawStroke } from './inkDraw';

const RULE = 32;
const ruled = (ctx: CanvasRenderingContext2D, paper: Paper) => {
    ctx.fillStyle = '#fbf8f1'; ctx.fillRect(0, 0, PAGE_W, PAGE_H);
    ctx.strokeStyle = ctx.fillStyle = 'rgba(154,122,46,.28)'; ctx.lineWidth = 1;
    if (paper === 'lined' || paper === 'grid') for (let y = RULE; y < PAGE_H; y += RULE) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(PAGE_W, y); ctx.stroke(); }
    if (paper === 'grid') for (let x = RULE; x < PAGE_W; x += RULE) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, PAGE_H); ctx.stroke(); }
    if (paper === 'dots') for (let y = RULE; y < PAGE_H; y += RULE) for (let x = RULE; x < PAGE_W; x += RULE) { ctx.beginPath(); ctx.arc(x, y, 1.4, 0, Math.PI * 2); ctx.fill(); }
};

/** Each page as a picture on light paper, whatever the theme of the app is. */
export const inkImages = async (doc: InkDoc, paper: Paper, name: string): Promise<File[]> => {
    const out: File[] = [], c = document.createElement('canvas'), k = 1.6;
    c.width = PAGE_W * k; c.height = Math.round(PAGE_H * k);
    const ctx = c.getContext('2d');
    if (!ctx) return out;
    const safe = name.replace(/[\\/:*?"<>|]/g, '').trim() || 'tdjamaat';
    for (let i = 0; i < doc.pages; i++) {
        const list = doc.strokes.filter(s => s.pg === i);
        if (!list.length && doc.pages > 1) continue;
        ctx.setTransform(k, 0, 0, k, 0, 0);
        ruled(ctx, paper);
        for (const s of list) drawStroke(ctx, s, false);
        const blob = await new Promise<Blob | null>(r => c.toBlob(r, 'image/png'));
        if (blob) out.push(new File([blob], `${safe}${doc.pages > 1 ? ` ${i + 1}` : ''}.png`, { type: 'image/png' }));
    }
    c.width = 0; c.height = 0;
    return out;
};
export const shareInk = async (doc: InkDoc, paper: Paper, name: string) => {
    const files = await inkImages(doc, paper, name);
    if (!files.length) return;
    if (navigator.canShare?.({ files })) {
        try { await navigator.share({ files }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; }
    }
    files.forEach((f, i) => window.setTimeout(() => {
        const a = document.createElement('a'), url = URL.createObjectURL(f);
        a.href = url; a.download = f.name; a.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    }, i * 300));
};
