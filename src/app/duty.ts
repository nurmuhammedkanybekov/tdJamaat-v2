// What a captain or the admin has to do this week, read from the results
// already loaded (no request of its own): the latest week, and whether the
// captain's house has entered it, or how many houses have.
import type { DataFile } from '../types';

export interface Duty {
    kind: 'captain' | 'admin';
    /** The week as shown (within its season). */
    week: number;
    locked: boolean;
    /** Captain: their house has entered the week. */
    entered: boolean;
    /** Admin: houses entered, of all. */
    done: number;
    total: number;
}

export const dutyOf = (data: DataFile | null | undefined, role: string | undefined, houseId: string | null | undefined): Duty | null => {
    const w = data?.weeks?.[data.weeks.length - 1];
    if (!w) return null;
    const done = w.teams.filter(tm => tm.submitted).length;
    if (role === 'admin' || role === 'admin2') return { kind: 'admin', week: w.weekNumber, locked: w.locked, entered: done === w.teams.length, done, total: w.teams.length };
    if (role === 'leader' && houseId) {
        const own = w.teams.find(tm => tm.id === houseId);
        if (!own) return null;
        return { kind: 'captain', week: w.weekNumber, locked: w.locked, entered: own.submitted, done, total: w.teams.length };
    }
    return null;
};
