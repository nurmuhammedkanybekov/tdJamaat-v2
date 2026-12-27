import { useEffect, useMemo, useState } from 'react';
import type { DataFile } from '../types';
import { calculateHouseRating } from '../utils/scoring';
import { lastFilled } from '../utils/lastFilled';
import { fetchJamaatFile } from '../services/dataService';

export interface Standing { place: number; of: number; above: { id: string; name: string; v: number } | null; gap: number; lead: number }

type Rank = { id: string; name: string; v: number };

const ranksOf = (data: DataFile | null | undefined): Rank[] | null => {
    const week = data?.weeks[lastFilled(data)];
    if (!week) return null;
    return week.teams.filter(x => x.submitted).map(x => ({ id: x.id, name: x.name, v: calculateHouseRating(x) })).sort((a, b) => b.v - a.v);
};

const KEY = 'tdjamaat-standing-v1';
const KEEP = 60 * 60000;
let cache: { at: number; ranks: Promise<Rank[] | null> } | null = null;
const jamaat = () => {
    if (cache && Date.now() - cache.at < KEEP) return cache.ranks;
    try {
        const kept = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { at: number; ranks: Rank[] } | null;
        if (kept && Date.now() - kept.at < KEEP && Array.isArray(kept.ranks)) {
            cache = { at: kept.at, ranks: Promise.resolve(kept.ranks) };
            return cache.ranks;
        }
    } catch {}
    const at = Date.now();
    cache = {
        at, ranks: fetchJamaatFile().then(f => {
            const ranks = ranksOf(f);
            if (ranks) { try { localStorage.setItem(KEY, JSON.stringify({ at, ranks })); } catch {} }
            return ranks;
        }).catch(() => { cache = null; return null; })
    };
    return cache.ranks;
};

const standingIn = (r: Rank[] | null, houseId: string | null | undefined): Standing | null => {
    if (!r || !houseId) return null;
    const i = r.findIndex(x => x.id === houseId);
    if (i < 0) return null;
    return { place: i + 1, of: r.length, above: i > 0 ? r[i - 1] : null, gap: i > 0 ? r[i - 1].v - r[i].v : 0, lead: i === 0 && r[1] ? r[0].v - r[1].v : 0 };
};

export const useStanding = (data: DataFile | null | undefined, houseId: string | null | undefined): Standing | null => {
    const week = data?.weeks[lastFilled(data)];
    const whole = !!week && week.teams.filter(x => x.submitted && x.members.length > 0).length > 1;
    const [ranks, setRanks] = useState<Rank[] | null>(null);
    useEffect(() => {
        if (whole || !houseId) return;
        let live = true;
        jamaat().then(r => { if (live) setRanks(r); });
        return () => { live = false; };
    }, [whole, houseId]);
    return useMemo(() => standingIn(whole ? ranksOf(data) : ranks, houseId), [whole, data, ranks, houseId]);
};
