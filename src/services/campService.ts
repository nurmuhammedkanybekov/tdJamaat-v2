// The camp challenge in the database (supabase/camp-2026-12.sql).
//
// Requests are kept few: the current camp and one's own place in it are read
// once and kept on the phone; the board is one request; what the app counts
// by itself (Quran pages, Jawshan parts, salawat) waits in a queue on the
// phone and goes up in one request a little after the last change.
import { supabase } from '../lib/supabase';
import type { BoardRow, Camp, CampKind } from '../utils/camp';
import { CAMP_KINDS, normalizePoints, phaseOf } from '../utils/camp';
import { personName } from '../utils/personName';

const CAMP_KEY = 'tdjamaat-camp-v1';
const QUEUE_KEY = 'tdjamaat-camp-queue-v1';
export const CAMP_EVENT = 'tdjamaat-camp';

export type MyStatus = 'in' | 'asked' | 'no' | 'out';
interface Kept { at: number; camp: Camp | null; uid: string | null; status: MyStatus }

const read = <T>(k: string): T | null => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') as T | null; } catch { return null; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* not critical */ } };
const tell = () => window.dispatchEvent(new Event(CAMP_EVENT));

type CampRow = { id: string; name: string; first_day: string; last_day: string; starts_at: string; closed_at: string | null; points: unknown; created_at?: string };
const toCamp = (r: CampRow): Camp => ({ id: r.id, name: r.name, firstDay: r.first_day, lastDay: r.last_day, startsAt: r.starts_at, closedAt: r.closed_at, points: normalizePoints(r.points) });

/** What this phone last knew: the camp (the latest not long over) and one's place in it. */
export const keptCamp = (): Kept | null => read<Kept>(CAMP_KEY);

/** The current camp and one's own place in it, from the database (kept for
 *  10 minutes unless `fresh`). Null camp: there is none, or the tables are
 *  not there yet. */
export const loadCamp = async (fresh = false): Promise<Kept> => {
    const kept = keptCamp();
    const { data: s } = await supabase.auth.getSession();
    const uid = s.session?.user.id ?? null;
    // Not signed in: there is nothing the database would show (and no request).
    if (!uid) return { at: Date.now(), camp: null, uid: null, status: 'out' };
    if (!fresh && kept && kept.uid === uid && Date.now() - kept.at < 10 * 60000) return kept;
    const since = new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10);
    // The latest camps, in a fixed order (two with the same first day must
    // never swap places after one is edited).
    const { data, error } = await supabase.from('camps').select('*').gte('last_day', since)
        .order('first_day', { ascending: false }).order('created_at', { ascending: true }).limit(5);
    if (error) return kept ?? { at: Date.now(), camp: null, uid, status: 'out' };
    let rows = (data ?? []) as CampRow[];
    if (rows.length > 1) {
        // More than one: the one this person is in (the admin: the one most
        // people are in) comes first; the database shows each only their own rows.
        const { data: ppl } = await supabase.from('camp_people').select('camp_id, status').in('camp_id', rows.map(r => r.id));
        const score = new Map<string, number>();
        for (const r of (ppl ?? []) as Array<{ camp_id: string; status: string }>) if (r.status !== 'no') score.set(r.camp_id, (score.get(r.camp_id) ?? 0) + 1);
        rows = [...rows].sort((a, b) => (score.get(b.id) ?? 0) - (score.get(a.id) ?? 0));
    }
    const camp = rows[0] ? toCamp(rows[0]) : null;
    let status: MyStatus = 'out';
    if (camp && uid) {
        // camp_me: one's place, a second login of someone already in counted as in
        // (supabase/one-person-2026-12.sql); without it, one's own row.
        const viaRpc = await supabase.rpc('camp_me', { p_camp: camp.id });
        if (!viaRpc.error && typeof viaRpc.data === 'string') status = viaRpc.data as MyStatus;
        else {
            const { data: me, error: meError } = await supabase.from('camp_people').select('status').eq('camp_id', camp.id).eq('user_id', uid).maybeSingle();
            // Not known (offline, a token being renewed): never taken as "not registered".
            if (meError) return kept && kept.uid === uid ? kept : { at: 0, camp, uid, status: 'out' };
            status = (me?.status as MyStatus | undefined) ?? 'out';
        }
    }
    const next: Kept = { at: Date.now(), camp, uid, status };
    write(CAMP_KEY, next);
    tell();
    return next;
};

/** Join: a member of the jamaat is in at once, anyone else asks the admin. */
export const joinCamp = async (campId: string, name: string): Promise<MyStatus> => {
    const { data: s } = await supabase.auth.getSession();
    const uid = s.session?.user.id;
    if (!uid) throw new Error('not signed in');
    const { data, error } = await supabase.from('camp_people').insert({ camp_id: campId, user_id: uid, name: name.trim().slice(0, 60) || '—' }).select('status').single();
    if (error && error.code !== '23505') throw error;
    await loadCamp(true);
    return ((data?.status as MyStatus | undefined) ?? keptCamp()?.status ?? 'asked');
};

/** Withdraw (before the camp starts, or while still asking). */
export const leaveCamp = async (campId: string) => {
    const { data: s } = await supabase.auth.getSession();
    const uid = s.session?.user.id;
    if (!uid) return;
    const { error } = await supabase.from('camp_people').delete().eq('camp_id', campId).eq('user_id', uid);
    if (error) throw error;
    await loadCamp(true);
};
/** The admin takes someone out of the camp. */
export const removeFromCamp = async (campId: string, userId: string) => {
    const { error } = await supabase.from('camp_people').delete().eq('camp_id', campId).eq('user_id', userId);
    if (error) throw error;
};

type BoardDb = { user_id: string; member_id?: string | null; name: string; house_name: string | null; guest: boolean; totals: Record<string, number> | null; last_at: string | null };
export const fetchBoard = async (campId: string): Promise<BoardRow[]> => {
    const { data, error } = await supabase.rpc('camp_board', { p_camp: campId });
    if (error) throw error;
    return ((data ?? []) as BoardDb[]).map(r => ({
        userId: r.user_id, memberId: r.member_id ?? null, name: personName(r.name), house: personName(r.house_name), guest: !!r.guest, lastAt: r.last_at,
        totals: Object.fromEntries(CAMP_KINDS.map(k => [k, Number(r.totals?.[k] ?? 0)]).filter(([, n]) => (n as number) > 0))
    }));
};

export interface LogEntry { id: number; kind: CampKind; amount: number; source: 'app' | 'hand' | 'staff'; note: string | null; at: string }
/** One person's entries, newest first (their own, or for the admin and their captain). */
export const fetchLog = async (campId: string, userId: string): Promise<LogEntry[]> => {
    // All of the person's logins together (supabase/one-person-2026-12.sql).
    const viaRpc = await supabase.rpc('camp_person_log', { p_camp: campId, p_user: userId });
    if (!viaRpc.error) return (viaRpc.data ?? []) as LogEntry[];
    const { data, error } = await supabase.from('camp_log').select('id, kind, amount, source, note, at').eq('camp_id', campId).eq('user_id', userId).order('at', { ascending: false }).limit(300);
    if (error) throw error;
    return (data ?? []) as LogEntry[];
};

/** Adds an amount (negative: takes back) for oneself, or as a correction for someone else. */
export const addEntry = async (campId: string, userId: string, kind: CampKind, amount: number, note?: string) => {
    const { error } = await supabase.from('camp_log').insert({ camp_id: campId, user_id: userId, kind, amount: Math.round(amount), source: 'hand', note: note?.trim() || null });
    if (error) throw error;
    tell();
};

// ---------------------------------------------------------------- the admin
export interface Request { userId: string; name: string; email: string; askedAt: string }
export const fetchRequests = async (campId: string): Promise<Request[]> => {
    const { data, error } = await supabase.rpc('camp_requests', { p_camp: campId });
    if (error) return [];
    return ((data ?? []) as Array<{ user_id: string; name: string; email: string; asked_at: string }>).map(r => ({ userId: r.user_id, name: personName(r.name), email: r.email, askedAt: r.asked_at }));
};
export const decide = async (campId: string, userId: string, status: 'in' | 'no') => {
    const { error } = await supabase.from('camp_people').update({ status }).eq('camp_id', campId).eq('user_id', userId);
    if (error) throw error;
};
/** The camp day by day: what everyone did each day (Budapest days). */
export type DayRow = { day: string; kind: CampKind; amount: number };
export const fetchDays = async (campId: string): Promise<DayRow[]> => {
    const { data, error } = await supabase.rpc('camp_days', { p_camp: campId });
    if (error || !Array.isArray(data)) return [];
    return (data as Array<{ day: string; kind: CampKind; amount: number }>).map(r => ({ day: String(r.day).slice(0, 10), kind: r.kind, amount: Number(r.amount) || 0 }));
};
export const updateCamp = async (campId: string, patch: Partial<{ starts_at: string; closed_at: string | null; points: unknown; name: string }>) => {
    const { error } = await supabase.from('camps').update(patch).eq('id', campId);
    if (error) throw error;
    await loadCamp(true);
};

// ---------------------------------------------------------------- what the app counts
// The Quran reader, the Jawshan and the dhikr counter say what was done
// (window event 'tdjamaat-did'); while the camp counts and one is in it, the
// amounts wait here and go up together.
type Pending = { kind: CampKind; amount: number };
let timer = 0;
const queue = (): Pending[] => read<Pending[]>(QUEUE_KEY) ?? [];

export const flushCamp = async () => {
    window.clearTimeout(timer);
    let kept = keptCamp();
    const items = queue();
    if (!items.length || !kept?.camp || !kept.uid) return;
    // Registered on another device or with another login meanwhile: ask once more.
    if (kept.status !== 'in' && Date.now() - kept.at > 60000) kept = await loadCamp(true).catch(() => kept);
    if (!kept?.camp || !kept.uid || kept.status !== 'in') { write(QUEUE_KEY, []); return; }
    const campId = kept.camp.id, uid = kept.uid;
    // Summed per kind: one row each, in one request.
    const sums = new Map<CampKind, number>();
    for (const i of items) sums.set(i.kind, (sums.get(i.kind) ?? 0) + i.amount);
    const rows = [...sums].filter(([, n]) => n !== 0).map(([kind, amount]) => ({ camp_id: campId, user_id: uid, kind, amount, source: 'app' }));
    write(QUEUE_KEY, []);
    if (!rows.length) return;
    const { error } = await supabase.from('camp_log').insert(rows);
    // One kind over its daily limit fails the whole request: the others go up on their own.
    if (error && rows.length > 1 && /daily limit|too much/i.test(error.message)) {
        const each = await Promise.all(rows.map(r => supabase.from('camp_log').insert(r)));
        // Only what failed for another reason (offline) waits for the next try.
        const again = rows.filter((_, i) => each[i].error && !/daily limit|too much|not counting|not in this camp/i.test(each[i].error!.message));
        if (again.length) write(QUEUE_KEY, [...queue(), ...again.map(r => ({ kind: r.kind, amount: r.amount }))]);
        if (each.some(e => !e.error)) tell();
        return;
    }
    if (error) {
        // Not counting any more (or offline): keep it for the next try only if offline.
        if (!/not counting|not in this camp|daily limit|too much/i.test(error.message)) write(QUEUE_KEY, [...queue(), ...items]);
        return;
    }
    tell();
};

/** Called for each thing done in the app. Counted only while the camp is on. */
export const campDid = (kind: CampKind, amount: number, days?: Record<string, number>) => {
    const kept = keptCamp();
    // Marked for a day before the camp (or after it): not the camp's.
    if (days && kept?.camp) { const { firstDay, lastDay } = kept.camp; amount = Object.entries(days).reduce((s, [d, n]) => (d >= firstDay && d <= lastDay ? s + n : s), 0); }
    // While the camp counts. The place is checked again when the queue goes up,
    // so a stale "not in" on this device never loses what was done.
    if (!amount || !kept?.camp || !kept.uid || kept.status === 'no' || phaseOf(kept.camp) !== 'on') return;
    write(QUEUE_KEY, [...queue(), { kind, amount }]);
    window.clearTimeout(timer);
    timer = window.setTimeout(() => { void flushCamp(); }, 15000);
};
