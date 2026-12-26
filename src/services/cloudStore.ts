import { supabase } from '../lib/supabase';
import { isMissingSchema } from './dataService';
import { CLOUD_KEYS, MERGE } from '../utils/cloudMerge';
import type { CloudKey } from '../utils/cloudMerge';
import { markOf } from '../utils/sameJson';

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
const RAW = new Set<CloudKey>(['city']);

const readLocal = (k: CloudKey): unknown => {
    try {
        const v = localStorage.getItem(LOCAL[k]);
        if (v == null) return null;
        return RAW.has(k) ? v : JSON.parse(v);
    } catch { return null; }
};
const writeLocal = (k: CloudKey, v: unknown) => {
    try { localStorage.setItem(LOCAL[k], RAW.has(k) ? String(v) : JSON.stringify(v)); } catch {}
};

const STATE_KEY = 'tdjamaat-cloud-v1';
interface State { user: string; seen: Partial<Record<CloudKey, string>>; sent: Partial<Record<CloudKey, string>>; at: string | null; adopted?: boolean }
const loadState = (user: string): State => {
    try {
        const s = JSON.parse(localStorage.getItem(STATE_KEY) ?? 'null') as State | null;
        if (s && s.user === user) return s;
    } catch {}
    return { user, seen: {}, sent: {}, at: null };
};
const saveState = (s: State) => { try { localStorage.setItem(STATE_KEY, JSON.stringify(s)); } catch {} };
export const forgetCloud = () => { try { localStorage.removeItem(STATE_KEY); } catch {} };

export type CloudStatus = { state: 'idle' | 'saving' | 'saved' | 'offline' | 'off'; at: string | null };
let status: CloudStatus = { state: 'idle', at: null };
const listeners = new Set<() => void>();
const setStatus = (s: CloudStatus) => { status = s; listeners.forEach(f => f()); };
export const cloudStatus = () => status;
export const onCloudStatus = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };

let running: Promise<void> | null = null;
const adoptTried = new Set<string>();

/** What the database would not take (too big, or a key it does not know). Tried again when it changes. */
const refused = new Map<CloudKey, string>();
let again: Promise<void> | null = null;

export const syncCloud = (): Promise<void> => {
    if (running) return (again ??= running.then(() => { again = null; return syncCloud(); }));
    running = (async () => {
        const { data: auth } = await supabase.auth.getSession();
        const user = auth.session?.user;
        if (!user) { setStatus({ state: 'idle', at: null }); return; }
        const state = loadState(user.id);
        setStatus({ state: 'saving', at: state.at });
        // Only the dates first. The data itself is asked for when another device has changed it.
        const { data, error } = await supabase.from('user_store').select('key, updated_at');
        if (error) {
            if (isMissingSchema(error)) setStatus({ state: 'off', at: null });
            else { console.warn('[tdJamaat] cloud:', error.message); setStatus({ state: 'offline', at: state.at }); }
            return;
        }
        const saved = new Map((data ?? []).map(r => [r.key as CloudKey, { updated_at: r.updated_at as string, value: undefined as unknown }]));
        const newer = [...saved].filter(([k, r]) => CLOUD_KEYS.includes(k) && (r.updated_at !== state.seen[k] || readLocal(k) == null)).map(([k]) => k);
        if (newer.length) {
            const { data: full, error: fullError } = await supabase.from('user_store').select('key, value, updated_at').in('key', newer);
            if (fullError) { console.warn('[tdJamaat] cloud:', fullError.message); setStatus({ state: 'offline', at: state.at }); return; }
            for (const r of full ?? []) saved.set(r.key as CloudKey, { value: r.value, updated_at: r.updated_at as string });
        }
        const rows: Array<{ key: CloudKey; value: unknown }> = [];
        let changedHere = false;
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
            if (remote && remote.value !== undefined && remote.value !== null) {
                // Nothing changed here since the last time, so where the two differ the other device is the newer one.
                const quiet = local != null && markOf(local) === state.sent[k];
                next = local == null ? remote.value : quiet ? MERGE[k](remote.value, local) : MERGE[k](local, remote.value);
                // what the cloud already holds need not be sent back to it
                state.sent[k] = markOf(remote.value);
                if (JSON.stringify(next) !== JSON.stringify(local)) { writeLocal(k, next); changedHere = true; }
                state.seen[k] = remote.updated_at;
            }
            if (next == null) continue;
            const mark = markOf(next);
            if ((mark !== state.sent[k] || !remote) && refused.get(k) !== mark) rows.push({ key: k, value: next });
        }
        const send = (part: typeof rows) => supabase.from('user_store').upsert(part, { onConflict: 'user_id,key' }).select('key, updated_at');
        const took = (part: typeof rows, back: Array<{ key: string; updated_at: string }> | null) => {
            for (const r of part) state.sent[r.key] = markOf(r.value);
            for (const r of back ?? []) state.seen[r.key as CloudKey] = r.updated_at;
        };
        if (rows.length) {
            const { data: back, error: sendError } = await send(rows);
            let bad: { message: string } | null = null;
            if (!sendError) took(rows, back);
            else if (sendError.code !== '23514') bad = sendError;
            // One part the database will not take must not hold back the others.
            else for (const one of rows) {
                const { data: b2, error: e2 } = await send([one]);
                if (!e2) took([one], b2);
                else if (e2.code === '23514') refused.set(one.key, markOf(one.value));
                else bad = e2;
            }
            if (bad) {
                saveState(state);
                console.warn('[tdJamaat] cloud send:', bad.message);
                setStatus({ state: 'offline', at: state.at });
                return;
            }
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

export const deleteMyAccount = async () => {
    const { error } = await supabase.rpc('delete_my_account');
    if (error) throw error;
    forgetCloud();
    try { localStorage.removeItem('tdjamaat-member-v1'); localStorage.removeItem('tdjamaat-member-owner'); } catch {}
    await supabase.auth.signOut().catch(() => undefined);
};
