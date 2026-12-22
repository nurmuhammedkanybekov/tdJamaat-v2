import { beforeEach, describe, expect, it, vi } from 'vitest';

type Row = { camp_id: string; user_id: string; kind: string; amount: number; source: string; note: string };
const server = vi.hoisted(() => ({ rows: [] as Row[], cap: {} as Record<string, number>, mode: 'ok' as 'ok' | 'offline' | 'lost' | 'closed', calls: 0 }));

vi.mock('../lib/supabase', () => {
    const insert = async (body: Row | Row[]) => {
        server.calls++;
        const list = Array.isArray(body) ? body : [body];
        if (server.mode === 'offline') return { error: { message: 'TypeError: Failed to fetch', details: '', hint: '', code: '' } };
        if (server.mode === 'closed') return { error: { message: 'the camp is not counting now', code: 'P0001' } };
        const had = { ...Object.fromEntries(Object.keys(server.cap).map(k => [k, server.rows.filter(r => r.kind === k).reduce((s, r) => s + r.amount, 0)])) } as Record<string, number>;
        for (const r of list) { had[r.kind] = (had[r.kind] ?? 0) + r.amount; if (had[r.kind] > (server.cap[r.kind] ?? Infinity)) return { error: { message: 'daily limit', code: 'P0001' } }; }
        server.rows.push(...list);
        return { error: server.mode === 'lost' ? { message: 'Load failed', code: '' } : null };
    };
    const select = () => {
        const q = { eq: () => q, in: async (_: string, notes: string[]) => (server.mode === 'offline' ? { data: null, error: { message: 'Failed to fetch', code: '' } } : { data: server.rows.filter(r => notes.includes(r.note)), error: null }) };
        return q;
    };
    return { supabase: { from: () => ({ insert, select }), auth: { getSession: async () => ({ data: { session: null } }) }, rpc: async () => ({ data: null, error: null }) } };
});

const box = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => { box.set(k, v); }, removeItem: (k: string) => { box.delete(k); } });
vi.stubGlobal('window', { setTimeout: () => 0, clearTimeout: () => undefined, dispatchEvent: () => true });

import { campDid, flushCamp, waitingCamp } from './campService';

const total = (k: string) => server.rows.filter(r => r.kind === k).reduce((s, r) => s + r.amount, 0);
const day = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

describe('sending what was read in the app', () => {
    beforeEach(() => {
        box.clear(); server.rows = []; server.cap = {}; server.mode = 'ok'; server.calls = 0;
        box.set('tdjamaat-camp-v1', JSON.stringify({ at: Date.now(), uid: 'u', status: 'in', camp: { id: 'c', name: 'C', firstDay: day(-2), lastDay: day(2), startsAt: new Date(Date.now() - 864e5).toISOString(), closedAt: null, points: {} } }));
    });
    it('sends the sum and empties the queue', async () => {
        campDid('cevsen', 3); campDid('cevsen', 4); campDid('salawat', 100);
        await flushCamp();
        expect([total('cevsen'), total('salawat'), waitingCamp()]).toEqual([7, 100, []]);
    });
    it('keeps what the server refuses for the day and still sends the rest', async () => {
        server.cap = { cevsen: 202 };
        campDid('cevsen', 100); await flushCamp();
        campDid('cevsen', 150); campDid('quran', 5); await flushCamp();
        expect([total('cevsen'), total('quran')]).toEqual([100, 5]);
        expect(waitingCamp()).toEqual([{ kind: 'cevsen', amount: 150 }]);
        const calls = server.calls;
        await flushCamp();
        expect(server.calls).toBe(calls);
        server.cap = {}; box.delete('tdjamaat-camp-hold-v1');
        await flushCamp();
        expect([total('cevsen'), waitingCamp()]).toEqual([250, []]);
    });
    it('sends later what was read offline', async () => {
        server.mode = 'offline';
        campDid('quran', 5); await flushCamp(); campDid('quran', 2); await flushCamp();
        expect(waitingCamp()).toEqual([{ kind: 'quran', amount: 7 }]);
        server.mode = 'ok';
        await flushCamp();
        expect([total('quran'), waitingCamp()]).toEqual([7, []]);
    });
    it('does not send twice when only the answer was lost', async () => {
        server.mode = 'lost';
        campDid('quran', 5); await flushCamp();
        server.mode = 'ok';
        await flushCamp();
        expect([total('quran'), waitingCamp()]).toEqual([5, []]);
    });
    it('drops what comes after the end', async () => {
        server.mode = 'closed';
        campDid('quran', 5); await flushCamp();
        expect([total('quran'), waitingCamp()]).toEqual([0, []]);
    });
    it('sends a very large amount in parts', async () => {
        campDid('cevsen', 450); await flushCamp();
        expect(server.rows.map(r => r.amount)).toEqual([200, 200, 50]);
    });
    it('leaves another account alone', async () => {
        box.set('tdjamaat-camp-queue-v1', JSON.stringify([{ kind: 'quran', amount: 9, uid: 'other', camp: 'c' }]));
        await flushCamp();
        expect(total('quran')).toBe(0);
    });
});
