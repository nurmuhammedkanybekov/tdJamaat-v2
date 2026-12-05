// Private messages between two accounts (supabase/polls-dm-2026-11.sql).
// The database decides who may write to whom (dm_people) and lets only the
// two people read a conversation.
import { baikeName } from '../utils/personName';
import { noColumn } from './noColumn';
import { supabase } from '../lib/supabase';
import { liveWatch, type LiveEvent } from './live';
import { isMissingSchema } from './dataService';
import { selectWithEdits } from './editMessage';
import { personName } from '../utils/personName';

export interface DmPerson { userId: string; name: string; houseName: string | null; role: 'member' | 'leader' | 'inspector' | 'admin2' | 'admin' }
export interface Dm { id: number; sender: string; recipient: string; body: string; createdAt: string; readAt: string | null; editedAt: string | null; replyTo: number | null; /** One emoji per person (supabase/dm-reactions-2026-12.sql). */ reactions: Array<{ who: string; emoji: string }> }

type DmRow = { id: number; sender: string; recipient: string; body: string; created_at: string; read_at: string | null; edited_at?: string | null; reply_to?: number | null; reacts?: Record<string, string> | null };
const toDm = (r: DmRow): Dm =>
    ({ id: r.id, sender: r.sender, recipient: r.recipient, body: r.body, createdAt: r.created_at, readAt: r.read_at, editedAt: r.edited_at ?? null, replyTo: r.reply_to ?? null, reactions: Object.entries(r.reacts ?? {}).map(([who, emoji]) => ({ who, emoji: String(emoji) })) });
let hasReacts: boolean | null = null;
const DM_COLS = (edits: boolean) => `id, sender, recipient, body, created_at, read_at${edits ? ', edited_at, reply_to' : ''}${hasReacts !== false ? ', reacts' : ''}`;
/** Reads once with the reactions column and, where the SQL has not run, without it. */
const withReacts = async <T extends { error: { code?: string; message?: string } | null }>(run: () => PromiseLike<T>): Promise<T> => {
    const res = await run();
    if (res.error && hasReacts !== false && noColumn(res.error, 'reacts')) { hasReacts = false; return run(); }
    if (!res.error && hasReacts === null) hasReacts = true;
    return res;
};
/** Whether reactions can be set here (the SQL has run). */
export const dmReactsReady = () => hasReacts === true;
export const reactDm = async (id: number, emoji: string | null) => {
    const { error } = await supabase.rpc('react_dm', { m: id, e: emoji });
    if (error) throw error;
};

/** Whom this account may write to (null: not set up yet). */
export const fetchDmPeople = async (): Promise<DmPerson[] | null> => {
    const { data, error } = await supabase.rpc('dm_people');
    if (error) { if (isMissingSchema(error) || /dm_people|function/i.test(error.message)) return null; throw error; }
    const seen = new Set<string>();
    return ((data ?? []) as Array<{ user_id: string; name: string; house_name: string | null; role: DmPerson['role'] }>)
        .filter(r => !seen.has(r.user_id) && seen.add(r.user_id))
        .map(r => ({ userId: r.user_id, name: personName(r.name), houseName: r.house_name, role: r.role }));
};

/** The latest messages of every conversation of this account, newest first. */
export const fetchDms = async (limit = 300): Promise<Dm[] | null> => {
    const { data, error } = await withReacts(() => selectWithEdits(e => supabase.from('direct_messages').select(DM_COLS(e)).order('created_at', { ascending: false }).limit(limit)));
    if (error) { if (isMissingSchema(error)) return null; throw error; }
    return ((data ?? []) as unknown as DmRow[]).map(toDm);
};

/** One conversation, oldest first. */
export const fetchThread = async (me: string, peer: string, limit = 100): Promise<Dm[] | null> => {
    const { data, error } = await withReacts(() => selectWithEdits(e => supabase.from('direct_messages').select(DM_COLS(e))
        .or(`and(sender.eq.${me},recipient.eq.${peer}),and(sender.eq.${peer},recipient.eq.${me})`)
        .order('created_at', { ascending: false }).limit(limit)));
    if (error) { if (isMissingSchema(error)) return null; throw error; }
    return ((data ?? []) as unknown as DmRow[]).map(toDm).reverse();
};

export const sendDm = async (recipient: string, body: string, replyTo: number | null = null) => {
    const { error } = await supabase.from('direct_messages').insert({ recipient, body, ...(replyTo ? { reply_to: replyTo } : {}) });
    if (error) throw error;
};
export const deleteDm = async (id: number) => {
    const { error } = await supabase.from('direct_messages').delete().eq('id', id);
    if (error) throw error;
};
export const markDmRead = async (peer: string) => { await supabase.rpc('mark_dm_read', { peer }); window.dispatchEvent(new Event('tdjamaat-dm-read')); };

export const countDmUnread = async (me: string): Promise<number> => {
    const { count, error } = await supabase.from('direct_messages').select('id', { count: 'exact', head: true }).eq('recipient', me).is('read_at', null);
    return error ? 0 : count ?? 0;
};

/** Calls `onChange` when a message to or from `me` comes or goes (without
 *  `me`: any the account may see). Returns the way to stop. */
// One live channel per account on this phone, shared by everything that
// shows letters (the letters screen, the chats list, the unread badge). Until
// the account is known nothing is heard live: an unfiltered channel would
// carry every letter's change to every phone.
const dmHub = new Map<string, { subs: Set<(events: LiveEvent[]) => void>; stop: () => void }>();
/** `onChange` gets the burst's events (empty: look again). */
export const watchDms = (onChange: (events: LiveEvent[]) => void, me?: string | null): (() => void) => {
    if (!me) return liveWatch('dm-wait', null, () => onChange([]));
    let hub = dmHub.get(me);
    if (!hub) {
        const subs = new Set<(events: LiveEvent[]) => void>();
        const stop = liveWatch('dm', (ch, fire) => ch
            .on('postgres_changes', { event: '*', schema: 'public', table: 'direct_messages', filter: `recipient=eq.${me}` }, fire)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'direct_messages', filter: `sender=eq.${me}` }, fire)
            // Realtime cannot filter deletes: a letter taken back is heard unfiltered (the reload sees only mine).
            .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'direct_messages' }, fire), events => { for (const f of [...subs]) f(events); });
        hub = { subs, stop };
        dmHub.set(me, hub);
    }
    const h = hub;
    h.subs.add(onChange);
    return () => {
        h.subs.delete(onChange);
        if (!h.subs.size) { h.stop(); if (dmHub.get(me) === h) dmHub.delete(me); }
    };
};

/** How a person is named in a list. */
export const personLine = (p: DmPerson | undefined, labels: { captain: string; admin: string; sheikh: string }) =>
    !p ? '' : p.role === 'admin2' ? baikeName(p.name, labels.sheikh) : p.role === 'admin' ? labels.admin : p.role === 'inspector' ? 'icl' : p.role === 'leader' ? `${labels.captain}${p.houseName ? ` · ${p.houseName}` : ''}` : p.houseName ?? '';
