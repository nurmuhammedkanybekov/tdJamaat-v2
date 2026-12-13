// Handwritten pages (iPad and pencil, a finger, a mouse): the strokes of each
// "ink" doc of the notes book. Kept apart from the text notes so that writing
// a line of text never sends drawings again, and drawings never slow the
// text: on this device (tdjamaat-ink-v1) and, with an account, in user_store
// under 'ink' (supabase/notes-ink-2026-12.sql).
//
// A page is 1000 units wide and PAGE_H tall; a doc is a stack of pages. A
// stroke keeps its tool, colour, width and its points (x, y, pressure 0–255),
// written compactly as numbers, each point after the first as the change from
// the one before: "~x,y,p x,y,p …" in tenths of a unit (older strokes: whole units, no "~").

export const PAGE_W = 1000;
export const PAGE_H = 1414; // A4
export type InkTool = 'pen' | 'marker';
export interface Stroke { t: InkTool; c: string; w: number; pg: number; p: string }
export interface InkDoc { pages: number; strokes: Stroke[]; at: number }
export type InkStore = Record<string, InkDoc>;

const KEY = 'tdjamaat-ink-v1';
export const INK_EVENT = 'tdjamaat-ink';
/** At most this much writing per doc (characters of points), so one page cannot grow without end. */
export const MAX_POINTS_TEXT = 400_000;

/** Points are kept to a tenth of a unit (written "~x,y,p …"): a page drawn
 *  three times larger shows no steps. Older strokes, in whole units, have no "~". */
export const encodePoints = (pts: Array<[number, number, number]>): string => {
    let px = 0, py = 0, pp = 0;
    return '~' + pts.map(([x, y, p], i) => {
        const X = Math.round(x * 10), Y = Math.round(y * 10), P = Math.max(0, Math.min(255, Math.round(p * 255)));
        const out = i === 0 ? `${X},${Y},${P}` : `${X - px},${Y - py},${P - pp}`;
        px = X; py = Y; pp = P;
        return out;
    }).join(' ');
};
export const decodePoints = (s: string): Array<[number, number, number]> => {
    const out: Array<[number, number, number]> = [];
    const fine = s.startsWith('~');
    const k = fine ? 10 : 1;
    let x = 0, y = 0, p = 0;
    for (const part of (fine ? s.slice(1) : s).split(' ')) {
        const [a, b, c] = part.split(',').map(Number);
        if (![a, b, c].every(Number.isFinite)) continue;
        if (out.length === 0) { x = a; y = b; p = c; } else { x += a; y += b; p += c; }
        out.push([x / k, y / k, p / 255]);
    }
    return out;
};

const COLOR = /^#[0-9a-f]{6}$/i;
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Any saved shape → this one (unknown parts dropped). */
export const normalizeInk = (raw: unknown): InkStore => {
    const out: InkStore = {};
    if (!isObj(raw)) return out;
    for (const [id, v] of Object.entries(raw)) {
        if (!isObj(v) || !Array.isArray(v.strokes)) continue;
        let size = 0;
        const strokes: Stroke[] = [];
        for (const s of v.strokes) {
            if (!isObj(s) || typeof s.p !== 'string') continue;
            size += s.p.length;
            if (size > MAX_POINTS_TEXT) break;
            strokes.push({
                t: s.t === 'marker' ? 'marker' : 'pen',
                c: typeof s.c === 'string' && COLOR.test(s.c) ? s.c : '#1d1b18',
                w: typeof s.w === 'number' && s.w > 0 && s.w <= 60 ? s.w : 3,
                pg: typeof s.pg === 'number' && s.pg >= 0 ? Math.floor(s.pg) : 0,
                p: s.p
            });
        }
        const pages = typeof v.pages === 'number' && v.pages >= 1 ? Math.min(200, Math.floor(v.pages)) : 1;
        out[id] = { pages, strokes, at: typeof v.at === 'number' ? v.at : 0 };
    }
    return out;
};

/** Two copies → one: for each doc, the later one. */
export const mergeInk = (local: unknown, saved: unknown): InkStore => {
    const l = normalizeInk(local), s = normalizeInk(saved);
    const out: InkStore = { ...s };
    for (const [k, v] of Object.entries(l)) if (!out[k] || v.at >= out[k].at) out[k] = v;
    return out;
};

// Handwriting is the heaviest thing kept (every stroke of every page): parsed
// once per saved text and shared, never once per note on the screen.
let cached: { raw: string | null; s: InkStore } | null = null;
export const loadInk = (): InkStore => {
    let raw: string | null;
    try { raw = localStorage.getItem(KEY); } catch { return {}; }
    if (cached && cached.raw === raw) return cached.s;
    let s: InkStore;
    try { s = normalizeInk(JSON.parse(raw ?? '{}')); } catch { s = {}; }
    cached = { raw, s };
    return s;
};
export const inkOf = (id: string): InkDoc => loadInk()[id] ?? { pages: 1, strokes: [], at: 0 };
export const saveInkDoc = (id: string, doc: InkDoc) => {
    const all = { ...loadInk(), [id]: { ...doc, at: Date.now() } };
    try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* storage full: kept on screen only */ }
    window.dispatchEvent(new Event(INK_EVENT));
    try { window.dispatchEvent(new Event('tdjamaat-local')); } catch { /* not in a browser */ }
};
/** A doc removed from the notes book takes its strokes with it. */
export const dropInk = (ids: string[]) => {
    const all = { ...loadInk() };
    let changed = false;
    for (const id of ids) if (all[id] && all[id].strokes.length) { all[id] = { pages: 1, strokes: [], at: Date.now() }; changed = true; }
    if (!changed) return;
    try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* not critical */ }
    window.dispatchEvent(new Event('tdjamaat-local'));
};
