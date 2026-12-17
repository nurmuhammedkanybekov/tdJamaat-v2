import { PHOTO_BUCKET, signPhotoUrls } from './photos';
import { supabase } from '../lib/supabase';
import type { DataFile, House, Member, MetricValues, MiniCard, Role, Season } from '../types';
import { buildDataFile } from './buildDataFile';
import type { ActivityRow, HouseRow, MemberRow, MetricRow as FullMetricRow, TazalykRow, WeekRow } from './buildDataFile';
import { t } from '../i18n';
import { houseDisplayName } from '../utils/houseName';
import { personName } from '../utils/personName';
import { DEFAULT_TAZALYK_ITEMS } from '../utils/tazalyk';
import type { TazalykScores } from '../utils/tazalyk';
import type { JattooCategory, JattooGoal, JattooRecord, PlanStatus, PlanTrack } from '../utils/jattoo';
import type { PlanEvent, StudyEntry } from '../utils/plans';
import { shrinkImage } from './shrinkImage';

const ZERO_METRICS: MetricValues = {
    'К-К': 0, 'СВТ': 0, 'КТП': 0, 'ТХЖ': 0, 'ДТА': 0, 'ИСТГ': 0, 'НФ': 0, 'ТСП': 0
};

// The season's minimums. The source of truth is the `season_settings` table
// (supabase/season-2026-09.sql) — these constants are only a fallback so the
// site still works if that table can't be read. Keep the two in sync.
export const DEFAULT_TARGETS: Record<Role, MetricValues> = {
    imam: { 'К-К': 20, 'СВТ': 2100, 'КТП': 70, 'ТХЖ': 2, 'ДТА': 1, 'ИСТГ': 700, 'НФ': 7, 'ТСП': 10 },
    zam: { 'К-К': 10, 'СВТ': 1400, 'КТП': 40, 'ТХЖ': 1, 'ДТА': 1, 'ИСТГ': 350, 'НФ': 7, 'ТСП': 7 },
    member: { 'К-К': 7, 'СВТ': 700, 'КТП': 30, 'ТХЖ': 1, 'ДТА': 1, 'ИСТГ': 200, 'НФ': 7, 'ТСП': 7 }
};

export const DEFAULT_MINICARD: MiniCard = {
    'БГМДТ': { actual: 0, target: 7 },
    'КПТ': { actual: 0, target: 7 },
    'И-Н.2': { actual: 0, target: 7 },
    'КИТЕП': { actual: 0, target: 5 },
    'СПОРТ': { actual: 0, target: 1 },
    'ТСПХ': { actual: 0, target: 7 },
    'БАБХ': { actual: 0, target: 7 }
};

export interface SeasonSettings {
    roleTargets: Record<Role, MetricValues>;
    miniCard: MiniCard; // targets, with actual = 0
    /** The Тазалык checklist (supabase/tazalyk-2026-11.sql). */
    tazalykItems: string[];
}

const FALLBACK_SETTINGS: SeasonSettings = { roleTargets: DEFAULT_TARGETS, miniCard: DEFAULT_MINICARD, tazalykItems: DEFAULT_TAZALYK_ITEMS };

const readItems = (value: unknown): string[] => {
    const list = Array.isArray(value) ? value.map(v => String(v ?? '').trim()).filter(Boolean) : [];
    return list.length ? [...new Set(list)] : DEFAULT_TAZALYK_ITEMS;
};

// supabase-js hands back database errors as plain objects
// ({ message, details, hint, code }), NOT Error instances. Throwing them
// raw meant every caller's `err instanceof Error` check failed and the user
// only ever saw a generic "something went wrong" — the real reason (e.g. a
// row-level-security rejection) was swallowed. Always wrap them.
type DbError = { message?: string; details?: string | null; hint?: string | null; code?: string };

export class DatabaseError extends Error {
    code?: string;
    constructor(error: DbError) {
        super([error.message, error.details, error.hint].filter(Boolean).join(' — ') || 'Unknown database error');
        this.name = 'DatabaseError';
        this.code = error.code;
    }
}

const fail = (error: DbError): never => {
    console.error('[tdJamaat] database error:', error);
    throw new DatabaseError(error);
};

// ---------------------------------------------------------------------------
// Roster (houses / members) — read
// ---------------------------------------------------------------------------

export const fetchHouses = async (includeInactive = false): Promise<House[]> => {
    let query = supabase.from('houses').select('*').order('display_order');
    if (!includeInactive) query = query.eq('active', true);
    const { data, error } = await query;
    if (error) fail(error);
    return (data ?? []).map(h => ({
        id: h.id, name: houseDisplayName(h.name), slug: h.slug, displayOrder: h.display_order, active: h.active
    }));
};

/** The roster. `asStored`: names exactly as in the database (for editing them). */
export const fetchMembers = async (includeInactive = false, asStored = false): Promise<Member[]> => {
    let query = supabase.from('members').select('*').order('display_order');
    if (!includeInactive) query = query.eq('active', true);
    const { data, error } = await query;
    if (error) fail(error);
    const photos = await signPhotoUrls((data ?? []).map(m => m.photo_url as string | null));
    return (data ?? []).map((m, i) => ({
        id: m.id, houseId: m.house_id, name: asStored ? m.name : personName(m.name), role: m.role as Role,
        photoUrl: photos[i], displayOrder: m.display_order, active: m.active
    }));
};

// ---------------------------------------------------------------------------
// Season settings (role minimums + mini-card targets)
// ---------------------------------------------------------------------------

export const fetchSeasonSettings = async (): Promise<SeasonSettings> => {
    const { data, error } = await supabase.from('season_settings').select('*').eq('id', 1).maybeSingle();
    if (error || !data) {
        if (error) console.warn('[tdJamaat] season_settings unavailable, using built-in minimums:', error.message);
        return FALLBACK_SETTINGS;
    }
    const roleTargets = { ...DEFAULT_TARGETS };
    for (const role of ['imam', 'zam', 'member'] as Role[]) {
        roleTargets[role] = normalizeMetrics(data.role_targets?.[role], DEFAULT_TARGETS[role]);
    }
    const miniCard = { ...DEFAULT_MINICARD };
    for (const key of Object.keys(DEFAULT_MINICARD) as Array<keyof MiniCard>) {
        const t = Number(data.activity_targets?.[key]);
        miniCard[key] = { actual: 0, target: Number.isFinite(t) ? t : DEFAULT_MINICARD[key].target };
    }
    return { roleTargets, miniCard, tazalykItems: readItems(data.tazalyk_items) };
};

// ---------------------------------------------------------------------------
// Dashboard read — reconstructs the old DataFile shape from the normalized tables
// ---------------------------------------------------------------------------

// Supabase caps a response at 1,000 rows by default. 30 people × 16 weeks is
// already 480 metric rows, so a bigger roster or a longer season would start
// silently dropping results. Always page through everything.
const PAGE = 1000;
async function fetchAll<T>(table: string, order: string): Promise<T[]> {
    const rows: T[] = [];
    for (let from = 0; ; from += PAGE) {
        const { data, error } = await supabase.from(table).select('*').order(order).range(from, from + PAGE - 1);
        if (error) fail(error);
        rows.push(...((data ?? []) as T[]));
        if (!data || data.length < PAGE) return rows;
    }
}

// A stored row is JSON — make sure every metric is present and numeric, so a
// missing or malformed value shows up as 0 rather than breaking a score.
export const normalizeMetrics = (value: unknown, fallback: MetricValues): MetricValues => {
    const src = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
    const out = { ...fallback };
    for (const key of Object.keys(fallback) as Array<keyof MetricValues>) {
        const n = Number(src[key]);
        if (src[key] !== undefined && src[key] !== null && Number.isFinite(n)) out[key] = n;
    }
    return out;
};

export const normalizeMiniCard = (value: unknown, fallback: MiniCard): MiniCard => {
    const src = (value && typeof value === 'object' ? value : {}) as Record<string, { actual?: unknown; target?: unknown } | undefined>;
    const out = {} as MiniCard;
    for (const key of Object.keys(fallback) as Array<keyof MiniCard>) {
        const a = Number(src[key]?.actual), t = Number(src[key]?.target);
        out[key] = {
            actual: Number.isFinite(a) ? a : 0,
            target: Number.isFinite(t) ? t : fallback[key].target
        };
    }
    return out;
};

type MetricRow = { member_id: string; week_number: number; actual: unknown; target: unknown; excused?: boolean | null; house_id?: string | null; role?: Role | null };

// Everything one house has actually saved (not the placeholders the dashboard
// shows for weeks a house hasn't submitted) — used by the data-entry form to
// carry each member's target forward from their most recent real entry.
export interface HouseHistory {
    /** Every saved week of the house's people: today's members (in any house)
     *  and anyone whose saved week belongs to this house. houseId / role are the
     *  house and role the week was saved under (null before seasons-2026-10.sql). */
    metrics: { memberId: string; weekNumber: number; actual: MetricValues; target: MetricValues | null; excused: boolean; houseId: string | null; role: Role | null }[];
    activity: { weekNumber: number; miniCard: MiniCard; hasTargets: boolean }[];
}

// Excused weeks need supabase/excused-weeks-2026-10.sql. Until it has been
// run the column doesn't exist: the form hides the switch and saves never
// send the field (sending an unknown column would make every save fail).
let excusedColumn: boolean | null = null;
export const excusedSupported = () => excusedColumn === true;

const fetchMetricHistory = async (houseId: string, memberIds: string[]) => {
    // With the per-week house (seasons-2026-10.sql): today's members, wherever
    // their weeks were saved, plus every week saved under this house (people
    // who have since moved out still belong to this house's earlier weeks).
    const mine = memberIds.length ? `member_id.in.(${memberIds.join(',')}),` : '';
    const full = await supabase.from('weekly_metrics').select('member_id, week_number, actual, target, excused, house_id, role')
        .or(`${mine}house_id.eq.${houseId}`).order('week_number');
    if (!full.error) { excusedColumn = true; return { data: (full.data ?? []) as MetricRow[], error: null }; }
    if (!isMissingSchema(full.error)) return { data: [] as MetricRow[], error: full.error };
    if (!memberIds.length) return { data: [] as MetricRow[], error: null };
    if (excusedColumn !== false) {
        const res = await supabase.from('weekly_metrics').select('member_id, week_number, actual, target, excused').in('member_id', memberIds).order('week_number');
        if (!res.error) { excusedColumn = true; return { data: (res.data ?? []) as MetricRow[], error: null }; }
        if (!isMissingSchema(res.error)) return { data: [] as MetricRow[], error: res.error };
        excusedColumn = false;
    }
    const res = await supabase.from('weekly_metrics').select('member_id, week_number, actual, target').in('member_id', memberIds).order('week_number');
    return { data: (res.data ?? []) as MetricRow[], error: res.error };
};

export const fetchHouseHistory = async (houseId: string, memberIds: string[]): Promise<HouseHistory> => {
    const [metricsRes, activityRes] = await Promise.all([
        fetchMetricHistory(houseId, memberIds),
        supabase.from('house_activity').select('week_number, activity').eq('house_id', houseId).order('week_number')
    ]);
    if (metricsRes.error) fail(metricsRes.error);
    if (activityRes.error) fail(activityRes.error);
    return {
        metrics: ((metricsRes.data ?? []) as MetricRow[]).map(r => ({
            memberId: r.member_id,
            weekNumber: r.week_number,
            actual: normalizeMetrics(r.actual, ZERO_METRICS),
            target: r.target && typeof r.target === 'object' && Object.keys(r.target as object).length ? normalizeMetrics(r.target, ZERO_METRICS) : null,
            excused: r.excused === true,
            houseId: r.house_id ?? null,
            role: r.role ?? null
        })),
        activity: ((activityRes.data ?? []) as Array<{ week_number: number; activity: unknown }>).map(r => ({
            weekNumber: r.week_number,
            miniCard: normalizeMiniCard(r.activity, DEFAULT_MINICARD),
            hasTargets: !!r.activity && typeof r.activity === 'object'
        }))
    };
};

// Seasons (supabase/seasons-2026-10.sql). Before that migration exists this
// returns [] and the site treats everything as one season.
export const fetchSeasons = async (): Promise<Season[]> => {
    const { data, error } = await supabase.from('seasons').select('*').order('first_week');
    if (error) {
        if (!isMissingSchema(error)) console.warn('[tdJamaat] seasons unavailable:', error.message);
        return [];
    }
    return ((data ?? []) as Array<{ id: number; name: string; first_week: number; last_week: number | null }>).map(r => ({
        id: r.id, name: r.name, firstWeek: r.first_week, lastWeek: r.last_week
    }));
};

/** A short fingerprint of every results table this login can read
 *  (supabase/results-version-2026-12.sql): when it has not changed, the
 *  season need not be downloaded again. Null until that file has run. */
export const fetchResultsVersion = async (): Promise<string | null> => {
    const { data, error } = await supabase.rpc('results_version');
    return error || typeof data !== 'string' ? null : data;
};

export const fetchDataFile = async (): Promise<DataFile> => {
    const [houses, members, weeks, metrics, activities, settings, seasons, tazalyk, jattoo] = await Promise.all([
        fetchAll<HouseRow>('houses', 'display_order'),
        fetchAll<MemberRow>('members', 'display_order'), // inactive too — they still belong to past weeks
        fetchAll<WeekRow>('weeks', 'week_number'),
        fetchAll<FullMetricRow>('weekly_metrics', 'week_number'),
        fetchAll<ActivityRow>('house_activity', 'week_number'),
        fetchSeasonSettings(),
        fetchSeasons(),
        fetchTazalykRows(),
        fetchJattoo()
    ]);
    // Photos are private: swap the stored URLs for signed links.
    const photos = await signPhotoUrls(members.map(m => m.photo_url));
    const signedMembers = members.map((m, i) => ({ ...m, photo_url: photos[i] }));
    const file = buildDataFile(
        { houses, members: signedMembers, weeks, metrics, activities, seasons, tazalyk },
        settings,
        { normalizeMetrics, normalizeMiniCard, zeroMetrics: ZERO_METRICS }
    );
    return jattoo ? { ...file, jattoo } : file;
};

/**
 * The whole jamaat for a member (supabase/jamaat-view-2026-11.sql): every
 * house's numbers, other houses' people without names or photos. Null when
 * the function is not there yet or this is not a member's account.
 */
export const fetchJamaatFile = async (): Promise<DataFile | null> => {
    const { data, error } = await supabase.rpc('jamaat_rows');
    if (error || !data) return null;
    const r = data as { houses: HouseRow[]; members: Array<Omit<MemberRow, 'name'> & { name: string | null }>; weeks: WeekRow[]; metrics: FullMetricRow[]; activities: ActivityRow[]; tazalyk: TazalykRow[] };
    const [settings, seasons] = await Promise.all([fetchSeasonSettings(), fetchSeasons()]);
    const members: MemberRow[] = r.members.map(m => ({ ...m, name: m.name ?? t('Мүчө') }));
    return buildDataFile(
        { houses: r.houses, members, weeks: r.weeks, metrics: r.metrics, activities: r.activities, seasons, tazalyk: r.tazalyk },
        settings,
        { normalizeMetrics, normalizeMiniCard, zeroMetrics: ZERO_METRICS }
    );
};

// ---------------------------------------------------------------------------
// Weekly data entry — write (RLS restricts a leader session to their own house_id)
// ---------------------------------------------------------------------------

export const fetchWeekNumbers = async (): Promise<number[]> => {
    const { data, error } = await supabase.from('weeks').select('week_number').order('week_number');
    if (error) fail(error);
    return (data ?? []).map(w => w.week_number as number);
};

// Weeks are opened by the admin only (the database enforces it too). A save
// just checks the week is there — it never creates or overwrites one.
export const assertWeekExists = async (weekNumber: number) => {
    const { data, error } = await supabase
        .from('weeks')
        .select('week_number')
        .eq('week_number', weekNumber)
        .maybeSingle();
    if (error) fail(error);
    if (!data) throw new Error(t('{0}-апта али ачыла элек. Аны админ ачат.', weekNumber));
};

// Admin: open the next week. INSERT … ON CONFLICT DO NOTHING — never touches
// an existing week.
export const openWeek = async (weekNumber: number) => {
    const { error } = await supabase
        .from('weeks')
        .upsert({ week_number: weekNumber }, { onConflict: 'week_number', ignoreDuplicates: true });
    if (error) fail(error);
};

/** Admin: removes the newest week, opened by mistake, with what was entered
 *  for it (numbers, cleanliness). Older weeks stay: their history is kept. */
export const deleteWeek = async (weekNumber: number) => {
    for (const table of ['weekly_metrics', 'house_activity', 'house_tazalyk']) {
        const { error } = await supabase.from(table).delete().eq('week_number', weekNumber);
        if (error && !isMissingSchema(error)) fail(error);
    }
    const { error } = await supabase.from('weeks').delete().eq('week_number', weekNumber);
    if (error) fail(error);
};

// Admin: full copy of every table as one JSON file — a backup to keep after
// each week, and the way to restore if anything ever goes wrong.
export const exportBackup = async (): Promise<Blob> => {
    // Everything needed to rebuild the database: scripts/backup-to-sql.js turns
    // this file into SQL for an empty project (SETUP.md, "Restoring a backup").
    const [houses, members, weeks, weekly_metrics, house_activity, seasons, audit_log, house_tazalyk, memorization, memorization_goals, member_accounts, member_practice] = await Promise.all([
        fetchAll('houses', 'display_order'),
        fetchAll('members', 'display_order'),
        fetchAll('weeks', 'week_number'),
        fetchAll('weekly_metrics', 'week_number'),
        fetchAll('house_activity', 'week_number'),
        fetchAll('seasons', 'first_week').catch(() => []),   // older databases have no seasons / history
        fetchAll('audit_log', 'id').catch(() => []),
        fetchAll('house_tazalyk', 'week_number').catch(() => []),
        // Tables of later setup files: empty when a file has not run yet.
        fetchAll('memorization', 'id').catch(() => []),
        fetchAll('memorization_goals', 'id').catch(() => []),
        fetchAll('member_accounts', 'member_id').catch(() => []),
        fetchAll('member_practice', 'day').catch(() => [])
    ]);
    const { data: season_settings } = await supabase.from('season_settings').select('*');
    const payload = {
        exported_at: new Date().toISOString(),
        app: 'tdJamaat',
        format: 2,
        tables: { houses, members, weeks, weekly_metrics, house_activity, season_settings: season_settings ?? [], seasons, audit_log, house_tazalyk, memorization, memorization_goals, member_accounts, member_practice }
    };
    return new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
};

export interface MemberWeek { memberId: string; actual: MetricValues; target: MetricValues; excused: boolean }

// A house's people for one week, saved in ONE request: the database takes
// all of them or none, so a connection that drops half-way can never leave a
// week with some people saved and others not.
export const upsertWeekMetrics = async (weekNumber: number, people: MemberWeek[]) => {
    if (people.length === 0) return;
    const now = new Date().toISOString();
    const withExcused = excusedSupported(); // only once the column exists (see excusedColumn)
    const rows = people.map(p => {
        const row: Record<string, unknown> = { member_id: p.memberId, week_number: weekNumber, actual: p.actual, target: p.target, updated_at: now };
        if (withExcused) row.excused = p.excused;
        return row;
    });
    const { error } = await supabase
        .from('weekly_metrics')
        .upsert(rows, { onConflict: 'member_id,week_number' });
    if (error) fail(error);
};

export const upsertHouseActivity = async (houseId: string, weekNumber: number, activity: MiniCard) => {
    const { error } = await supabase
        .from('house_activity')
        .upsert(
            { house_id: houseId, week_number: weekNumber, activity, updated_at: new Date().toISOString() },
            { onConflict: 'house_id,week_number' }
        );
    if (error) fail(error);
};

// ---------------------------------------------------------------------------
// Roster management — admin only (RLS blocks leader sessions from these)
// ---------------------------------------------------------------------------

export const addHouse = async (name: string, slug: string, displayOrder: number) => {
    const { data, error } = await supabase
        .from('houses')
        .insert({ name, slug, display_order: displayOrder })
        .select()
        .single();
    if (error) fail(error);
    return data;
};

export const updateHouse = async (id: string, patch: Partial<{ name: string; slug: string; displayOrder: number; active: boolean }>) => {
    const { error } = await supabase
        .from('houses')
        .update({
            ...(patch.name !== undefined && { name: patch.name }),
            ...(patch.slug !== undefined && { slug: patch.slug }),
            ...(patch.displayOrder !== undefined && { display_order: patch.displayOrder }),
            ...(patch.active !== undefined && { active: patch.active })
        })
        .eq('id', id);
    if (error) fail(error);
};

export const addMember = async (houseId: string, name: string, role: Role, displayOrder: number) => {
    const { data, error } = await supabase
        .from('members')
        .insert({ house_id: houseId, name, role, display_order: displayOrder })
        .select()
        .single();
    if (error) fail(error);
    return data;
};

export const updateMember = async (id: string, patch: Partial<{ name: string; role: Role; photoUrl: string | null; displayOrder: number; active: boolean; houseId: string }>) => {
    const { error } = await supabase
        .from('members')
        .update({
            ...(patch.name !== undefined && { name: patch.name }),
            ...(patch.role !== undefined && { role: patch.role }),
            ...(patch.photoUrl !== undefined && { photo_url: patch.photoUrl }),
            ...(patch.displayOrder !== undefined && { display_order: patch.displayOrder }),
            ...(patch.active !== undefined && { active: patch.active }),
            ...(patch.houseId !== undefined && { house_id: patch.houseId })
        })
        .eq('id', id);
    if (error) fail(error);
};

/** A move or a new role that starts from a chosen week: the person's saved
 *  weeks from that week on count under the new house / role, and a new role
 *  also gives those weeks the role's season plans. Earlier weeks are untouched.
 *  (Changing a saved week's house/role needs supabase/roster-changes-2026-11.sql;
 *  before it, only the plans change.) */
export const applyRosterChangeFrom = async (
    memberId: string,
    fromWeek: number,
    change: { houseId?: string; role?: Role; roleTarget?: MetricValues },
    /** Last week to change (inclusive); all later weeks when left out. */
    toWeek?: number
) => {
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (change.houseId) patch.house_id = change.houseId;
    if (change.role) patch.role = change.role;
    if (change.role && change.roleTarget) patch.target = change.roleTarget;
    if (Object.keys(patch).length === 1) return;
    let query = supabase.from('weekly_metrics').update(patch).eq('member_id', memberId).gte('week_number', fromWeek);
    if (toWeek !== undefined) query = query.lte('week_number', toWeek);
    const { error } = await query;
    if (error) fail(error);
};

// ---------------------------------------------------------------------------
// Member photo — self-service (a leader may upload for their OWN house;
// storage + members RLS in supabase/photo-upload-setup.sql enforce that).
// ---------------------------------------------------------------------------


export const uploadMemberPhoto = async (houseId: string, memberId: string, original: File): Promise<string> => {
    // Made small first (a face needs no more than 720 pixels); the old file is replaced below.
    const file = await shrinkImage(original);
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
    const filename = `${memberId}.${ext}`;
    const path = `${houseId}/${filename}`;

    // A member's photo is saved as "<memberId>.<ext>", so `upsert` only
    // overwrites a file at that exact path. If they last uploaded a .jpg and
    // now upload a .png, the path changes and the old .jpg would otherwise
    // sit in storage forever. Clean up any other file for this member first.
    try {
        const { data: existing } = await supabase.storage.from(PHOTO_BUCKET).list(houseId);
        const stale = (existing ?? [])
            .filter(entry => entry.name.startsWith(`${memberId}.`) && entry.name !== filename)
            .map(entry => `${houseId}/${entry.name}`);
        if (stale.length > 0) await supabase.storage.from(PHOTO_BUCKET).remove(stale);
    } catch {
        // Non-fatal — worst case is one leftover old file, not a failed upload.
    }

    const { error: uploadError } = await supabase.storage
        .from(PHOTO_BUCKET)
        .upload(path, file, { upsert: true, cacheControl: '604800', contentType: file.type || undefined });
    if (uploadError) throw new Error(uploadError.message);

    // Cache-bust so the new photo shows immediately instead of a stale cached one.
    const { data } = supabase.storage.from(PHOTO_BUCKET).getPublicUrl(path);
    const photoUrl = `${data.publicUrl}?v=${Date.now()}`;

    await updateMember(memberId, { photoUrl });
    return (await signPhotoUrls([photoUrl]))[0] ?? photoUrl;
};

// ---------------------------------------------------------------------------
// Change history + week locking + season settings (admin).
// Needs supabase/history-and-locks-2026-10.sql. Until that's run, these
// fail with a clear "not set up yet" message instead of breaking the page.
// ---------------------------------------------------------------------------

export class NotSetUpError extends Error {
    constructor() {
        super(t('Бул функция үчүн базаны жаңыртуу керек: supabase/history-and-locks-2026-10.sql файлын Supabase SQL Editor аркылуу бир жолу иштетиңиз.'));
        this.name = 'NotSetUpError';
    }
}

// 42P01 = table missing (Postgres), PGRST205/PGRST204 = table/column not in
// the API's schema cache, 42703 = column missing.
export const isMissingSchema = (error: DbError) =>
    ['42P01', 'PGRST205', 'PGRST204', '42703'].includes(error.code ?? '') || /does not exist|schema cache/i.test(error.message ?? '');

export interface AuditEntry {
    id: number;
    tableName: 'weekly_metrics' | 'house_activity' | 'house_tazalyk';
    houseId: string | null;
    memberId: string | null;
    weekNumber: number;
    action: 'INSERT' | 'UPDATE' | 'DELETE';
    actorRole: string | null;
    actorHouseId: string | null;
    oldData: { actual?: Record<string, number>; activity?: Record<string, { actual?: number; target?: number }>; target?: Record<string, number>; excused?: boolean; tazalyk?: Record<string, number> } | null;
    newData: { actual?: Record<string, number>; activity?: Record<string, { actual?: number; target?: number }>; target?: Record<string, number>; excused?: boolean; tazalyk?: Record<string, number> } | null;
    changedAt: string;
}

type AuditRow = {
    id: number; table_name: AuditEntry['tableName']; house_id: string | null; member_id: string | null; week_number: number;
    action: AuditEntry['action']; actor_role: string | null; actor_house_id: string | null;
    old_data: AuditEntry['oldData']; new_data: AuditEntry['newData']; changed_at: string;
};

export const fetchAuditLog = async (opts: { houseId?: string | null; limit?: number } = {}): Promise<AuditEntry[]> => {
    let query = supabase.from('audit_log').select('*').order('changed_at', { ascending: false }).limit(opts.limit ?? 300);
    if (opts.houseId) query = query.eq('house_id', opts.houseId);
    const { data, error } = await query;
    if (error) {
        if (isMissingSchema(error)) throw new NotSetUpError();
        fail(error);
    }
    return ((data ?? []) as AuditRow[]).map(r => ({
        id: r.id, tableName: r.table_name, houseId: r.house_id, memberId: r.member_id, weekNumber: r.week_number,
        action: r.action, actorRole: r.actor_role, actorHouseId: r.actor_house_id,
        oldData: r.old_data, newData: r.new_data, changedAt: r.changed_at
    }));
};

export const setWeekLocked = async (weekNumber: number, locked: boolean) => {
    const { error } = await supabase.from('weeks').update({ locked }).eq('week_number', weekNumber);
    if (error) {
        if (isMissingSchema(error)) throw new NotSetUpError();
        fail(error);
    }
};

export const saveSeasonSettings = async (roleTargets: Record<Role, MetricValues>, activityTargets: Record<keyof MiniCard, number>) => {
    const { error } = await supabase
        .from('season_settings')
        .update({ role_targets: roleTargets, activity_targets: activityTargets, updated_at: new Date().toISOString() })
        .eq('id', 1);
    if (error) fail(error);
};

// Admin: make new minimums apply to weeks already saved, from `fromWeek`
// on. Saved targets are carried forward week to week, so without this a
// changed minimum would only reach people with no history yet.
export const applyTargetsFromWeek = async (
    fromWeek: number,
    roleTargets: Record<Role, MetricValues> | null,
    activityTargets: Record<keyof MiniCard, number> | null
): Promise<{ metricRows: number; activityRows: number }> => {
    let metricRows = 0, activityRows = 0;
    if (roleTargets) {
        const members = await fetchMembers(true);
        const roleOf = new Map(members.map(m => [m.id, m.role]));
        const { data, error } = await supabase.from('weekly_metrics').select('id, member_id').gte('week_number', fromWeek);
        if (error) fail(error);
        for (const row of (data ?? []) as Array<{ id: string; member_id: string }>) {
            const role = roleOf.get(row.member_id);
            if (!role) continue;
            const { error: e } = await supabase.from('weekly_metrics').update({ target: roleTargets[role] }).eq('id', row.id);
            if (e) fail(e);
            metricRows++;
        }
    }
    if (activityTargets) {
        const { data, error } = await supabase.from('house_activity').select('id, activity').gte('week_number', fromWeek);
        if (error) fail(error);
        for (const row of (data ?? []) as Array<{ id: string; activity: Record<string, { actual?: number; target?: number }> | null }>) {
            const next: Record<string, { actual: number; target: number }> = {};
            for (const key of Object.keys(activityTargets) as Array<keyof MiniCard>) {
                next[key] = { actual: Number(row.activity?.[key]?.actual ?? 0) || 0, target: activityTargets[key] };
            }
            const { error: e } = await supabase.from('house_activity').update({ activity: next }).eq('id', row.id);
            if (e) fail(e);
            activityRows++;
        }
    }
    return { metricRows, activityRows };
};

// Admin: end the running season and start the next one (one atomic step in
// the database — supabase/seasons-2026-10.sql).
export const startNewSeason = async (name: string, lockFinished: boolean) => {
    const { error } = await supabase.rpc('start_new_season', { new_name: name, lock_finished: lockFinished });
    if (error) {
        if (isMissingSchema(error) || error.code === 'PGRST202') throw new Error(t('Сезондор үчүн базаны жаңыртуу керек: supabase/seasons-2026-10.sql файлын Supabase SQL Editor аркылуу бир жолу иштетиңиз.'));
        fail(error);
    }
};

export const renameSeason = async (id: number, name: string) => {
    const { error } = await supabase.from('seasons').update({ name }).eq('id', id);
    if (error) fail(error);
};


// ---------------------------------------------------------------------------
// Тазалык (supabase/tazalyk-2026-11.sql) and week dates
// ---------------------------------------------------------------------------

// Before the migration the table doesn't exist: no Тазалык anywhere.
export const fetchTazalykRows = async (): Promise<TazalykRow[]> => {
    const rows: TazalykRow[] = [];
    for (let from = 0; ; from += PAGE) {
        const { data, error } = await supabase.from('house_tazalyk').select('house_id, week_number, scores, note, saved_by_role').order('week_number').range(from, from + PAGE - 1);
        if (error) {
            if (!isMissingSchema(error)) console.warn('[tdJamaat] Тазалык unavailable:', error.message);
            return [];
        }
        rows.push(...((data ?? []) as TazalykRow[]));
        if (!data || data.length < PAGE) return rows;
    }
};

/** Rate one house for one week (the inspector, that house's captain, or the admin). */
export const saveTazalyk = async (houseId: string, weekNumber: number, scores: TazalykScores, note: string | null) => {
    const { error } = await supabase
        .from('house_tazalyk')
        .upsert({ house_id: houseId, week_number: weekNumber, scores, note: note?.trim() || null }, { onConflict: 'house_id,week_number' });
    if (error) fail(error);
};

/** Admin: does Тазалык count in this week's house rating? */
export const setWeekTazalyk = async (weekNumber: number, on: boolean) => {
    const { error } = await supabase.from('weeks').update({ tazalyk: on }).eq('week_number', weekNumber);
    if (error) fail(error);
};

/** The icl or the admin: the Тазалык checklist. `renames` (old name → new)
 *  carry each renamed item's scores with it in every week
 *  (supabase/tazalyk-items-2026-12.sql); before that file the admin's plain save. */
export const saveTazalykItems = async (items: string[], renames: Record<string, string> = {}) => {
    const clean = [...new Set(items.map(i => i.trim()).filter(Boolean))];
    if (clean.length === 0) throw new Error(t('Жок дегенде бир пункт керек.'));
    const { error } = await supabase.rpc('set_tazalyk_items', { p_items: clean, p_renames: renames });
    if (!error) return;
    if (!/set_tazalyk_items|function/i.test(error.message ?? '')) fail(error);
    const old = await supabase.from('season_settings').update({ tazalyk_items: clean, updated_at: new Date().toISOString() }).eq('id', 1);
    if (old.error) fail(old.error);
};

/** Admin: week `firstWeek` began on this Thursday; every later week follows. */
export const setWeekDates = async (firstWeek: number, thursday: string) => {
    const { error } = await supabase.rpc('set_week_dates', { first_week: firstWeek, first_start: thursday });
    if (error) fail(error);
};

export interface TazalykBoard {
    houses: House[];
    weeks: Array<{ weekNumber: number; startDate: string | null; endDate: string | null; locked: boolean; tazalyk: boolean }>;
    items: string[];
    rows: TazalykRow[];
    seasons: Season[];
}

/** What the inspector needs (and may read): houses, weeks, the checklist, the ratings. */
export const fetchTazalykBoard = async (): Promise<TazalykBoard> => {
    const [houses, weeksRes, settings, rows, seasons] = await Promise.all([
        fetchHouses(),
        supabase.from('weeks').select('*').order('week_number'),
        fetchSeasonSettings(),
        fetchTazalykRows(),
        fetchSeasons()
    ]);
    if (weeksRes.error) fail(weeksRes.error);
    const weeks = ((weeksRes.data ?? []) as WeekRow[]).map(w => ({
        weekNumber: w.week_number, startDate: w.start_date, endDate: w.end_date, locked: w.locked === true, tazalyk: w.tazalyk === true
    }));
    return { houses, weeks, items: settings.tazalykItems, rows, seasons };
};


// ---------------------------------------------------------------------------
// Жаттоо (supabase/jattoo-2026-11.sql)
// ---------------------------------------------------------------------------

type JattooRow = { id: number; member_id: string; house_id: string | null; category: JattooCategory; title: string; surah: number | null; ayah_from: number | null; ayah_to: number | null; amount: number; recited_on: string; note: string | null; verified?: boolean };
type GoalRow = { id: number; member_id: string; category: JattooCategory; title: string; surah: number | null; ayah_from: number | null; ayah_to: number | null; target: number; due_date: string | null; start_date: string; track?: PlanTrack; status?: PlanStatus; author?: string | null; page_from?: number | null; page_to?: number | null; created_by_role?: string | null };
type LogRow = { id: number; goal_id: number | null; member_id: string; track: 'reading' | 'book'; title: string | null; amount: number; page_from: number | null; page_to: number | null; on_day: string; note: string | null };
type EventRow = { id: number; goal_id: number; kind: PlanEvent['kind']; old_due: string | null; new_due: string | null; note: string | null; by_role: string | null; at: string };

const toRecord = (r: JattooRow): JattooRecord => ({
    id: r.id, memberId: r.member_id, houseId: r.house_id, category: r.category, title: r.title, surah: r.surah,
    ayahFrom: r.ayah_from, ayahTo: r.ayah_to, amount: r.amount, recitedOn: r.recited_on, note: r.note, verified: r.verified ?? true
});
const toGoal = (r: GoalRow): JattooGoal => ({
    id: r.id, memberId: r.member_id, category: r.category, title: r.title, surah: r.surah, ayahFrom: r.ayah_from,
    ayahTo: r.ayah_to, target: r.target, dueDate: r.due_date, startDate: r.start_date,
    track: r.track ?? 'hifz', status: r.status ?? 'active', author: r.author ?? null, pageFrom: r.page_from ?? null, pageTo: r.page_to ?? null, createdByRole: r.created_by_role ?? null
});

/** Every record, plan, reading entry and plan event; null before the
 *  Жаттоо migration. The reading log and history come only once
 *  supabase/plans-2026-11.sql has run (empty until then). */
export const fetchJattoo = async (): Promise<{ records: JattooRecord[]; goals: JattooGoal[]; log: StudyEntry[]; events: PlanEvent[] } | null> => {
    const [rec, goals, log, events] = await Promise.all([
        supabase.from('memorization').select('*').order('recited_on').limit(10000),
        supabase.from('memorization_goals').select('*').order('id').limit(5000),
        supabase.from('study_log').select('*').order('on_day').limit(20000),
        supabase.from('plan_events').select('*').order('at').limit(20000)
    ]);
    if (rec.error || goals.error) {
        const e = (rec.error ?? goals.error)!;
        if (!isMissingSchema(e)) console.warn('[tdJamaat] Жаттоо unavailable:', e.message);
        return null;
    }
    return {
        records: ((rec.data ?? []) as JattooRow[]).map(toRecord),
        goals: ((goals.data ?? []) as GoalRow[]).map(toGoal),
        log: log.error ? [] : ((log.data ?? []) as LogRow[]).map(r => ({ id: r.id, goalId: r.goal_id, memberId: r.member_id, track: r.track, title: r.title, amount: r.amount, pageFrom: r.page_from, pageTo: r.page_to, onDay: r.on_day, note: r.note })),
        events: events.error ? [] : ((events.data ?? []) as EventRow[]).map(r => ({ id: r.id, goalId: r.goal_id, kind: r.kind, oldDue: r.old_due, newDue: r.new_due, note: r.note, byRole: r.by_role, at: r.at }))
    };
};

export interface JattooInput {
    memberId: string;
    category: JattooCategory;
    title: string;
    surah?: number | null;
    ayahFrom?: number | null;
    ayahTo?: number | null;
    amount?: number;
    recitedOn?: string;
    note?: string | null;
}

export const addJattooRecord = async (r: JattooInput) => {
    const { error } = await supabase.from('memorization').insert({
        member_id: r.memberId, category: r.category, title: r.title.trim(), surah: r.surah ?? null,
        ayah_from: r.ayahFrom ?? null, ayah_to: r.ayahTo ?? null, amount: Math.max(1, Math.round(r.amount ?? 1)),
        recited_on: r.recitedOn, note: r.note?.trim() || null
    });
    if (error) fail(error);
};

/** A memorization note corrected (a mistake fixed). */
export const updateJattooRecord = async (id: number, patch: { title?: string; surah?: number | null; ayahFrom?: number | null; ayahTo?: number | null; amount?: number; recitedOn?: string; note?: string | null }) => {
    const row: Record<string, unknown> = {};
    if (patch.title !== undefined) row.title = patch.title.trim();
    if (patch.surah !== undefined) row.surah = patch.surah;
    if (patch.ayahFrom !== undefined) row.ayah_from = patch.ayahFrom;
    if (patch.ayahTo !== undefined) row.ayah_to = patch.ayahTo;
    if (patch.amount !== undefined) row.amount = Math.max(1, Math.round(patch.amount));
    if (patch.recitedOn !== undefined) row.recited_on = patch.recitedOn;
    if (patch.note !== undefined) row.note = patch.note?.trim() || null;
    const { error } = await supabase.from('memorization').update(row).eq('id', id);
    if (error) fail(error);
};

export const deleteJattooRecord = async (id: number) => {
    const { error } = await supabase.from('memorization').delete().eq('id', id);
    if (error) fail(error);
};

export const addJattooGoal = async (g: JattooInput & { target?: number; dueDate?: string | null }) => {
    const { error } = await supabase.from('memorization_goals').insert({
        member_id: g.memberId, category: g.category, title: g.title.trim(), surah: g.surah ?? null,
        ayah_from: g.ayahFrom ?? null, ayah_to: g.ayahTo ?? null, target: Math.max(1, Math.round(g.target ?? 1)), due_date: g.dueDate || null
    });
    if (error) fail(error);
};

/** Plans (supabase/plans-2026-11.sql). */
export interface PlanInput {
    memberId: string;
    track: PlanTrack;
    title: string;
    surah?: number | null;
    ayahFrom?: number | null;
    ayahTo?: number | null;
    pageFrom?: number | null;
    pageTo?: number | null;
    author?: string | null;
    target: number;
    dueDate?: string | null;
    category?: JattooCategory;
}
export const addPlan = async (p: PlanInput) => {
    const { error } = await supabase.from('memorization_goals').insert({
        member_id: p.memberId, track: p.track, category: p.category ?? (p.track === 'hifz' ? 'quran' : 'other'), title: p.title.trim(),
        surah: p.surah ?? null, ayah_from: p.ayahFrom ?? null, ayah_to: p.ayahTo ?? null, page_from: p.pageFrom ?? null, page_to: p.pageTo ?? null,
        author: p.author?.trim() || null, target: Math.max(1, Math.round(p.target)), due_date: p.dueDate || null
    });
    if (error) fail(error);
};
/** Status, due date, or what the plan is (a mistake fixed); `note` is kept in the plan's history. */
export const updatePlan = async (id: number, patch: {
    status?: PlanStatus; dueDate?: string | null; note?: string | null;
    title?: string; author?: string | null; target?: number; surah?: number | null; ayahFrom?: number | null; ayahTo?: number | null; pageFrom?: number | null; pageTo?: number | null;
}) => {
    const row: Record<string, unknown> = { change_note: patch.note?.trim() || null };
    if (patch.status) row.status = patch.status;
    if (patch.dueDate !== undefined) row.due_date = patch.dueDate;
    if (patch.title !== undefined) row.title = patch.title.trim();
    if (patch.author !== undefined) row.author = patch.author?.trim() || null;
    if (patch.target !== undefined) row.target = Math.max(1, Math.round(patch.target));
    for (const [k, col] of [['surah', 'surah'], ['ayahFrom', 'ayah_from'], ['ayahTo', 'ayah_to'], ['pageFrom', 'page_from'], ['pageTo', 'page_to']] as const) {
        if (patch[k] !== undefined) row[col] = patch[k];
    }
    const { error } = await supabase.from('memorization_goals').update(row).eq('id', id);
    if (error) fail(error);
};
export const addStudyEntry = async (e: { memberId: string; goalId: number | null; track: 'reading' | 'book'; title?: string | null; amount: number; pageFrom?: number | null; pageTo?: number | null; onDay?: string; note?: string | null }) => {
    const { error } = await supabase.from('study_log').insert({
        member_id: e.memberId, goal_id: e.goalId, track: e.track, title: e.title?.trim() || null, amount: Math.max(1, Math.round(e.amount)),
        page_from: e.pageFrom ?? null, page_to: e.pageTo ?? null, on_day: e.onDay, note: e.note?.trim() || null
    });
    if (error) fail(error);
};
/** A plan removed for good (added by mistake); its history goes with it. */
export const deletePlan = async (id: number) => {
    const { error } = await supabase.from('memorization_goals').delete().eq('id', id);
    if (error) fail(error);
};
export const deleteStudyEntry = async (id: number) => {
    const { error } = await supabase.from('study_log').delete().eq('id', id);
    if (error) fail(error);
};
/** A captain or the admin confirms a recitation they have listened to. */
export const verifyRecitation = async (id: number) => {
    const { error } = await supabase.from('memorization').update({ verified: true }).eq('id', id);
    if (error) fail(error);
};

export const deleteJattooGoal = async (id: number) => {
    const { error } = await supabase.from('memorization_goals').delete().eq('id', id);
    if (error) fail(error);
};
