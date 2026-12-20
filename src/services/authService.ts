import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { saveBeforeLeaving } from './beforeSignOut';
import { t } from '../i18n';

// Leaders and the admin never see or type an email — the app builds a fixed,
// non-deliverable email internally just because Supabase Auth requires one.
// What actually gates access is the password + the RLS policies in
// supabase/private-site-2026-11.sql, which read the role from app_metadata
// (only the server key can set it; user_metadata can be edited by the user
// themselves, so it is never trusted for access).
const EMAIL_DOMAIN = 'tdjamaat.internal';

export type SessionRole = 'admin' | 'leader' | 'inspector' | 'admin2';

/** Either admin account: the main one, or the second (the jamaat's main person), who has everything too. */
export const isAdminRole = (role: string | null | undefined): boolean => role === 'admin' || role === 'admin2';

export interface AuthUser {
    role: SessionRole;
    houseId: string | null;
    /** A captain signed in with their own account (the roster names them the
     *  house's captain), not with the house's shared login. */
    person?: boolean;
}

/* ── the captain as a person (supabase/captain-person-2026-12.sql) ──────────
   A personal account whose member the roster names as a house's captain has
   the captain's rights for that house. Asked once per session (and kept for
   it, so the app opens at once next time), then asked again quietly. */
const CAPTAIN_KEY = 'tdjamaat-captain-v1';
export const CAPTAIN_EVENT = 'tdjamaat-captain';
/** Said by the member link once a Google account is tied to its member. */
export const LINKED_EVENT = 'tdjamaat-linked';
type CaptainCache = { uid: string; v: AuthUser | null };
const cachedCaptain = (uid: string): AuthUser | null | undefined => {
    try { const c = JSON.parse(sessionStorage.getItem(CAPTAIN_KEY) ?? 'null') as CaptainCache | null; return c && c.uid === uid ? c.v : undefined; } catch { return undefined; }
};
const askCaptain = async (uid: string, retry = true): Promise<AuthUser | null> => {
    const { data, error } = await supabase.rpc('my_captain');
    // Before the file has run (or offline): a personal account, as before.
    const row = error ? null : (data as { house_id?: string } | null);
    const v: AuthUser | null = row?.house_id ? { role: 'leader', houseId: row.house_id, person: true } : null;
    // Only a "yes" is kept: a "no" is asked again at every start, so a captain
    // named in the roster (or whose account was just tied to it) is one at once.
    try { if (v) sessionStorage.setItem(CAPTAIN_KEY, JSON.stringify({ uid, v } satisfies CaptainCache)); else sessionStorage.removeItem(CAPTAIN_KEY); } catch { /* not critical */ }
    // Not answered (a token still being renewed just after signing in): once more shortly.
    if (error && retry) window.setTimeout(() => { void askCaptain(uid, false).then(w => { if (w) window.dispatchEvent(new Event(CAPTAIN_EVENT)); }).catch(() => undefined); }, 3000);
    return v;
};
/** The captain's rights of a personal account, if it has them: from this
 *  session's memory at once (asked again behind), or asked now. */
const personCaptain = async (uid: string): Promise<AuthUser | null> => {
    const known = cachedCaptain(uid);
    if (known !== undefined) {
        void askCaptain(uid).then(v => { if (JSON.stringify(v) !== JSON.stringify(known)) window.dispatchEvent(new Event(CAPTAIN_EVENT)); }).catch(() => undefined);
        return known;
    }
    return askCaptain(uid).catch(() => null);
};
/** Who this session is: a staff login, a captain by their own account, or nobody special. */
export const resolveAuthUser = async (session: Session | null): Promise<AuthUser | null> =>
    getAuthUserFromSession(session) ?? (session?.user ? personCaptain(session.user.id) : null);

export const signInAsHouse = async (houseSlug: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
        email: `${houseSlug}@${EMAIL_DOMAIN}`,
        password
    });
    if (error) throw error;
    return data;
};

// The Тазалык inspector: one account whose only job is rating the houses.
export const signInAsInspector = async (password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email: `inspector@${EMAIL_DOMAIN}`, password });
    if (error) throw error;
    return data;
};

// The admin tab opens either admin account; the password decides which.
// The second one (admin2) is shown as "Админ" too, sees everything and
// writes in the chats and news, but changes no results or settings.
export const signInAsAdmin = async (password: string) => {
    const first = await supabase.auth.signInWithPassword({ email: `admin@${EMAIL_DOMAIN}`, password });
    if (!first.error) return first.data;
    if (!/invalid login credentials/i.test(first.error.message)) throw first.error;
    const second = await supabase.auth.signInWithPassword({ email: `admin2@${EMAIL_DOMAIN}`, password });
    if (second.error) throw first.error;
    return second.data;
};

/** A staff sign-in by email or by a short login: an email as typed; else
 *  "admin" (either admin account, by the password), "icl", "baike" (or the older
 *  "sheikh"), or a
 *  house's name or slug (its captain). `houses` maps names to slugs. */
export const signInStaff = async (login: string, password: string, houses: Array<{ slug: string; name: string }>) => {
    // Daniel's title is Байке: "baike" / "байке" is the same login as the older "sheikh".
    const typed = login.trim();
    const raw = /^(baike|байке|bayke)$/i.test(typed.replace(/\s+/g, '')) ? 'sheikh' : typed;
    if (raw.includes('@')) {
        const { data, error } = await supabase.auth.signInWithPassword({ email: raw.toLowerCase(), password });
        if (error) throw error;
        return data;
    }
    try {
        return await signInShort(raw, password, houses);
    } catch (first) {
        // The account's email may have been changed to a real one: the database
        // tells us the current address, but only for the right password
        // (supabase/login-2026-12.sql).
        // (A house's name in Cyrillic makes no valid address at all: the same way round.)
        if (!(first instanceof Error) || !/invalid login credentials|invalid format|validate email|email address/i.test(first.message)) throw first;
        const { data: email, error } = await supabase.rpc('staff_email', { p_login: raw, p_password: password });
        if (error) { if (/too many/i.test(error.message)) throw Object.assign(new Error('too many'), { status: 429 }); throw first; }
        if (typeof email !== 'string' || !email) throw /invalid login credentials/i.test(first.message) ? first : Object.assign(new Error('Invalid login credentials'), { status: 400 });
        const again = await supabase.auth.signInWithPassword({ email, password });
        if (again.error) throw again.error;
        return again.data;
    }
};

const signInShort = async (raw: string, password: string, houses: Array<{ slug: string; name: string }>) => {
    const k = raw.toLowerCase().replace(/\s+/g, '');
    if (['admin', 'админ'].includes(k)) return signInAsAdmin(password);
    if (['icl', 'cl', 'inspector', 'тазалык'].includes(k)) return signInAsInspector(password);
    if (['sheikh', 'шейх', 'admin2'].includes(k)) {
        const { data, error } = await supabase.auth.signInWithPassword({ email: `admin2@${EMAIL_DOMAIN}`, password });
        if (error) throw error;
        return data;
    }
    const house = houses.find(h => h.slug.toLowerCase() === k || h.name.toLowerCase().replace(/\s+/g, '') === k);
    return signInAsHouse(house ? house.slug : k, password);
};

/* ── Anyone: an account by email and password (besides Google) ──────────── */

/** Creates an account. Supabase mails a confirmation link; until it is
 *  opened the account cannot sign in (when "Confirm email" is on). */
export const signUpWithEmail = async (email: string, password: string, name: string) => {
    const { data, error } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(), password,
        options: { emailRedirectTo: `${window.location.origin}/#/today`, data: { display_name: name.trim().slice(0, 40) || undefined } }
    });
    if (error) throw error;
    // With "Confirm email" on, Supabase does not say an address is taken (so
    // nobody can probe who has an account): it answers with a user that has
    // no identities. That is someone who already has an account.
    if (data.user && !data.session && (data.user.identities?.length ?? 0) === 0) {
        throw Object.assign(new Error('User already registered'), { code: 'user_already_exists' });
    }
    // Already confirmed (email confirmation off): signed in at once.
    return { signedIn: !!data.session };
};

/** Sends the confirmation link again (it may have gone to spam or expired). */
export const resendConfirmation = async (email: string) => {
    const { error } = await supabase.auth.resend({ type: 'signup', email: email.trim().toLowerCase(), options: { emailRedirectTo: `${window.location.origin}/#/today` } });
    if (error) throw error;
};

export const signInWithEmail = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (error) throw error;
    return data;
};

/** Mails a link that opens the site to choose a new password. */
export const sendPasswordReset = async (email: string) => {
    try { localStorage.setItem('tdjamaat-reset-asked', String(Date.now())); } catch { /* not critical */ }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: `${window.location.origin}/?reset=1#/today` });
    if (error) throw error;
};

/** The name the app calls a personal account by (over the one Google gave). */
export const setDisplayName = async (name: string) => {
    const { error } = await supabase.auth.updateUser({ data: { display_name: name.trim().slice(0, 40) } });
    if (error) throw error;
};

export const setNewPassword = async (password: string) => {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
};

/** Whether the signed-in account still uses the site's own address (not a real inbox). */
export const usesInternalEmail = (email: string | null | undefined) => !!email && email.endsWith(`@${EMAIL_DOMAIN}`);

/** Links a real email (and optionally a new password) to the signed-in account.
 *  Supabase mails a link to the new address; once opened, that address signs in. */
export const linkOwnEmail = async (email: string, password?: string) => {
    const clean = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean)) throw new Error('email');
    const { error } = await supabase.auth.updateUser({ email: clean, ...(password ? { password } : {}) }, { emailRedirectTo: `${window.location.origin}/` });
    if (error) throw error;
};

// Call right before any write. getSession() refreshes an expired access
// token when it can; if the session is gone entirely (logged out in
// another tab, refresh token revoked), fail with a clear message instead of
// letting the write bounce off RLS with a cryptic error.
export const requireActiveSession = async () => {
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session) {
        throw new Error(t('Кирүү мөөнөтү бүттү. Чыгып, кайра кириңиз.'));
    }
    return data.session;
};

export const signOut = async () => {
    await saveBeforeLeaving();
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
};

type RoleMeta = { role?: SessionRole; house_id?: string };
const hasRole = (m: RoleMeta | undefined) => m?.role === 'admin' || m?.role === 'leader' || m?.role === 'inspector' || m?.role === 'admin2';

// app_metadata is what the database trusts. Accounts created before it was
// filled in only have user_metadata; the database then lets them see nothing
// until their session is refreshed (see getInitialAuthUser), so using it here
// only decides what the interface shows, never what anyone may read or write.
export const getAuthUserFromSession = (session: Session | null): AuthUser | null => {
    if (!session?.user) return null;
    const app = session.user.app_metadata as RoleMeta | undefined;
    // The old place for the role (user_metadata) is trusted only for the site's
    // own accounts: anyone can write their own user_metadata (a Google sign-in).
    const internal = (session.user.email ?? '').endsWith(`@${EMAIL_DOMAIN}`);
    const meta = hasRole(app) ? app! : internal ? (session.user.user_metadata as RoleMeta | undefined) : undefined;
    if (!meta || !hasRole(meta)) return null;
    return { role: meta.role!, houseId: meta.house_id ?? null };
};

export const getInitialAuthUser = async (): Promise<AuthUser | null> => {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    let session = data.session;
    // A session from before the role moved to app_metadata: refresh once so
    // the token carries it (otherwise the database shows this captain nothing).
    if (session && (session.user.email ?? '').endsWith(`@${EMAIL_DOMAIN}`) && !hasRole(session.user.app_metadata as RoleMeta) && hasRole(session.user.user_metadata as RoleMeta)) {
        const refreshed = await supabase.auth.refreshSession();
        if (!refreshed.error && refreshed.data.session) session = refreshed.data.session;
    }
    return resolveAuthUser(session);
};

// Returns an unsubscribe function — call it in a useEffect cleanup.
export const subscribeToAuthChanges = (callback: (user: AuthUser | null) => void) => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
        // Staff at once; a person's captaincy after asking (never blocking the event).
        const staff = getAuthUserFromSession(session);
        if (staff || !session?.user) { callback(staff); return; }
        void resolveAuthUser(session).then(callback).catch(() => callback(null));
    });
    // The roster may have changed (a new captain): answer again.
    const again = () => { void supabase.auth.getSession().then(({ data: d }) => resolveAuthUser(d.session)).then(callback).catch(() => undefined); };
    window.addEventListener(CAPTAIN_EVENT, again);
    // A captain's own Google account is tied to their roster entry a moment
    // after signing in: what was asked before that ("not a captain") is
    // forgotten and asked again, so they open as the captain at once.
    const linked = () => { try { sessionStorage.removeItem(CAPTAIN_KEY); } catch { /* not critical */ } again(); };
    window.addEventListener(LINKED_EVENT, linked);
    return () => { data.subscription.unsubscribe(); window.removeEventListener(CAPTAIN_EVENT, again); window.removeEventListener(LINKED_EVENT, linked); };
};

/** The main admin hands a house to its new captain (supabase/people-2026-12.sql):
 *  a new password, the house's own login address back, every device signed out. */
export const handOverHouse = async (houseId: string, password: string): Promise<string> => {
    const { data, error } = await supabase.rpc('hand_over_house', { p_house: houseId, p_password: password });
    if (error) throw error;
    return String(data ?? '');
};
