import { supabase } from '../lib/supabase';

const OWNER = 'tdjamaat-owner';
export const FORGET_EVENT = 'tdjamaat-forget';
const KEEP = new Set(['tdjamaat-device-id', 'tdjamaat-theme', 'tdjamaat-lang', 'tdjamaat-screen', 'tdjamaat-login-mode', 'tdjamaat-reciter-v1', 'tdjamaat-notify-v1', 'tdjamaat-quran-mode', OWNER,
    'tdjamaat-quran-view', 'tdjamaat-quran-tajweed', 'tdjamaat-quran-tajweed-off', 'tdjamaat-quran-translit', 'tdjamaat-cevsen-view',
    'tdjamaat-note-style', 'tdjamaat-notes-view', 'tdjamaat-cal-view']);
const KEEP_FIELDS: Record<string, string[]> = {
    'tdjamaat-tasbihat-v1': ['size', 'meanings', 'script', 'lh', 'paper', 'width'],
    'tdjamaat-quran-v1': ['size', 'mode', 'flow']
};
const keepFields = (k: string) => {
    const fields = KEEP_FIELDS[k];
    if (!fields) return false;
    try {
        const v = JSON.parse(localStorage.getItem(k) ?? 'null') as Record<string, unknown> | null;
        const kept = Object.fromEntries(Object.entries(v ?? {}).filter(([f]) => fields.includes(f)));
        if (Object.keys(kept).length) { localStorage.setItem(k, JSON.stringify(kept)); return true; }
    } catch { /* not readable: forgotten */ }
    return false;
};
const KEEP_SESSION = new Set(['tdjamaat-after-login', 'tdjamaat-auth-return', 'tdjamaat-auth-error']);

const keys = (s: Storage) => { const out: string[] = []; for (let i = 0; i < s.length; i++) { const k = s.key(i); if (k) out.push(k); } return out; };

export const forgetPersonal = () => {
    try { for (const k of keys(localStorage)) if (k.startsWith('tdjamaat') && !KEEP.has(k) && !keepFields(k)) localStorage.removeItem(k); } catch { /* storage blocked */ }
    try { for (const k of keys(sessionStorage)) if (k.startsWith('tdjamaat') && !KEEP_SESSION.has(k)) sessionStorage.removeItem(k); } catch { /* storage blocked */ }
    try { window.dispatchEvent(new Event(FORGET_EVENT)); } catch { /* not in a browser */ }
};

const owner = () => { try { return localStorage.getItem(OWNER); } catch { return null; } };
const setOwner = (id: string | null) => { try { if (id) localStorage.setItem(OWNER, id); else localStorage.removeItem(OWNER); } catch { /* storage blocked */ } };

export const claimDevice = (userId: string | null): boolean => {
    if (!userId) return false;
    const was = owner();
    if (was === userId) return false;
    if (was) forgetPersonal();
    setOwner(userId);
    return !!was;
};

const storedUserId = (): string | null => {
    try {
        for (const k of keys(localStorage)) {
            if (!/^sb-.*-auth-token$/.test(k)) continue;
            const v = JSON.parse(localStorage.getItem(k) ?? 'null');
            const id = v?.user?.id ?? v?.currentSession?.user?.id;
            if (typeof id === 'string') return id;
        }
    } catch { /* unreadable: nothing to claim */ }
    return null;
};

export const watchDeviceOwner = () => {
    claimDevice(storedUserId());
    supabase.auth.onAuthStateChange((event, session) => {
        if (event === 'SIGNED_OUT') {
            forgetPersonal(); setOwner(null);
            window.setTimeout(() => window.location.reload(), 50);
            return;
        }
        if (session?.user && claimDevice(session.user.id)) {
            window.location.reload();
        }
    });
};
