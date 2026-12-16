// The jamaat members' Tahajjud rounds in the database
// (supabase/tahajjud-rounds-2026-12.sql), for the captains' and the admin's
// board. A member's own device stays the source: it sends its rounds when they
// change; nothing is sent for anyone outside the jamaat.
import { supabase } from '../lib/supabase';
import { isMissingSchema } from './dataService';
import type { TahajjudStore } from '../utils/tahajjud';
import { ruleOf } from '../utils/tahajjud';

export interface RoundRow { memberId: string; start: string; nights: string[] }

const addDays = (k: string, n: number) => { const [y, m, d] = k.split('-').map(Number); const x = new Date(y, m - 1, d + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };

/** Send a member's rounds (the last few): the nights within each. */
export const pushRounds = async (memberId: string, s: TahajjudStore): Promise<void> => {
    const rows = s.rounds.slice(-3).map(r => ({ member_id: memberId, start: r.start, nights: s.nights.filter(n => n >= r.start && n < addDays(r.start, ruleOf(r.start).span)) }));
    if (!rows.length) return;
    const { error } = await supabase.from('tahajjud_rounds').upsert(rows, { onConflict: 'member_id,start' });
    if (error && !isMissingSchema(error)) throw error;
};

/** Every member's rounds that began on these days (null: the table is not there yet). */
export const fetchRounds = async (since: string): Promise<RoundRow[] | null> => {
    const { data, error } = await supabase.from('tahajjud_rounds').select('member_id, start, nights').gte('start', since).limit(5000);
    if (error) { if (isMissingSchema(error)) return null; throw error; }
    return ((data ?? []) as Array<{ member_id: string; start: string; nights: string[] | null }>).map(r => ({ memberId: r.member_id, start: r.start, nights: r.nights ?? [] }));
};
