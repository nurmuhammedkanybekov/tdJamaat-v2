// The month challenges in the database (supabase/month-challenges-2026-12.sql).
// A member chooses a level and keeps their progress; the captain and the admin
// read everyone's and change one person's targets or leave a word. A copy of
// the member's own challenge stays on the device, so the page opens at once
// and a change made without the internet is not lost.
import { supabase } from '../lib/supabase';
import { isMissingSchema } from './dataService';
import type { Challenge, ItemKey, Level, Progress } from '../utils/challenges';
import { LEVELS, normalizeProgress, normalizeTargets } from '../utils/challenges';
import { loadZikr, saveZikr } from '../utils/zikr';

type Row = { member_id: string; month: string; level: Level; targets: unknown; progress: unknown; note: string | null; chosen_at: string; updated_at: string; level_by?: string | null };
const toChallenge = (r: Row): Challenge => ({
    memberId: r.member_id, month: r.month, level: LEVELS.includes(r.level) ? r.level : 'bronze',
    targets: normalizeTargets(r.targets), progress: normalizeProgress(r.progress), note: r.note, chosenAt: r.chosen_at, updatedAt: r.updated_at,
    ...(r.level_by === 'member' || r.level_by === 'leader' || r.level_by === 'admin' ? { levelBy: r.level_by } : {})
});

/** The month has begun: the level is the captain's to change now (supabase/people-2026-12.sql). */
export class LevelLocked extends Error { constructor() { super('level-locked'); } }
const isLevelLocked = (e: { message?: string } | null) => !!e?.message && /level fixed/i.test(e.message);
// Whether the table has the month's first day yet (people-2026-12.sql); until
// then a save leaves it out.
let startsColumn = true;
const noStartsColumn = (e: { message?: string; code?: string } | null) => !!e && (e.code === '42703' || e.code === 'PGRST204') && /starts_on/.test(e.message ?? '');

/** Someone outside the jamaat (a personal account, the admins' and icl's own
 *  logins, or no account at all): their month challenge is their own, kept in
 *  their personal store (the account carries it to every device), seen by no
 *  one else. Members keep theirs in the jamaat's table, where the captain sees it. */
export const PERSONAL = 'self';
const personalAll = (): Record<string, Challenge> => {
    const raw = (loadZikr() as { months?: unknown }).months;
    const out: Record<string, Challenge> = {};
    if (raw && typeof raw === 'object') for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
        if (!/^1\d{3}-0[789]$/.test(k) || !v || typeof v !== 'object') continue;
        const o = v as Record<string, unknown>;
        if (o.left) continue; // left before the month began
        out[k] = { memberId: PERSONAL, month: k, level: LEVELS.includes(o.level as Level) ? o.level as Level : 'bronze', targets: {}, progress: normalizeProgress(o.progress), note: null, chosenAt: String(o.chosenAt ?? ''), updatedAt: String(o.updatedAt ?? '') };
    }
    return out;
};
const savePersonal = (c: Challenge) => {
    const z = loadZikr();
    const months = { ...((z as { months?: Record<string, unknown> }).months ?? {}), [c.month]: { level: c.level, progress: c.progress, chosenAt: c.chosenAt, updatedAt: new Date().toISOString() } };
    saveZikr({ ...z, months } as typeof z);
    window.dispatchEvent(new Event('tdjamaat-zikr'));
};

/** Leaving the month before it begins: the jamaat's row goes (the database
 *  allows it only before the first day); one's own is marked as left, with
 *  its time, so another device's older copy does not bring it back. */
export const leaveChallenge = async (memberId: string, month: string): Promise<void> => {
    if (memberId !== PERSONAL) {
        const { error, count } = await supabase.from('month_challenges').delete({ count: 'exact' }).eq('member_id', memberId).eq('month', month);
        if (error) throw error;
        if (count === 0) throw new Error('no-access');
        const all = readLocal(); delete all[id(memberId, month)]; writeLocal(all);
    }
    // One's own copy is marked as left too, so it is never taken up again.
    const z = loadZikr();
    const has = (z as { months?: Record<string, unknown> }).months?.[month];
    if (memberId === PERSONAL || has) {
        const months = { ...((z as { months?: Record<string, unknown> }).months ?? {}), [month]: { left: true, updatedAt: new Date().toISOString() } };
        saveZikr({ ...z, months } as typeof z);
        window.dispatchEvent(new Event('tdjamaat-zikr'));
    }
};

/** The table is not there yet (the setup file has not run). */
export class ChallengesMissing extends Error { constructor() { super('month_challenges missing'); } }

const KEY = 'tdjamaat-challenge-v1';
type Local = { c: Challenge; dirty: boolean };
const readLocal = (): Record<string, Local> => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { return {}; } };
const writeLocal = (all: Record<string, Local>) => { try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* not critical */ } window.dispatchEvent(new Event(CHALLENGE_EVENT)); };
/** Sent when this device's copy of a month changes (the page's figures follow). */
export const CHALLENGE_EVENT = 'tdjamaat-challenge';
const id = (memberId: string, month: string) => `${memberId}|${month}`;
export const localChallenge = (memberId: string, month: string): Challenge | null => (memberId === PERSONAL ? personalAll()[month] ?? null : readLocal()[id(memberId, month)]?.c ?? null);
const keepLocal = (c: Challenge, dirty: boolean) => { const all = readLocal(); all[id(c.memberId, c.month)] = { c, dirty }; writeLocal(all); };

/** My challenge for a month: the saved one, or this device's copy while
 *  offline. A change made here and not yet saved is sent first. */
export const fetchMyChallenge = async (memberId: string, month: string, startsOn?: string): Promise<Challenge | null> => {
    if (memberId === PERSONAL) return personalAll()[month] ?? null;
    const local = readLocal()[id(memberId, month)];
    if (local?.dirty) { await saveChallenge(local.c, startsOn).catch(() => undefined); }
    const { data, error } = await supabase.from('month_challenges').select('*').eq('member_id', memberId).eq('month', month).maybeSingle();
    if (error) {
        if (isMissingSchema(error)) throw new ChallengesMissing();
        return local?.c ?? null;
    }
    if (!data) {
        if (local?.dirty) return local.c;
        // Chosen earlier on this device as one's own (before the jamaat knew
        // this login's person): it becomes the real one, nothing is lost.
        const mine = personalAll()[month];
        if (mine) {
            const adopted: Challenge = { ...mine, memberId };
            try { await saveChallenge(adopted, startsOn); return adopted; } catch { return null; }
        }
        return null;
    }
    const c = toChallenge(data as Row);
    keepLocal(c, false);
    return c;
};

/** Choose (or change) the level, and keep the progress. `startsOn` is the
 *  month's first day ("2026-12-10"): from then on the level is the captain's. */
export const saveChallenge = async (c: Challenge, startsOn?: string): Promise<void> => {
    if (c.memberId === PERSONAL) { savePersonal(c); return; }
    keepLocal(c, true);
    const row = { member_id: c.memberId, month: c.month, level: c.level, progress: c.progress };
    let { error } = await supabase.from('month_challenges')
        .upsert(startsColumn && startsOn ? { ...row, starts_on: startsOn } : row, { onConflict: 'member_id,month' });
    if (error && noStartsColumn(error)) {
        startsColumn = false;
        ({ error } = await supabase.from('month_challenges').upsert(row, { onConflict: 'member_id,month' }));
    }
    if (error) {
        if (isMissingSchema(error)) throw new ChallengesMissing();
        // The level is fixed: this device's changed copy is dropped (the saved one stands).
        if (isLevelLocked(error)) { const all = readLocal(); delete all[id(c.memberId, c.month)]; writeLocal(all); throw new LevelLocked(); }
        throw error;
    }
    keepLocal(c, false);
};

/** Everyone's challenges for these months (the captain, the admin). */
export const fetchChallenges = async (months: string[]): Promise<Challenge[] | null> => {
    if (!months.length) return [];
    const { data, error } = await supabase.from('month_challenges').select('*').in('month', months).limit(5000);
    if (error) { if (isMissingSchema(error)) return null; throw error; }
    return ((data ?? []) as Row[]).map(toChallenge);
};

/** The captain changes one person's targets, or leaves a word, or (once the
 *  month has begun) their level; what they have done is never touched. */
export const adjustChallenge = async (memberId: string, month: string, targets: Partial<Record<ItemKey, number>>, note: string | null, level?: Level): Promise<void> => {
    const { error, count } = await supabase.from('month_challenges').update({ targets, note: note?.trim() || null, ...(level ? { level } : {}) }, { count: 'exact' }).eq('member_id', memberId).eq('month', month);
    if (error) throw error;
    if (count === 0) throw new Error('no-access');
};

export type { Progress };

/** All my months, newest first (the ones gone are the history). */
export const fetchMyChallenges = async (memberId: string): Promise<Challenge[]> => {
    if (memberId === PERSONAL) return Object.values(personalAll()).sort((a, b) => b.month.localeCompare(a.month));
    const { data, error } = await supabase.from('month_challenges').select('*').eq('member_id', memberId).order('month', { ascending: false }).limit(60);
    if (error) { if (isMissingSchema(error)) throw new ChallengesMissing(); return []; }
    return ((data ?? []) as Row[]).map(toChallenge);
};

/** The jamaat together this month: sums only (no names, no order). One request
 *  per ten minutes at most; nothing when the setup file has not run. */
export interface Together { people: number; fasts: number; nights: number; tarawih: number; pages: number; sections: number; books: number }
const TOGETHER = 'tdjamaat-together-v1';
export const fetchTogether = async (month: string): Promise<Together | null> => {
    try {
        const hit = JSON.parse(sessionStorage.getItem(TOGETHER) ?? 'null') as { month: string; at: number; v: Together | null } | null;
        if (hit && hit.month === month && Date.now() - hit.at < 600000) return hit.v;
    } catch { /* ask again */ }
    const { data, error } = await supabase.rpc('month_together', { p_month: month });
    const v = error ? null : (data as Together | null);
    try { sessionStorage.setItem(TOGETHER, JSON.stringify({ month, at: Date.now(), v })); } catch { /* not critical */ }
    return v;
};
