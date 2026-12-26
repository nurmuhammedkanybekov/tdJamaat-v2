import { supabase } from '../lib/supabase';
import type { BoardRow, Camp, CampKind } from '../utils/camp';
import { CAMP_KINDS, endsAt, normalizePoints, phaseOf } from '../utils/camp';
import { APP_REF, fixNote, inParts, type HistoryEntry, type LogEntry } from '../utils/campLog';
import { personName } from '../utils/personName';

const CAMP_KEY = 'tdjamaat-camp-v1';
const QUEUE_KEY = 'tdjamaat-camp-queue-v1';
export const CAMP_EVENT = 'tdjamaat-camp';

export type MyStatus = 'in' | 'asked' | 'no' | 'out';
interface Kept { at: number; camp: Camp | null; uid: string | null; status: MyStatus }

const read = <T>(k: string): T | null => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') as T | null; } catch { return null; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const tell = () => window.dispatchEvent(new Event(CAMP_EVENT));

type CampRow = { id: string; name: string; first_day: string; last_day: string; starts_at: string; closed_at: string | null; points: unknown; created_at?: string };
const toCamp = (r: CampRow): Camp => ({ id: r.id, name: r.name, firstDay: r.first_day, lastDay: r.last_day, startsAt: r.starts_at, closedAt: r.closed_at, points: normalizePoints(r.points) });

const onLastDay = (c: Camp | null) => !!c && phaseOf(c) === 'on' && endsAt(c).getTime() - Date.now() < 864e5;

export const keptCamp = (): Kept | null => read<Kept>(CAMP_KEY);

const statusIn = async (campId: string, uid: string): Promise<MyStatus | null> => {
    const viaRpc = await supabase.rpc('camp_me', { p_camp: campId });
    if (!viaRpc.error && typeof viaRpc.data === 'string') return viaRpc.data as MyStatus;
    const { data, error } = await supabase.from('camp_people').select('status').eq('camp_id', campId).eq('user_id', uid).maybeSingle();
    return error ? null : (data?.status as MyStatus | undefined) ?? 'out';
};

const MIN = 60000;
/** How long the kept answer is good enough. A finished camp hardly changes, a last day does. */
const goodFor = (c: Camp | null) => (!c || phaseOf(c) === 'over' ? 6 * 60 * MIN : phaseOf(c) !== 'on' ? 60 * MIN : onLastDay(c) ? 3 * MIN : 10 * MIN);

/** The camp row alone, for a page that is already open: has it ended, has its time moved. */
export const peekCamp = async (kept: Kept): Promise<Kept> => {
    if (!kept.camp) return kept;
    const { data, error } = await supabase.from('camps').select('*').eq('id', kept.camp.id).maybeSingle();
    if (error || !data) return kept;
    const next: Kept = { ...kept, at: Date.now(), camp: toCamp(data as CampRow) };
    if (keptCamp()?.camp?.id === kept.camp.id) { write(CAMP_KEY, next); tell(); }
    return next;
};

let loading: Promise<Kept> | null = null;
/** Several parts of the page ask at the same moment, one question answers them all. */
export const loadCamp = (fresh = false): Promise<Kept> => {
    if (loading && !fresh) return loading;
    const p = loadCampNow(fresh).finally(() => { if (loading === p) loading = null; });
    loading = p;
    return p;
};
const loadCampNow = async (fresh: boolean): Promise<Kept> => {
    const kept = keptCamp();
    const { data: s } = await supabase.auth.getSession();
    const uid = s.session?.user.id ?? null;
    if (!uid) return { at: Date.now(), camp: null, uid: null, status: 'out' };
    if (!fresh && kept && kept.uid === uid && Date.now() - kept.at < goodFor(kept.camp)) return kept;
    const since = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10);
    const { data, error } = await supabase.from('camps').select('*').gte('last_day', since)
        .order('first_day', { ascending: false }).order('created_at', { ascending: true }).limit(8);
    if (error) return kept ?? { at: Date.now(), camp: null, uid, status: 'out' };
    let rows = (data ?? []) as CampRow[];
    if (rows.length > 1) {
        const { data: ppl } = await supabase.from('camp_people').select('camp_id, status').in('camp_id', rows.map(r => r.id));
        const score = new Map<string, number>();
        for (const r of (ppl ?? []) as Array<{ camp_id: string; status: string }>) if (r.status !== 'no') score.set(r.camp_id, (score.get(r.camp_id) ?? 0) + 1);
        const over = (r: CampRow) => (phaseOf(toCamp(r)) === 'over' ? 1 : 0);
        rows = [...rows].sort((a, b) => over(a) - over(b) || (score.get(b.id) ?? 0) - (score.get(a.id) ?? 0));
    }
    const camp = rows[0] ? toCamp(rows[0]) : null;
    let status: MyStatus = 'out';
    if (camp && uid) {
        const s = await statusIn(camp.id, uid);
        if (!s) return kept && kept.uid === uid ? kept : { at: 0, camp, uid, status: 'out' };
        status = s;
    }
    const next: Kept = { at: Date.now(), camp, uid, status };
    write(CAMP_KEY, next);
    tell();
    return next;
};

export const loadOneCamp = async (id: string): Promise<Kept | null> => {
    const { data: s } = await supabase.auth.getSession();
    const uid = s.session?.user.id ?? null;
    if (!uid) return null;
    const { data, error } = await supabase.from('camps').select('*').eq('id', id).maybeSingle();
    if (error || !data) return null;
    return { at: Date.now(), camp: toCamp(data as CampRow), uid, status: await statusIn(id, uid) ?? 'out' };
};

export const fetchPast = async (): Promise<Camp[]> => {
    const { data, error } = await supabase.from('camps').select('*').order('last_day', { ascending: false }).limit(20);
    if (error) throw error;
    const over = ((data ?? []) as CampRow[]).map(toCamp).filter(c => phaseOf(c) === 'over');
    if (!over.length) return [];
    const { data: ppl } = await supabase.from('camp_people').select('camp_id, status').in('camp_id', over.map(c => c.id));
    const mine = new Set(((ppl ?? []) as Array<{ camp_id: string; status: string }>).filter(p => p.status === 'in').map(p => p.camp_id));
    const kept = keptCamp();
    if (kept?.camp && kept.status === 'in') mine.add(kept.camp.id);
    return over.filter(c => mine.has(c.id));
};

export const joinCamp = async (campId: string, name: string): Promise<MyStatus> => {
    const { data: s } = await supabase.auth.getSession();
    const uid = s.session?.user.id;
    if (!uid) throw new Error('not signed in');
    const { data, error } = await supabase.from('camp_people').insert({ camp_id: campId, user_id: uid, name: name.trim().slice(0, 60) || '—' }).select('status').single();
    if (error && error.code !== '23505') throw error;
    await loadCamp(true);
    return ((data?.status as MyStatus | undefined) ?? keptCamp()?.status ?? 'asked');
};

export const leaveCamp = async (campId: string) => {
    const { data: s } = await supabase.auth.getSession();
    const uid = s.session?.user.id;
    if (!uid) return;
    const { error } = await supabase.from('camp_people').delete().eq('camp_id', campId).eq('user_id', uid);
    if (error) throw error;
    await loadCamp(true);
};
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

const PAGE = 300;
export const fetchLog = async (campId: string, userId: string): Promise<LogEntry[]> => {
    const viaRpc = await supabase.rpc('camp_person_log', { p_camp: campId, p_user: userId });
    const first = !viaRpc.error && Array.isArray(viaRpc.data) ? viaRpc.data as LogEntry[] : null;
    if (first && first.length < PAGE) return first;
    const all = new Map<number, LogEntry>((first ?? []).map(e => [e.id, e]));
    const users = [userId];
    let before = Number.MAX_SAFE_INTEGER;
    if (first) before = Math.min(...first.map(e => e.id));
    for (let i = 0; i < 40; i++) {
        const { data, error } = await supabase.from('camp_log').select('id, kind, amount, source, note, at').eq('camp_id', campId).in('user_id', users).lt('id', before).order('id', { ascending: false }).limit(PAGE);
        if (error) { if (all.size) break; throw error; }
        const list = (data ?? []) as LogEntry[];
        for (const e of list) all.set(e.id, e);
        if (list.length < PAGE) break;
        before = list[list.length - 1].id;
    }
    return [...all.values()].sort((a, b) => b.id - a.id);
};

export const addEntry = async (campId: string, userId: string, kind: CampKind, amount: number, note?: string) => {
    const { error } = await supabase.from('camp_log').insert({ camp_id: campId, user_id: userId, kind, amount: Math.round(amount), source: 'hand', note: note?.trim().slice(0, 200) || null });
    if (error) throw error;
    tell();
};

export const editEntry = async (campId: string, userId: string, e: Pick<HistoryEntry, 'id' | 'kind' | 'now'>, amount: number, kind: CampKind = e.kind, why = '') => {
    const row = (k: CampKind, n: number, note: string | null) => ({ camp_id: campId, user_id: userId, kind: k, amount: Math.round(n), source: 'hand', note });
    const rows = kind === e.kind ? [row(kind, amount - e.now, fixNote(e.id, why))] : [row(e.kind, -e.now, fixNote(e.id, why)), row(kind, amount, why.trim().slice(0, 200) || null)];
    const real = rows.filter(r => r.amount !== 0);
    if (!real.length) return;
    const { error } = await supabase.from('camp_log').insert(real);
    if (error) throw error;
    tell();
};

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

type Pending = { kind: CampKind; amount: number; uid?: string; camp?: string };
type Sending = { ref: string; uid: string; camp: string; rows: Array<{ note: string; kind: CampKind; amount: number }> };
const SEND_KEY = 'tdjamaat-camp-sending-v1';
const HOLD_KEY = 'tdjamaat-camp-hold-v1';
const HOLD_MS = 30 * 60000;
let timer = 0;
let busy = false;
const queue = (): Pending[] => { const q = read<Pending[]>(QUEUE_KEY); return Array.isArray(q) ? q : []; };
const requeue = (list: Pending[]) => { if (list.length) write(QUEUE_KEY, [...list, ...queue()]); };

const CLOSED = /not counting|not in this camp|no such camp/i;

const sendWaiting = async (s: Sending): Promise<boolean> => {
    const row = (r: Sending['rows'][number]) => ({ camp_id: s.camp, user_id: s.uid, kind: r.kind, amount: r.amount, source: 'app', note: r.note });
    const { error } = await supabase.from('camp_log').insert(s.rows.map(row));
    if (!error) { write(SEND_KEY, null); return true; }
    if (CLOSED.test(error.message)) { write(SEND_KEY, null); return false; }
    if (!error.code) return false;
    let left = s.rows, sent = false;
    for (const r of s.rows) {
        const one = s.rows.length > 1 ? (await supabase.from('camp_log').insert(row(r))).error : error;
        if (one && !one.code) return sent;
        left = left.filter(x => x !== r);
        write(SEND_KEY, left.length ? { ...s, rows: left } : null);
        if (!one) { sent = true; continue; }
        if (CLOSED.test(one.message)) continue;
        write(HOLD_KEY, { ...(read<Record<string, number>>(HOLD_KEY) ?? {}), [r.kind]: Date.now() + HOLD_MS });
        requeue([{ kind: r.kind, amount: r.amount, uid: s.uid, camp: s.camp }]);
    }
    return sent;
};

const flushNow = async () => {
    let kept = keptCamp();
    let waiting = read<Sending>(SEND_KEY);
    if ((!queue().length && !waiting) || !kept?.camp || !kept.uid) return;
    if (kept.status !== 'in' && Date.now() - kept.at > 60000) kept = await loadCamp(true).catch(() => kept);
    if (!kept?.camp || !kept.uid) return;
    if (kept.status !== 'in') { if (kept.at) { write(QUEUE_KEY, []); write(SEND_KEY, null); } return; }
    const camp = kept.camp.id, uid = kept.uid;
    let sent = false;
    if (waiting && (waiting.uid !== uid || waiting.camp !== camp)) { write(SEND_KEY, null); waiting = null; }
    if (waiting) {
        const { data, error } = await supabase.from('camp_log').select('note').eq('camp_id', camp).eq('user_id', uid).in('note', waiting.rows.map(r => r.note));
        if (error) return;
        const there = new Set(((data ?? []) as Array<{ note: string }>).map(r => r.note));
        const rows = waiting.rows.filter(r => !there.has(r.note));
        write(SEND_KEY, rows.length ? { ...waiting, rows } : null);
        if (rows.length) sent = await sendWaiting({ ...waiting, rows });
        if (read<Sending>(SEND_KEY)) { if (sent) tell(); return; }
    }
    const hold = read<Record<string, number>>(HOLD_KEY) ?? {};
    const items = queue().filter(i => (!i.uid || i.uid === uid) && (!i.camp || i.camp === camp) && CAMP_KINDS.includes(i.kind));
    const wait = items.filter(i => (hold[i.kind] ?? 0) > Date.now()), ready = items.filter(i => !wait.includes(i));
    const sums = new Map<CampKind, number>();
    for (const i of ready) sums.set(i.kind, (sums.get(i.kind) ?? 0) + i.amount);
    const ref = `${APP_REF}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    const rows = [...sums].flatMap(([kind, n]) => inParts(kind, n).map(amount => ({ kind, amount }))).map((r, i) => ({ ...r, note: `${ref}.${i}` }));
    if (rows.length) write(SEND_KEY, { ref, uid, camp, rows } satisfies Sending);
    write(QUEUE_KEY, wait);
    if (rows.length) sent = await sendWaiting({ ref, uid, camp, rows }) || sent;
    if (sent) tell();
};

export const flushCamp = async () => {
    window.clearTimeout(timer);
    if (busy) return;
    busy = true;
    try {
        if (typeof navigator !== 'undefined' && navigator.locks) await navigator.locks.request('tdjamaat-camp-flush', { ifAvailable: true }, async lock => { if (lock) await flushNow(); });
        else await flushNow();
    } finally { busy = false; }
};

export const waitingCamp = (): Array<{ kind: CampKind; amount: number }> => {
    const uid = keptCamp()?.uid;
    const sums = new Map<CampKind, number>();
    for (const i of [...queue(), ...(read<Sending>(SEND_KEY)?.rows ?? []) as Pending[]]) if (!i.uid || i.uid === uid) sums.set(i.kind, (sums.get(i.kind) ?? 0) + i.amount);
    return [...sums].filter(([, n]) => n > 0).map(([kind, amount]) => ({ kind, amount }));
};

export const campDid = (kind: CampKind, amount: number, days?: Record<string, number>) => {
    const kept = keptCamp();
    if (days && kept?.camp) { const { firstDay, lastDay } = kept.camp; amount = Object.entries(days).reduce((s, [d, n]) => (d >= firstDay && d <= lastDay ? s + n : s), 0); }
    if (!amount || !kept?.camp || !kept.uid || kept.status === 'no' || phaseOf(kept.camp) !== 'on') return;
    write(QUEUE_KEY, [...queue(), { kind, amount, uid: kept.uid, camp: kept.camp.id }]);
    window.clearTimeout(timer);
    timer = window.setTimeout(() => { void flushCamp(); }, endsAt(kept.camp).getTime() - Date.now() < 60000 ? 500 : 15000);
};
