// Whose personal data this device holds. Zikr counts, the calendar, the
// Quran place, the chosen "self", cached results, chat read-marks and form
// drafts live in the browser. When another account signs in on the same
// device, none of the previous person's things may show or be merged into
// the new account: the device forgets them first, then the new account's own
// copy comes from the cloud. Signing out forgets them too. What stays is the
// device's own settings (theme, language, reciter, notifications, screen).
import { supabase } from '../lib/supabase';

const OWNER = 'tdjamaat-owner';
export const FORGET_EVENT = 'tdjamaat-forget';
const KEEP = new Set(['tdjamaat-device-id', 'tdjamaat-theme', 'tdjamaat-lang', 'tdjamaat-screen', 'tdjamaat-login-mode', 'tdjamaat-reciter-v1', 'tdjamaat-notify-v1', 'tdjamaat-quran-mode', OWNER,
    // How things are shown, not what one did: the reading settings stay
    // through signing out and in, so they are never set again.
    'tdjamaat-quran-view', 'tdjamaat-quran-tajweed', 'tdjamaat-quran-tajweed-off', 'tdjamaat-quran-translit', 'tdjamaat-cevsen-view',
    'tdjamaat-note-style', 'tdjamaat-notes-view', 'tdjamaat-cal-view']);
// Stores that hold settings beside personal things: only the settings stay.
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
// sessionStorage: the steps of a Google sign-in that is under way stay.
const KEEP_SESSION = new Set(['tdjamaat-after-login', 'tdjamaat-auth-return', 'tdjamaat-auth-error']);

const keys = (s: Storage) => { const out: string[] = []; for (let i = 0; i < s.length; i++) { const k = s.key(i); if (k) out.push(k); } return out; };

/** Forget everything personal on this device. */
export const forgetPersonal = () => {
    try { for (const k of keys(localStorage)) if (k.startsWith('tdjamaat') && !KEEP.has(k) && !keepFields(k)) localStorage.removeItem(k); } catch { /* storage blocked */ }
    try { for (const k of keys(sessionStorage)) if (k.startsWith('tdjamaat') && !KEEP_SESSION.has(k)) sessionStorage.removeItem(k); } catch { /* storage blocked */ }
    // What is kept in memory (chats, results, photos) is dropped with it.
    try { window.dispatchEvent(new Event(FORGET_EVENT)); } catch { /* not in a browser */ }
};

const owner = () => { try { return localStorage.getItem(OWNER); } catch { return null; } };
const setOwner = (id: string | null) => { try { if (id) localStorage.setItem(OWNER, id); else localStorage.removeItem(OWNER); } catch { /* storage blocked */ } };

/** The account now signed in. Returns true if another person's data was forgotten. */
export const claimDevice = (userId: string | null): boolean => {
    if (!userId) return false;
    const was = owner();
    if (was === userId) return false;
    // A first sign-in on a device used without an account keeps what was
    // counted before (it becomes this account's); another account's does not.
    if (was) forgetPersonal();
    setOwner(userId);
    return !!was;
};

/** The signed-in user's id from the saved session, read before the app draws. */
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

/** At start: the saved session decides; later, every sign-in and sign-out. */
export const watchDeviceOwner = () => {
    claimDevice(storedUserId());
    supabase.auth.onAuthStateChange((event, session) => {
        if (event === 'SIGNED_OUT') {
            forgetPersonal(); setOwner(null);
            // Some screens sign out without leaving the page: what they held in
            // memory (another person's chats, photos, results) goes with a fresh start.
            window.setTimeout(() => window.location.reload(), 50);
            return;
        }
        if (session?.user && claimDevice(session.user.id)) {
            // Something of another person may already be on screen: start clean.
            window.location.reload();
        }
    });
};
