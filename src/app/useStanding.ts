// Where a house stands among all houses in the latest week. A member's own
// data holds only their house, so ranking it there always said "first of
// one"; then the jamaat's results (every house, no personal data) are read
// once and kept for ten minutes — one small request, shared by every page.
import { useEffect, useMemo, useState } from 'react';
import type { DataFile } from '../types';
import { calculateHouseRating } from '../utils/scoring';
import { fetchJamaatFile } from '../services/dataService';

export interface Standing { place: number; of: number; above: { id: string; name: string; v: number } | null; gap: number; lead: number }

let cache: { at: number; file: Promise<DataFile | null> } | null = null;
const jamaat = () => {
    if (!cache || Date.now() - cache.at > 10 * 60000) cache = { at: Date.now(), file: fetchJamaatFile().catch(() => null) };
    return cache.file;
};

const standingIn = (data: DataFile | null | undefined, houseId: string | null | undefined): Standing | null => {
    const week = data?.weeks[data.weeks.length - 1];
    if (!week || !houseId) return null;
    const r = week.teams.filter(x => x.submitted).map(x => ({ id: x.id, name: x.name, v: calculateHouseRating(x) })).sort((a, b) => b.v - a.v);
    const i = r.findIndex(x => x.id === houseId);
    if (i < 0) return null;
    return { place: i + 1, of: r.length, above: i > 0 ? r[i - 1] : null, gap: i > 0 ? r[i - 1].v - r[i].v : 0, lead: i === 0 && r[1] ? r[0].v - r[1].v : 0 };
};

/** `data`: what this page already has. Used as it is when it holds every house. */
export const useStanding = (data: DataFile | null | undefined, houseId: string | null | undefined): Standing | null => {
    const week = data?.weeks[data.weeks.length - 1];
    // Every house's numbers are here only when more than one house has them
    // (a member's file lists the houses but fills in their own alone).
    const whole = !!week && week.teams.filter(x => x.submitted && x.members.length > 0).length > 1;
    const [file, setFile] = useState<DataFile | null>(null);
    useEffect(() => {
        if (whole || !houseId) return;
        let live = true;
        jamaat().then(f => { if (live) setFile(f); });
        return () => { live = false; };
    }, [whole, houseId]);
    return useMemo(() => standingIn(whole ? data : file, houseId), [whole, data, file, houseId]);
};
