import { localChanged } from './localEvent';
import type { Pt } from './inkShape';
import { lighten, pack, steady, unpack } from './inkShape';

export const PAGE_W = 1000;
export const PAGE_H = 1414;
export type InkTool = 'pen' | 'marker';
export interface Stroke { t: InkTool; c: string; w: number; pg: number; p: string }
export interface InkDoc { pages: number; strokes: Stroke[]; at: number }
export type InkStore = Record<string, InkDoc>;

const KEY = 'tdjamaat-ink-v1';
export const INK_EVENT = 'tdjamaat-ink';
/** '!' is written now. '~' (tenths) and plain numbers (whole units) are older pages, saved as the hand moved, so they are steadied on reading. */
export const decodePoints = (s: string): Pt[] => {
    if (s.startsWith('!')) return unpack(s);
    const out: Pt[] = [];
    const fine = s.startsWith('~');
    const k = fine ? 10 : 1;
    let x = 0, y = 0, p = 0;
    for (const part of (fine ? s.slice(1) : s).split(' ')) {
        const [a, b, c] = part.split(',').map(Number);
        if (![a, b, c].every(Number.isFinite)) continue;
        if (out.length === 0) { x = a; y = b; p = c; } else { x += a; y += b; p += c; }
        out.push([x / k, y / k, p / 255]);
    }
    return steady(out);
};

const COLOR = /^#[0-9a-f]{6}$/i;
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

export const normalizeInk = (raw: unknown): InkStore => {
    const out: InkStore = {};
    if (!isObj(raw)) return out;
    for (const [id, v] of Object.entries(raw)) {
        if (!isObj(v) || !Array.isArray(v.strokes)) continue;
        const strokes: Stroke[] = [];
        for (const s of v.strokes) {
            if (!isObj(s) || typeof s.p !== 'string') continue;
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
/** Older pages take five to ten times more room than they need. */
export const compact = (d: InkDoc): InkDoc => (d.strokes.every(s => s.p.startsWith('!')) ? d : { ...d, strokes: d.strokes.map(s => (s.p.startsWith('!') ? s : { ...s, p: pack(lighten(decodePoints(s.p))) })) });

const keep = (all: InkStore): boolean => {
    const raw = JSON.stringify(all);
    try { localStorage.setItem(KEY, raw); } catch { return false; }
    // what was just written need not be read and taken apart again
    cached = { raw, s: all };
    localChanged();
    return true;
};
/** False when the phone has no room left, so the page can say so. */
export const saveInkDoc = (id: string, doc: InkDoc): boolean => {
    const now = { ...doc, at: Date.now() }, all = { ...loadInk(), [id]: now };
    if (keep(all)) return true;
    return keep(Object.fromEntries(Object.entries(all).map(([k, d]) => [k, compact(d)])));
};
export const dropInk = (ids: string[]) => {
    const all = { ...loadInk() };
    let changed = false;
    for (const id of ids) if (all[id] && all[id].strokes.length) { all[id] = { pages: 1, strokes: [], at: Date.now() }; changed = true; }
    if (changed) keep(all);
};
