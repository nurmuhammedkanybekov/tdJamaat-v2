export type Span = readonly [number, number, string];
export interface Box { x: number; y: number; w: number; h: number; g: string }

/** Neighbouring pieces of the same colour on the same line become one box, so no seam shows inside a word. */
export const joinBoxes = (boxes: Box[]): Box[] => {
    const out: Box[] = [];
    for (const b of boxes) {
        const last = out[out.length - 1];
        if (last && last.g === b.g && Math.abs(last.y - b.y) < 1 && Math.abs(last.h - b.h) < 1 && (Math.abs(last.x - (b.x + b.w)) < 0.75 || Math.abs(last.x + last.w - b.x) < 0.75)) {
            const x = Math.min(last.x, b.x);
            last.w = Math.max(last.x + last.w, b.x + b.w) - x;
            last.x = x;
        } else out.push({ ...b });
    }
    return out;
};

const n = (v: number) => Math.round(v * 100) / 100;
export const sheetOf = (boxes: Box[], w: number, h: number, colour: (g: string) => string): string => {
    const by = new Map<string, string>();
    for (const b of boxes) by.set(b.g, `${by.get(b.g) ?? ''}M${n(b.x)} ${n(b.y)}h${n(b.w)}v${n(b.h)}h${n(-b.w)}z`);
    const paths = [...by].map(([g, d]) => `<path fill="${colour(g)}" d="${d}"/>`).join('');
    return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${n(w)}" height="${n(h)}" shape-rendering="crispEdges">${paths}</svg>`)}")`;
};

const MARK = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/;
const BELOW = /[\u064D\u0650\u0656]/;
/** A colour that belongs to a mark alone (a merged tanween) must not touch the letter that carries it. */
export const markOnly = (text: string, from: number, to: number): { base: number; below: boolean } | null => {
    for (let i = from; i < to; i++) if (!MARK.test(text[i])) return null;
    let base = from - 1;
    while (base >= 0 && MARK.test(text[base])) base--;
    return base < 0 ? null : { base, below: BELOW.test(text[from]) };
};

let pen: CanvasRenderingContext2D | null | undefined;
/** How far the letter itself reaches above and below the line, and where the line stands inside its box. */
const reach = (letter: string, css: CSSStyleDeclaration) => {
    if (pen === undefined) pen = document.createElement('canvas').getContext('2d');
    if (!pen) return null;
    pen.font = `${css.fontSize} ${css.fontFamily}`;
    const m = pen.measureText(letter);
    return Number.isFinite(m.fontBoundingBoxAscent) ? { up: m.actualBoundingBoxAscent, down: m.actualBoundingBoxDescent, base: m.fontBoundingBoxAscent, full: m.fontBoundingBoxAscent + m.fontBoundingBoxDescent } : null;
};

interface Verse { node: HTMLElement; spans: readonly Span[] }
interface Block { verses: Set<Verse>; frame: number; near: boolean }
const blocks = new Map<HTMLElement, Block>();

const paint = (el: HTMLElement, b: Block) => {
    b.frame = 0;
    if (!b.near || !el.isConnected) return;
    const at = el.getBoundingClientRect();
    const w = el.offsetWidth, h = el.offsetHeight;
    if (!w || !h || !at.width) return;
    const kx = w / at.width, ky = h / at.height;
    const css = getComputedStyle(el);
    const line = parseFloat(css.lineHeight) || 0;
    const boxes: Box[] = [];
    const range = document.createRange();
    for (const v of b.verses) {
        const text = v.node.firstChild;
        if (!text || text.nodeType !== Node.TEXT_NODE) continue;
        const said = text.textContent ?? '', max = said.length;
        for (const [from, to, g] of v.spans) {
            if (to > max) continue;
            const only = markOnly(said, from, to);
            if (only) {
                range.setStart(text, only.base);
                range.setEnd(text, only.base + 1);
                const r = range.getClientRects()[0], m = reach(said[only.base], css);
                if (!r || !m) continue;
                const line0 = (r.top - at.top) * ky + (r.height * ky - m.full) / 2 + m.base, tall = line || r.height * ky, mid = ((r.top + r.bottom) / 2 - at.top) * ky;
                const edge = only.below ? line0 + m.down + 1 : line0 - m.up - 1, over = r.width * kx * 0.12;
                const y = only.below ? edge : mid - tall / 2, end = only.below ? mid + tall / 2 : edge;
                if (end > y) boxes.push({ x: (r.left - at.left) * kx - over, y, w: r.width * kx + over * 2, h: end - y, g });
                continue;
            }
            range.setStart(text, from);
            range.setEnd(text, to);
            for (const r of range.getClientRects()) {
                if (r.width <= 0) continue;
                const mid = ((r.top + r.bottom) / 2 - at.top) * ky, tall = line || r.height * ky;
                boxes.push({ x: (r.left - at.left) * kx, y: mid - tall / 2, w: r.width * kx, h: tall, g });
            }
        }
    }
    if (!boxes.length) { clear(el); return; }
    el.style.setProperty('--tj-ink', css.color);
    el.style.backgroundImage = `${sheetOf(joinBoxes(boxes), w, h, g => css.getPropertyValue(`--tj-${g}`).trim() || 'currentColor')}, linear-gradient(var(--tj-ink), var(--tj-ink))`;
    el.style.backgroundSize = `${w}px ${h}px, auto`;
    el.classList.add('tj-clip');
};
const clear = (el: HTMLElement) => {
    el.classList.remove('tj-clip');
    el.style.backgroundImage = '';
    el.style.backgroundSize = '';
};
const soon = (el: HTMLElement) => {
    const b = blocks.get(el);
    if (b && !b.frame) b.frame = requestAnimationFrame(() => paint(el, b));
};

let resize: ResizeObserver | null = null, near: IntersectionObserver | null = null;
const watch = () => {
    if (resize) return;
    resize = new ResizeObserver(list => list.forEach(e => soon(e.target as HTMLElement)));
    near = new IntersectionObserver(list => list.forEach(e => {
        const el = e.target as HTMLElement, b = blocks.get(el);
        if (!b) return;
        const was = b.near;
        b.near = e.isIntersecting;
        if (b.near && !was) soon(el);
    }), { rootMargin: '100% 0px' });
    const all = () => blocks.forEach((_, el) => soon(el));
    new MutationObserver(all).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-paper'] });
    document.fonts?.addEventListener?.('loadingdone', all);
};

export const paintVerse = (node: HTMLElement, spans: readonly Span[]): (() => void) => {
    const el = node.closest<HTMLElement>('.quran-text');
    if (!el) return () => undefined;
    watch();
    let b = blocks.get(el);
    if (!b) {
        const at = el.getBoundingClientRect(), tall = window.innerHeight;
        b = { verses: new Set(), frame: 0, near: at.top < tall * 2 && at.bottom > -tall };
        blocks.set(el, b);
        el.classList.add('tj-room');
        resize!.observe(el);
        near!.observe(el);
    }
    const verse: Verse = { node, spans };
    b.verses.add(verse);
    soon(el);
    return () => {
        const now = blocks.get(el);
        if (!now) return;
        now.verses.delete(verse);
        if (now.verses.size) { soon(el); return; }
        if (now.frame) cancelAnimationFrame(now.frame);
        blocks.delete(el);
        resize!.unobserve(el);
        near!.unobserve(el);
        clear(el);
        el.classList.remove('tj-room');
    };
};
