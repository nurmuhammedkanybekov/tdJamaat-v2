import { describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ rows: [] as Array<{ id: number; user_id: string; kind: string; amount: number; source: string; note: null; at: string }>, rpc: true, asked: 0 }));

vi.mock('../lib/supabase', () => {
    const newest = () => [...db.rows].sort((a, b) => b.id - a.id);
    const select = () => {
        let users: string[] = [], before = Infinity;
        const q = {
            eq: () => q, order: () => q,
            in: (_: string, u: string[]) => { users = u; return q; },
            lt: (_: string, n: number) => { before = n; return q; },
            limit: async (n: number) => { db.asked++; return { data: newest().filter(r => users.includes(r.user_id) && r.id < before).slice(0, n), error: null }; }
        };
        return q;
    };
    return { supabase: { from: () => ({ select }), rpc: async () => (db.rpc ? { data: newest().slice(0, 300), error: null } : { data: null, error: { message: 'no function', code: 'PGRST202' } }) } };
});

import { fetchLog } from './campService';

const fill = (n: number) => { db.rows = Array.from({ length: n }, (_, i) => ({ id: i + 1, user_id: 'u', kind: 'salawat', amount: 1, source: 'app', note: null, at: '2026-12-20T10:00:00Z' })); db.asked = 0; };

describe('a long history', () => {
    it('comes whole, newest first and without doubles', async () => {
        for (const rpc of [true, false]) for (const n of [0, 5, 300, 1250]) {
            db.rpc = rpc; fill(n);
            const log = await fetchLog('c', 'u');
            expect(log.map(e => e.id)).toEqual(Array.from({ length: n }, (_, i) => n - i));
        }
    });
    it('asks only once when there is little', async () => {
        db.rpc = true; fill(20);
        await fetchLog('c', 'u');
        expect(db.asked).toBe(0);
    });
});
