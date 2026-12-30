import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { saveBeforeLeaving } from './beforeSignOut';
import { t } from '../i18n';

const EMAIL_DOMAIN = 'tdjamaat.internal';

export type SessionRole = 'admin' | 'leader' | 'inspector' | 'admin2';

export const isAdminRole = (role: string | null | undefined): boolean => role === 'admin' || role === 'admin2';

export interface AuthUser {
    role: SessionRole;
    houseId: string | null;
    person?: boolean;
}

const CAPTAIN_KEY = 'tdjamaat-captain-v1';
export const CAPTAIN_EVENT = 'tdjamaat-captain';
export const LINKED_EVENT = 'tdjamaat-linked';
type CaptainCache = { uid: string; v: AuthUser | null; at: number };
/** The answer is good for half an hour. The sign-in library reports a sign-in at every return to the app, and each one used to ask again. */
const CAPTAIN_FRESH = 30 * 60000;
const cachedCaptain = (uid: string): CaptainCache | undefined => {
    try { const c = JSON.parse(sessionStorage.getItem(CAPTAIN_KEY) ?? 'null') as CaptainCache | null; return c && c.uid === uid ? { ...c, at: c.at ?? 0 } : undefined; } catch { return undefined; }
};
const asking = new Map<string, Promise<AuthUser | null>>();
const askCaptain = (uid: string, retry = true): Promise<AuthUser | null> => {
    const now = asking.get(uid);
    if (now) return now;
    const p = askCaptainNow(uid, retry).finally(() => { asking.delete(uid); });
    asking.set(uid, p);
    return p;
};
const askCaptainNow = async (uid: string, retry: boolean): Promise<AuthUser | null> => {
    const { data, error } = await supabase.rpc('my_captain');
    const row = error ? null : (data as { house_id?: string } | null);
    const v: AuthUser | null = row?.house_id ? { role: 'leader', houseId: row.house_id, person: true } : null;
    try { if (!error) sessionStorage.setItem(CAPTAIN_KEY, JSON.stringify({ uid, v, at: Date.now() } satisfies CaptainCache)); else sessionStorage.removeItem(CAPTAIN_KEY); } catch {}
    if (error && retry) window.setTimeout(() => { void askCaptain(uid, false).then(w => { if (w) window.dispatchEvent(new Event(CAPTAIN_EVENT)); }).catch(() => undefined); }, 3000);
    return v;
};
const personCaptain = async (uid: string): Promise<AuthUser | null> => {
    const known = cachedCaptain(uid);
    if (known) {
        if (Date.now() - known.at > CAPTAIN_FRESH) void askCaptain(uid).then(v => { if (JSON.stringify(v) !== JSON.stringify(known.v)) window.dispatchEvent(new Event(CAPTAIN_EVENT)); }).catch(() => undefined);
        return known.v;
    }
    return askCaptain(uid).catch(() => null);
};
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

export const signInAsInspector = async (password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email: `inspector@${EMAIL_DOMAIN}`, password });
    if (error) throw error;
    return data;
};

export const signInAsAdmin = async (password: string) => {
    const first = await supabase.auth.signInWithPassword({ email: `admin@${EMAIL_DOMAIN}`, password });
    if (!first.error) return first.data;
    if (!/invalid login credentials/i.test(first.error.message)) throw first.error;
    const second = await supabase.auth.signInWithPassword({ email: `admin2@${EMAIL_DOMAIN}`, password });
    if (second.error) throw first.error;
    return second.data;
};

export const signInStaff = async (login: string, password: string, houses: Array<{ slug: string; name: string }>) => {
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

export const signUpWithEmail = async (email: string, password: string, name: string) => {
    const { data, error } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(), password,
        options: { emailRedirectTo: `${window.location.origin}/#/today`, data: { display_name: name.trim().slice(0, 40) || undefined } }
    });
    if (error) throw error;
    if (data.user && !data.session && (data.user.identities?.length ?? 0) === 0) {
        throw Object.assign(new Error('User already registered'), { code: 'user_already_exists' });
    }
    return { signedIn: !!data.session };
};

export const resendConfirmation = async (email: string) => {
    const { error } = await supabase.auth.resend({ type: 'signup', email: email.trim().toLowerCase(), options: { emailRedirectTo: `${window.location.origin}/#/today` } });
    if (error) throw error;
};

export const signInWithEmail = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (error) throw error;
    return data;
};

export const sendPasswordReset = async (email: string) => {
    try { localStorage.setItem('tdjamaat-reset-asked', String(Date.now())); } catch {}
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: `${window.location.origin}/?reset=1#/today` });
    if (error) throw error;
};

export const setDisplayName = async (name: string) => {
    const { error } = await supabase.auth.updateUser({ data: { display_name: name.trim().slice(0, 40) } });
    if (error) throw error;
};

export const MIN_PASSWORD = 8;

/** A new password ends every other sign-in of this account, so an old or stolen session does not live on. */
export const setNewPassword = async (password: string) => {
    if (password.length < MIN_PASSWORD) throw new Error(t('Сыр сөз кеминде 8 белги болсун'));
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
    await supabase.auth.signOut({ scope: 'others' }).catch(() => undefined);
};

export const usesInternalEmail = (email: string | null | undefined) => !!email && email.endsWith(`@${EMAIL_DOMAIN}`);

export const linkOwnEmail = async (email: string, password?: string) => {
    const clean = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean)) throw new Error('email');
    if (password && password.length < MIN_PASSWORD) throw new Error(t('Сыр сөз кеминде 8 белги болсун'));
    const { error } = await supabase.auth.updateUser({ email: clean, ...(password ? { password } : {}) }, { emailRedirectTo: `${window.location.origin}/` });
    if (error) throw error;
    if (password) await supabase.auth.signOut({ scope: 'others' }).catch(() => undefined);
};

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

export const getAuthUserFromSession = (session: Session | null): AuthUser | null => {
    if (!session?.user) return null;
    const app = session.user.app_metadata as RoleMeta | undefined;
    const internal = (session.user.email ?? '').endsWith(`@${EMAIL_DOMAIN}`);
    const meta = hasRole(app) ? app! : internal ? (session.user.user_metadata as RoleMeta | undefined) : undefined;
    if (!meta || !hasRole(meta)) return null;
    return { role: meta.role!, houseId: meta.house_id ?? null };
};

export const getInitialAuthUser = async (): Promise<AuthUser | null> => {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    let session = data.session;
    if (session && (session.user.email ?? '').endsWith(`@${EMAIL_DOMAIN}`) && !hasRole(session.user.app_metadata as RoleMeta) && hasRole(session.user.user_metadata as RoleMeta)) {
        const refreshed = await supabase.auth.refreshSession();
        if (!refreshed.error && refreshed.data.session) session = refreshed.data.session;
    }
    return resolveAuthUser(session);
};

export const subscribeToAuthChanges = (callback: (user: AuthUser | null) => void) => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
        const staff = getAuthUserFromSession(session);
        if (staff || !session?.user) { callback(staff); return; }
        void resolveAuthUser(session).then(callback).catch(() => callback(null));
    });
    const again = () => { void supabase.auth.getSession().then(({ data: d }) => resolveAuthUser(d.session)).then(callback).catch(() => undefined); };
    window.addEventListener(CAPTAIN_EVENT, again);
    const linked = () => { try { sessionStorage.removeItem(CAPTAIN_KEY); } catch {} again(); };
    window.addEventListener(LINKED_EVENT, linked);
    return () => { data.subscription.unsubscribe(); window.removeEventListener(CAPTAIN_EVENT, again); window.removeEventListener(LINKED_EVENT, linked); };
};

export const handOverHouse = async (houseId: string, password: string): Promise<string> => {
    const { data, error } = await supabase.rpc('hand_over_house', { p_house: houseId, p_password: password });
    if (error) throw error;
    return String(data ?? '');
};
