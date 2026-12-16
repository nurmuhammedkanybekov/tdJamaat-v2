// Who "I" am on the everyday pages: a member signed in with their own
// account; a house login: its house's captain now (the roster's imam, so a
// new captain is the house login's person from the day the roster says so);
// admin2 and icl: the member the admin listed them as (src/app/myPerson).
// The main admin is nobody's person: the admin's account is the admin everywhere.
import { useCallback, useContext, useEffect, useState } from 'react';
import { AppContext } from './context';
import { useMyPerson } from './myPerson';

export interface Self {
    memberId: string; name: string; houseId: string; houseName: string; via: 'google' | 'staff';
    /** The jamaat knows this login as this person: what is personal (the
     *  month challenge, Tahajjud, plans) is saved as theirs. */
    server?: boolean;
}

const KEY = 'tdjamaat-self-v1';
export const readStaff = (): Omit<Self, 'via'> | null => { try { return JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { return null; } };
export const saveStaffSelf = (s: Omit<Self, 'via'> | null) => {
    try { if (s) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY); } catch { /* not critical */ }
    window.dispatchEvent(new Event('tdjamaat-self'));
};

export const useSelf = (): { self: Self | null; canChoose: boolean; choose: (s: Omit<Self, 'via'> | null) => void } => {
    const { member, signedIn, role, houseId, data } = useContext(AppContext);
    const { person, known } = useMyPerson();
    const [staff, setStaff] = useState(readStaff);
    useEffect(() => {
        const on = () => setStaff(readStaff());
        window.addEventListener('tdjamaat-self', on);
        return () => window.removeEventListener('tdjamaat-self', on);
    }, []);
    const choose = useCallback((s: Omit<Self, 'via'> | null) => saveStaffSelf(s), []);
    if (member?.status === 'linked') return { self: { ...member.link, via: 'google', server: true }, canChoose: false, choose };
    // The jamaat knows this staff login's person.
    if (signedIn && person) return { self: { ...person, via: 'staff', server: true }, canChoose: false, choose };
    // Before people-2026-12.sql has run: a house login is its captain as the
    // roster says (shown, not yet saved as theirs); failing that, the person
    // chosen once on this device, as before.
    const leader = signedIn && role === 'leader';
    if (leader && !known && houseId) {
        const team = data?.weeks[data.weeks.length - 1]?.teams.find(tm => tm.id === houseId);
        const imam = team?.members.find(m => m.role === 'imam');
        if (imam && team) return { self: { memberId: imam.id, name: imam.name, houseId: team.id, houseName: team.name, via: 'staff' }, canChoose: false, choose };
    }
    const valid = staff && leader && staff.houseId === houseId ? staff : null;
    return { self: valid ? { ...valid, via: 'staff' } : null, canChoose: !!leader, choose };
};

