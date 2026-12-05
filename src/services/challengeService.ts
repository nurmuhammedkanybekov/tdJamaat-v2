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

type Row = { member_id: string; month: string; level: Level; targets: unknown; progress: unknown; note: string | null; chosen_at: string; updated_at: string };
const toChallenge = (r: Row): Challenge => ({
    memberId: r.member_id, month: r.month, level: LEVELS.includes(r.level) ? r.level : 'bronze',
    targets: normalizeTargets(r.targets), progress: normalizeProgress(r.progress), note: r.note, chosenAt: r.chosen_at, updatedAt: r.updated_at
});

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

/** The table is not there yet (the setup file has not run). */
export class ChallengesMissing extends Error { constructor() { super('month_challenges missing'); } }

const KEY = 'tdjamaat-challenge-v1';
type Local = { c: Challenge; dirty: boolean };
const readLocal = (): Record<string, Local> => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { return {}; } };
const writeLocal = (all: Record<string, Local>) => { try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* not critical */ } };
const id = (memberId: string, month: string) => `${memberId}|${month}`;
export const localChallenge = (memberId: string, month: string): Challenge | null => (memberId === PERSONAL ? personalAll()[month] ?? null : readLocal()[id(memberId, month)]?.c ?? null);
const keepLocal = (c: Challenge, dirty: boolean) => { const all = readLocal(); all[id(c.memberId, c.month)] = { c, dirty }; writeLocal(all); };

/** My challenge for a month: the saved one, or this device's copy while
 *  offline. A change made here and not yet saved is sent first. */
export const fetchMyChallenge = async (memberId: string, month: string): Promise<Challenge | null> => {
    if (memberId === PERSONAL) return personalAll()[month] ?? null;
    const local = readLocal()[id(memberId, month)];
    if (local?.dirty) { await saveChallenge(local.c).catch(() => undefined); }
    const { data, error } = await supabase.from('month_challenges').select('*').eq('member_id', memberId).eq('month', month).maybeSingle();
    if (error) {
        if (isMissingSchema(error)) throw new ChallengesMissing();
        return local?.c ?? null;
    }
    if (!data) return local && !local.dirty ? null : local?.c ?? null;
    const c = toChallenge(data as Row);
    keepLocal(c, false);
    return c;
};

/** Choose (or change) the level, and keep the progress. */
export const saveChallenge = async (c: Challenge): Promise<void> => {
    if (c.memberId === PERSONAL) { savePersonal(c); return; }
    keepLocal(c, true);
    const { error } = await supabase.from('month_challenges')
        .upsert({ member_id: c.memberId, month: c.month, level: c.level, progress: c.progress }, { onConflict: 'member_id,month' });
    if (error) { if (isMissingSchema(error)) throw new ChallengesMissing(); throw error; }
    keepLocal(c, false);
};

/** Everyone's challenges for these months (the captain, the admin). */
export const fetchChallenges = async (months: string[]): Promise<Challenge[] | null> => {
    if (!months.length) return [];
    const { data, error } = await supabase.from('month_challenges').select('*').in('month', months).limit(5000);
    if (error) { if (isMissingSchema(error)) return null; throw error; }
    return ((data ?? []) as Row[]).map(toChallenge);
};

/** The captain changes one person's targets, or leaves a word. */
export const adjustChallenge = async (memberId: string, month: string, targets: Partial<Record<ItemKey, number>>, note: string | null): Promise<void> => {
    const { error, count } = await supabase.from('month_challenges').update({ targets, note: note?.trim() || null }, { count: 'exact' }).eq('member_id', memberId).eq('month', month);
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
