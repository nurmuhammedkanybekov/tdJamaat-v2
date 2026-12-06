// The person behind a staff login (supabase/people-2026-12.sql): a house
// login is its house's captain now (the roster's imam), so when the captain
// changes the house login follows; admin2 and icl are the member the admin
// listed them as, if any. Asked once per sign-in and kept for the session.
// A personal account is its own member already (useMember), not asked here.
import { useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { AppContext } from './context';
import { PERSONAL } from '../services/challengeService';
import { isMissingSchema } from '../services/dataService';

export interface Person { memberId: string; name: string; houseId: string; houseName: string }
/** `known`: the jamaat answered (the setup file has run); `person`: who, or nobody. */
export interface PersonState { known: boolean; person: Person | null; ready: boolean }

const KEY = 'tdjamaat-person-v1';
type Cached = { uid: string; role: string; known: boolean; person: Person | null };
const read = (): Cached | null => { try { return JSON.parse(sessionStorage.getItem(KEY) ?? 'null'); } catch { return null; } };
const write = (c: Cached) => { try { sessionStorage.setItem(KEY, JSON.stringify(c)); } catch { /* not critical */ } };

const asking = new Map<string, Promise<Cached>>();
const ask = (uid: string, role: string): Promise<Cached> => {
    const k = `${uid}|${role}`;
    const was = asking.get(k);
    if (was) return was;
    const p = (async (): Promise<Cached> => {
        const { data, error } = await supabase.rpc('my_person');
        if (error) {
            // Not set up yet: nobody, and the app keeps its old ways.
            const c = { uid, role, known: !isMissingSchema(error) && !/my_person/.test(error.message ?? ''), person: null };
            return c;
        }
        const o = (data ?? null) as { member_id?: string; name?: string; house_id?: string; house_name?: string } | null;
        const person = o?.member_id ? { memberId: o.member_id, name: o.name ?? '', houseId: o.house_id ?? '', houseName: o.house_name ?? '' } : null;
        const c = { uid, role, known: true, person };
        write(c);
        return c;
    })();
    asking.set(k, p);
    p.finally(() => window.setTimeout(() => asking.delete(k), 60000)).catch(() => undefined);
    return p;
};

/** Who this staff login is as a person (nobody for the main admin and for
 *  personal accounts, which are known by useMember). */
export const useMyPerson = (): PersonState => {
    const { signedIn, role } = useContext(AppContext);
    const staff = !!signedIn && (role === 'leader' || role === 'admin2' || role === 'inspector');
    const [state, setState] = useState<PersonState>(() => {
        const c = read();
        return c && staff && c.role === role ? { known: c.known, person: c.person, ready: true } : { known: false, person: null, ready: !staff };
    });
    useEffect(() => {
        if (!staff || !role) { setState({ known: false, person: null, ready: true }); return; }
        let live = true;
        supabase.auth.getSession().then(({ data }) => {
            const uid = data.session?.user.id;
            if (!uid) { if (live) setState({ known: false, person: null, ready: true }); return; }
            return ask(uid, role).then(c => { if (live) setState({ known: c.known, person: c.person, ready: true }); });
        }).catch(() => { if (live) setState(s => ({ ...s, ready: true })); });
        return () => { live = false; };
    }, [staff, role]);
    return state;
};

/** Whose month challenge, Tahajjud and plans these are: a member's (their
 *  own account, or a staff login the jamaat knows as them), else one's own
 *  outside the jamaat (PERSONAL, kept with the account). */
export const useMyMemberId = (): string => {
    const { member } = useContext(AppContext);
    const { person } = useMyPerson();
    if (member?.status === 'linked') return member.link.memberId;
    return person?.memberId ?? PERSONAL;
};
