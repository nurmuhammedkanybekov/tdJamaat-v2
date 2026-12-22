export type DidKind = 'quran' | 'quran_ru' | 'cevsen' | 'salawat';
export interface Did { kind: DidKind; amount: number; days?: Record<string, number> }
export const DID_EVENT = 'tdjamaat-did';

export const tellDid = (list: Did[]) => {
    const real = list.filter(d => d.amount !== 0);
    if (!real.length || typeof window === 'undefined') return;
    window.dispatchEvent(new CustomEvent<Did[]>(DID_EVENT, { detail: real }));
};

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const dayDeltas = <T>(before: Record<string, T> | undefined, after: Record<string, T> | undefined, size: (v: T | undefined) => number, now = new Date()) => {
    const from = ymd(new Date(now.getTime() - 7 * 864e5));
    const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})].filter(k => k >= from));
    const out: Record<string, number> = {};
    for (const k of keys) { const n = size(after?.[k]) - size(before?.[k]); if (n) out[k] = n; }
    return out;
};

export const dayDelta = <T>(before: Record<string, T> | undefined, after: Record<string, T> | undefined, size: (v: T | undefined) => number, now = new Date()) =>
    Object.values(dayDeltas(before, after, size, now)).reduce((s, n) => s + n, 0);

export const didOf = (kind: DidKind, days: Record<string, number>): Did =>
    ({ kind, amount: Object.values(days).reduce((s, n) => s + n, 0), days });
