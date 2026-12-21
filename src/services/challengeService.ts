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

export class LevelLocked extends Error { constructor() { super('level-locked'); } }
const isLevelLocked = (e: { message?: string } | null) => !!e?.message && /level fixed/i.test(e.message);
let startsColumn = true;
const noStartsColumn = (e: { message?: string; code?: string } | null) => !!e && (e.code === '42703' || e.code === 'PGRST204') && /starts_on/.test(e.message ?? '');

export const PERSONAL = 'self';
const personalAll = (): Record<string, Challenge> => {
    const raw = (loadZikr() as { months?: unknown }).months;
    const out: Record<string, Challenge> = {};
    if (raw && typeof raw === 'object') for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
        if (!/^1\d{3}-0[789]$/.test(k) || !v || typeof v !== 'object') continue;
        const o = v as Record<string, unknown>;
        if (o.left) continue;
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

export const leaveChallenge = async (memberId: string, month: string): Promise<void> => {
    if (memberId !== PERSONAL) {
        const { error, count } = await supabase.from('month_challenges').delete({ count: 'exact' }).eq('member_id', memberId).eq('month', month);
        if (error) throw error;
        if (count === 0) throw new Error('no-access');
        const all = readLocal(); delete all[id(memberId, month)]; writeLocal(all);
    }
    const z = loadZikr();
    const has = (z as { months?: Record<string, unknown> }).months?.[month];
    if (memberId === PERSONAL || has) {
        const months = { ...((z as { months?: Record<string, unknown> }).months ?? {}), [month]: { left: true, updatedAt: new Date().toISOString() } };
        saveZikr({ ...z, months } as typeof z);
        window.dispatchEvent(new Event('tdjamaat-zikr'));
    }
};

export class ChallengesMissing extends Error { constructor() { super('month_challenges missing'); } }

const KEY = 'tdjamaat-challenge-v1';
type Local = { c: Challenge; dirty: boolean };
const readLocal = (): Record<string, Local> => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { return {}; } };
const writeLocal = (all: Record<string, Local>) => { try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* not critical */ } window.dispatchEvent(new Event(CHALLENGE_EVENT)); };
export const CHALLENGE_EVENT = 'tdjamaat-challenge';
const id = (memberId: string, month: string) => `${memberId}|${month}`;
export const localChallenge = (memberId: string, month: string): Challenge | null => (memberId === PERSONAL ? personalAll()[month] ?? null : readLocal()[id(memberId, month)]?.c ?? null);
const keepLocal = (c: Challenge, dirty: boolean) => { const all = readLocal(); all[id(c.memberId, c.month)] = { c, dirty }; writeLocal(all); };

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
        if (isLevelLocked(error)) { const all = readLocal(); delete all[id(c.memberId, c.month)]; writeLocal(all); throw new LevelLocked(); }
        throw error;
    }
    keepLocal(c, false);
};

export const fetchChallenges = async (months: string[]): Promise<Challenge[] | null> => {
    if (!months.length) return [];
    const { data, error } = await supabase.from('month_challenges').select('*').in('month', months).limit(5000);
    if (error) { if (isMissingSchema(error)) return null; throw error; }
    return ((data ?? []) as Row[]).map(toChallenge);
};

export const adjustChallenge = async (memberId: string, month: string, targets: Partial<Record<ItemKey, number>>, note: string | null, level?: Level): Promise<void> => {
    const { error, count } = await supabase.from('month_challenges').update({ targets, note: note?.trim() || null, ...(level ? { level } : {}) }, { count: 'exact' }).eq('member_id', memberId).eq('month', month);
    if (error) throw error;
    if (count === 0) throw new Error('no-access');
};

export type { Progress };

export const fetchMyChallenges = async (memberId: string): Promise<Challenge[]> => {
    if (memberId === PERSONAL) return Object.values(personalAll()).sort((a, b) => b.month.localeCompare(a.month));
    const { data, error } = await supabase.from('month_challenges').select('*').eq('member_id', memberId).order('month', { ascending: false }).limit(60);
    if (error) { if (isMissingSchema(error)) throw new ChallengesMissing(); return []; }
    return ((data ?? []) as Row[]).map(toChallenge);
};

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
