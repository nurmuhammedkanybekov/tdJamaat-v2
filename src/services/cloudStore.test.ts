import { beforeEach, describe, expect, it, vi } from 'vitest';

type Row = { key: string; value: unknown; updated_at: string };
const db = vi.hoisted(() => ({ rows: new Map<string, { key: string; value: unknown; updated_at: string }>(), n: 0, calls: [] as string[], tooBig: '' }));
vi.mock('../lib/supabase', () => {
    const wait = <T,>(v: T) => Promise.resolve(v);
    return { supabase: {
        auth: { getSession: async () => ({ data: { session: { user: { id: 'u' } } } }) },
        rpc: async () => ({ data: [], error: null }),
        from: () => ({
            select: (cols: string) => {
                const full = cols.includes('value');
                const rows = () => [...db.rows.values()].map(r => (full ? structuredClone(r) : { key: r.key, updated_at: r.updated_at }));
                return full ? { in: async (_: string, ks: string[]) => { db.calls.push(`get ${[...ks].sort().join(' ')}`); return { data: rows().filter(r => ks.includes(r.key)), error: null }; } } : wait(null).then(() => { db.calls.push('dates'); return { data: rows(), error: null }; });
            },
            upsert: (list: Row[]) => ({ select: async () => {
                db.calls.push(`put ${list.map(r => r.key).sort().join(' ')}`);
                if (list.some(r => r.key === db.tooBig)) return { data: null, error: { code: '23514', message: 'check' } };
                const back = list.map(r => { const updated_at = `t${++db.n}`; db.rows.set(r.key, { key: r.key, value: structuredClone(r.value), updated_at }); return { key: r.key, updated_at }; });
                return { data: back, error: null };
            } })
        })
    } };
});

let box = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => { box.set(k, v); }, removeItem: (k: string) => { box.delete(k); } });
vi.stubGlobal('window', { dispatchEvent: () => true });

import { syncCloud } from './cloudStore';

const phone = new Map<string, string>(), laptop = new Map<string, string>();
const on = async (dev: Map<string, string>, change?: () => void) => { box = dev; change?.(); db.calls = []; await syncCloud(); return db.calls; };
const put = (k: string, v: unknown) => box.set(k, typeof v === 'string' ? v : JSON.stringify(v));
const Q = 'tdjamaat-quran-v1';

describe('two devices of one person', () => {
    beforeEach(() => { phone.clear(); laptop.clear(); db.rows.clear(); db.n = 0; db.tooBig = ''; });
    it('nothing changed asks only for the dates', async () => {
        await on(phone, () => { put('tdjamaat-city', 'osh'); put(Q, { size: 2, marks: [] }); });
        expect(await on(phone)).toEqual(['dates']);
        expect(await on(phone)).toEqual(['dates']);
    });
    it('the setting changed last wins on both and they stop sending', async () => {
        await on(phone, () => { put('tdjamaat-city', 'osh'); put(Q, { size: 2, marks: [] }); });
        await on(laptop);
        expect(laptop.get('tdjamaat-city')).toBe('osh');
        await on(phone, () => { put('tdjamaat-city', 'budapest'); put(Q, { size: 3, marks: [] }); });
        expect(await on(laptop)).toEqual(['dates', 'get city quran']);
        expect(laptop.get('tdjamaat-city')).toBe('budapest');
        expect(JSON.parse(laptop.get(Q)!).size).toBe(3);
        expect(await on(phone)).toEqual(['dates']);
        expect(await on(laptop)).toEqual(['dates']);
    });
    it('what was read on both is joined, not lost', async () => {
        const Z = 'tdjamaat-practice-v1';
        await on(phone, () => put(Z, { pages: { d: [1] }, tasbihat: {} }));
        await on(laptop, () => put(Z, { pages: { d: [2] }, tasbihat: {} }));
        await on(phone);
        expect(JSON.parse(phone.get(Z)!).pages).toEqual({ d: [1, 2] });
        expect(await on(laptop)).toEqual(['dates']);
    });
    it('a part that is too big does not hold back the rest', async () => {
        db.tooBig = 'ink';
        await on(phone, () => { put('tdjamaat-city', 'osh'); put('tdjamaat-ink-v1', { a: { pages: 1, strokes: [], at: 1 } }); });
        expect([...db.rows.keys()]).toEqual(['city']);
        expect(await on(phone)).toEqual(['dates']);
    });
});
