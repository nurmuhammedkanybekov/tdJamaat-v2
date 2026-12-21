import { useCallback, useContext, useEffect, useState } from 'react';
import { AppContext } from './context';
import { useMyPerson } from './myPerson';

export interface Self {
    memberId: string; name: string; houseId: string; houseName: string; via: 'google' | 'staff';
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
    if (signedIn && person) return { self: { ...person, via: 'staff', server: true }, canChoose: false, choose };
    const leader = signedIn && role === 'leader';
    if (leader && !known && houseId) {
        const team = data?.weeks[data.weeks.length - 1]?.teams.find(tm => tm.id === houseId);
        const imam = team?.members.find(m => m.role === 'imam');
        if (imam && team) return { self: { memberId: imam.id, name: imam.name, houseId: team.id, houseName: team.name, via: 'staff' }, canChoose: false, choose };
    }
    const valid = staff && leader && staff.houseId === houseId ? staff : null;
    return { self: valid ? { ...valid, via: 'staff' } : null, canChoose: !!leader, choose };
};

