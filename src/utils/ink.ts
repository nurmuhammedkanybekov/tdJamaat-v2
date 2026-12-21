export const PAGE_W = 1000;
export const PAGE_H = 1414; // A4
export type InkTool = 'pen' | 'marker';
export interface Stroke { t: InkTool; c: string; w: number; pg: number; p: string }
export interface InkDoc { pages: number; strokes: Stroke[]; at: number }
export type InkStore = Record<string, InkDoc>;

const KEY = 'tdjamaat-ink-v1';
export const INK_EVENT = 'tdjamaat-ink';
export const MAX_POINTS_TEXT = 400_000;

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

export const mergeInk = (local: unknown, saved: unknown): InkStore => {
    const l = normalizeInk(local), s = normalizeInk(saved);
    const out: InkStore = { ...s };
    for (const [k, v] of Object.entries(l)) if (!out[k] || v.at >= out[k].at) out[k] = v;
    return out;
};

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
export const dropInk = (ids: string[]) => {
    const all = { ...loadInk() };
    let changed = false;
    for (const id of ids) if (all[id] && all[id].strokes.length) { all[id] = { pages: 1, strokes: [], at: Date.now() }; changed = true; }
    if (!changed) return;
    try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* not critical */ }
    window.dispatchEvent(new Event('tdjamaat-local'));
};
