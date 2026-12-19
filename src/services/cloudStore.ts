// A personal Google account keeps the app's own data (zikr, tasbihat, Quran
// pages and bookmarks, city) in user_store, so it is the same on every device.
// See supabase/accounts-2026-11.sql.
//
// Sending: what this device has, when it changed. Receiving: when another
// device saved something newer than this one last saw, the two copies are
// merged (src/utils/cloudMerge.ts) before anything is sent back.
import { supabase } from '../lib/supabase';
import { isMissingSchema } from './dataService';
import { CLOUD_KEYS, MERGE } from '../utils/cloudMerge';
import type { CloudKey } from '../utils/cloudMerge';

const LOCAL: Record<CloudKey, string> = {
    zikr: 'tdjamaat-zikr-v1',
    practice: 'tdjamaat-practice-v1',
    quran: 'tdjamaat-quran-v1',
    tasbihat: 'tdjamaat-tasbihat-v1',
    city: 'tdjamaat-city',
    calendar: 'tdjamaat-calendar-v1',
    prefs: 'tdjamaat-prefs-v1',
    ink: 'tdjamaat-ink-v1'
};
// The city is kept as a bare id, everything else as JSON.
const RAW = new Set<CloudKey>(['city']);

const readLocal = (k: CloudKey): unknown => {
    try {
        const v = localStorage.getItem(LOCAL[k]);
        if (v == null) return null;
        return RAW.has(k) ? v : JSON.parse(v);
    } catch { return null; }
};
const writeLocal = (k: CloudKey, v: unknown) => {
    try { localStorage.setItem(LOCAL[k], RAW.has(k) ? String(v) : JSON.stringify(v)); } catch { /* storage blocked */ }
};

// What this device last sent and saw, per key.
const STATE_KEY = 'tdjamaat-cloud-v1';
interface State { user: string; seen: Partial<Record<CloudKey, string>>; sent: Partial<Record<CloudKey, string>>; at: string | null; adopted?: boolean }
const loadState = (user: string): State => {
    try {
        const s = JSON.parse(localStorage.getItem(STATE_KEY) ?? 'null') as State | null;
        if (s && s.user === user) return s;
    } catch { /* start over */ }
    return { user, seen: {}, sent: {}, at: null };
};
const saveState = (s: State) => { try { localStorage.setItem(STATE_KEY, JSON.stringify(s)); } catch { /* not critical */ } };
export const forgetCloud = () => { try { localStorage.removeItem(STATE_KEY); } catch { /* not critical */ } };

// ---------------------------------------------------------------- status
export type CloudStatus = { state: 'idle' | 'saving' | 'saved' | 'offline' | 'off'; at: string | null };
let status: CloudStatus = { state: 'idle', at: null };
const listeners = new Set<() => void>();
const setStatus = (s: CloudStatus) => { status = s; listeners.forEach(f => f()); };
export const cloudStatus = () => status;
export const onCloudStatus = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };


let running: Promise<void> | null = null;
/** Accounts whose earlier data was already asked for in this visit. */
const adoptTried = new Set<string>();

/** Keys added later go on their own: the database may not take them yet
 *  (their SQL has not run), and then they are not asked again this session. */
const LATER: CloudKey[] = ['prefs', 'ink'];
const refused = new Set<CloudKey>();
/** Asked for while a round was already reading: one more round right after it. */
let again: Promise<void> | null = null;

/** One round: receive what is newer, merge, send what changed. Asked for while a
 *  round runs, it answers with a round that starts after it (so a change made
 *  meanwhile is never taken as sent). */
export const syncCloud = (): Promise<void> => {
    if (running) return (again ??= running.then(() => { again = null; return syncCloud(); }));
    running = (async () => {
        const { data: auth } = await supabase.auth.getSession();
        const user = auth.session?.user;
        if (!user) { setStatus({ state: 'idle', at: null }); return; }
        const state = loadState(user.id);
        setStatus({ state: 'saving', at: state.at });
        const { data, error } = await supabase.from('user_store').select('key, value, updated_at');
        if (error) {
            if (isMissingSchema(error)) setStatus({ state: 'off', at: null });
            else { console.warn('[tdJamaat] cloud:', error.message); setStatus({ state: 'offline', at: state.at }); }
            return;
        }
        const saved = new Map((data ?? []).map(r => [r.key as CloudKey, r as { value: unknown; updated_at: string }]));
        const rows: Array<{ key: CloudKey; value: unknown }> = [];
        let changedHere = false;
        // Once per account: what the same person saved under another login
        // (signed in with Google before, with a password now, or the other way
        // round) is merged in, so nothing they counted is left behind.
        if (!state.adopted && !adoptTried.has(user.id)) {
            adoptTried.add(user.id);
            const { data: earlier, error: adoptError } = await supabase.rpc('my_earlier_store');
            if (!adoptError) {
                for (const r of (earlier ?? []) as Array<{ key: string; value: unknown }>) {
                    const k = r.key as CloudKey;
                    if (!CLOUD_KEYS.includes(k) || r.value == null) continue;
                    const local = readLocal(k);
                    const next = local == null ? r.value : MERGE[k](local, r.value);
                    if (JSON.stringify(next) !== JSON.stringify(local)) { writeLocal(k, next); changedHere = true; }
                }
                state.adopted = true;
            }
        }
        for (const k of CLOUD_KEYS) {
            const local = readLocal(k);
            const remote = saved.get(k);
            let next = local;
            if (remote && remote.updated_at !== state.seen[k]) {
                next = local == null ? remote.value : MERGE[k](local, remote.value);
                // Taken as it was saved: nothing to send back.
                if (local == null) state.sent[k] = JSON.stringify(next);
                if (JSON.stringify(next) !== JSON.stringify(local)) { writeLocal(k, next); changedHere = true; }
                state.seen[k] = remote.updated_at;
            }
            if (next == null) continue;
            const text = JSON.stringify(next);
            if (text !== state.sent[k] || !remote) rows.push({ key: k, value: next });
            state.sent[k] = text;
        }
        // The keys added later go one by one: a database without one of them
        // (supabase/prefs-2026-12.sql, notes-ink-2026-12.sql not run) must not
        // hold back the rest.
        const extra = rows.filter(r => LATER.includes(r.key));
        rows.splice(0, rows.length, ...rows.filter(r => !LATER.includes(r.key)));
        for (const one of extra) {
            if (refused.has(one.key)) { delete state.sent[one.key]; continue; }
            const { data: b2, error: e2 } = await supabase.from('user_store').upsert([one], { onConflict: 'user_id,key' }).select('key, updated_at');
            if (e2) { delete state.sent[one.key]; if (e2.code === '23514') refused.add(one.key); }
            else for (const r of b2 ?? []) state.seen[r.key as CloudKey] = r.updated_at as string;
        }
        if (rows.length) {
            const { data: back, error: sendError } = await supabase.from('user_store').upsert(rows, { onConflict: 'user_id,key' }).select('key, updated_at');
            if (sendError) {
                for (const r of rows) delete state.sent[r.key];
                saveState(state);
                console.warn('[tdJamaat] cloud send:', sendError.message);
                setStatus({ state: 'offline', at: state.at });
                return;
            }
            for (const r of back ?? []) state.seen[r.key as CloudKey] = r.updated_at as string;
        }
        state.at = new Date().toISOString();
        saveState(state);
        setStatus({ state: 'saved', at: state.at });
        if (changedHere) {
            window.dispatchEvent(new Event('tdjamaat-practice'));
            window.dispatchEvent(new Event('tdjamaat-cloud'));
            window.dispatchEvent(new Event('tdjamaat-ink'));
        }
    })().catch(e => { console.warn('[tdJamaat] cloud:', e); setStatus({ state: 'offline', at: status.at }); }).finally(() => { running = null; });
    return running;
};

/** Delete this Google account and what it saved; this device keeps its own copy. */
export const deleteMyAccount = async () => {
    const { error } = await supabase.rpc('delete_my_account');
    if (error) throw error;
    forgetCloud();
    try { localStorage.removeItem('tdjamaat-member-v1'); localStorage.removeItem('tdjamaat-member-owner'); } catch { /* not critical */ }
    await supabase.auth.signOut().catch(() => undefined);
};
