// What the person just did in the app (pages read, Jawshan parts, salawat),
// said once as an event so that challenges can count it without each page
// knowing about them. Only real actions say it: the saves made by the pages.
// Copies arriving from another device are written elsewhere and stay quiet,
// so nothing is counted twice.
export type DidKind = 'quran' | 'cevsen' | 'salawat';
/** `days`: the same change day by day (a mark on an earlier day counts for that day). */
export interface Did { kind: DidKind; amount: number; days?: Record<string, number> }
export const DID_EVENT = 'tdjamaat-did';

export const tellDid = (list: Did[]) => {
    const real = list.filter(d => d.amount !== 0);
    if (!real.length || typeof window === 'undefined') return;
    window.dispatchEvent(new CustomEvent<Did[]>(DID_EVENT, { detail: real }));
};

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** The change in a per-day count between two stores, day by day, over the
 *  last week's days (a day taken away entirely counts too; old days being
 *  tidied away do not). */
export const dayDeltas = <T>(before: Record<string, T> | undefined, after: Record<string, T> | undefined, size: (v: T | undefined) => number, now = new Date()) => {
    const from = ymd(new Date(now.getTime() - 7 * 864e5));
    const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})].filter(k => k >= from));
    const out: Record<string, number> = {};
    for (const k of keys) { const n = size(after?.[k]) - size(before?.[k]); if (n) out[k] = n; }
    return out;
};

/** The same, added up. */
export const dayDelta = <T>(before: Record<string, T> | undefined, after: Record<string, T> | undefined, size: (v: T | undefined) => number, now = new Date()) =>
    Object.values(dayDeltas(before, after, size, now)).reduce((s, n) => s + n, 0);

/** One Did from a per-day change. */
export const didOf = (kind: DidKind, days: Record<string, number>): Did =>
    ({ kind, amount: Object.values(days).reduce((s, n) => s + n, 0), days });
