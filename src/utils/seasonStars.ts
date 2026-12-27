import type { DataFile, MetricValues, Season, WeekData } from '../types';
import type { Insights, MemberSeries } from './insights';
import { METRICS, buildInsights, seasonSummary } from './insights';
import { houseStandings, personStandings } from './standings';
import { seasonView } from './seasons';

export interface Star { id: string; name: string; house: string; avg: number; place: number; weeks: number }
export type LightKind = 'К-К' | 'СВТ' | 'КТП' | 'ТХЖ' | 'growth' | 'steady';
export interface Light { k: LightKind; id: string; name: string; house: string; n: number }
/** A season as it stood on the day it was closed. Kept as it is, so a later correction does not change the winners without anyone noticing. */
export interface SeasonResult {
    v: 1;
    no: number;
    name: string;
    weeks: number;
    people: number;
    stars: Star[];
    houses: Array<{ id: string; name: string; avg: number; place: number }>;
    lights: Light[];
    /** Member id and place, without names: everyone finds their own. */
    places: Record<string, number>;
    of: number;
}

const round1 = (n: number) => Math.round(n * 10) / 10;
export const seasonNo = (data: Pick<DataFile, 'seasons'>, id: number) => Math.max(1, [...data.seasons].sort((a, b) => a.firstWeek - b.firstWeek).findIndex(s => s.id === id) + 1);

export const starsOf = (view: DataFile, season: Season, no: number, ins: Insights = buildInsights(view)): SeasonResult => {
    const last = view.weeks.length - 1;
    const ranked = last < 0 ? [] : personStandings(ins, last, 'season', 'all', view.weeks.length).filter(p => p.rank !== null && (p.value ?? 0) > 0);
    const houses = last < 0 ? [] : houseStandings(ins, last, 'season', 'all').filter(h => h.rank !== null && (h.value ?? 0) > 0);
    // the first three already stand on the podium, so these places go to others, one each
    const people = ranked.slice(3).map(r => r.s), taken = new Set<string>();
    const sum = (s: MemberSeries, k: keyof MetricValues) => s.weeks.reduce((n, w) => n + (w.submitted ? Math.max(0, w.member.actual[k] || 0) : 0), 0);
    const lights: Light[] = [];
    const best = (k: LightKind, value: (s: MemberSeries) => number | null, least = 1) => {
        const top = people.filter(s => !taken.has(s.id)).map(s => ({ s, n: value(s) ?? 0 })).filter(x => x.n >= least).sort((a, b) => b.n - a.n)[0];
        if (top) taken.add(top.s.id);
        if (top) lights.push({ k, id: top.s.id, name: top.s.name, house: top.s.houseName, n: round1(top.n) });
    };
    for (const k of ['К-К', 'СВТ', 'КТП', 'ТХЖ'] as const) best(k, s => sum(s, k));
    best('steady', s => s.weeks.filter(w => w.perfect).length, 2);
    best('growth', s => seasonSummary(s, ins, view.weeks.length).growth, 1);
    return {
        v: 1, no, name: season.name, weeks: view.weeks.length, people: ins.members.size,
        stars: ranked.slice(0, 3).map(r => ({ id: r.s.id, name: r.s.name, house: r.s.houseName, avg: r.value!, place: r.rank!, weeks: r.weeks })),
        houses: houses.slice(0, 3).map(h => ({ id: h.h.id, name: h.h.name, avg: h.value!, place: h.rank! })),
        lights, places: Object.fromEntries(ranked.map(r => [r.s.id, r.rank!])), of: ranked.length
    };
};

export interface SeasonCheck { emptyTail: WeekData[]; holes: Array<{ week: WeekData; houses: string[] }>; after: DataFile; result: SeasonResult; changes: boolean }
/** What will happen if the season is closed now. A locked week counts a house that did not fill it in as zero, so the winners are worked out with the locks already on. */
export const checkSeason = (data: DataFile, season: Season, opts: { lock: boolean; dropEmpty: boolean }): SeasonCheck => {
    const now = seasonView(data, season.id), no = seasonNo(data, season.id);
    let end = now.weeks.length;
    while (end > 0 && !now.weeks[end - 1].teams.some(x => x.submitted)) end--;
    const emptyTail = now.weeks.slice(end), kept = opts.dropEmpty ? now.weeks.slice(0, end) : now.weeks;
    const holes = kept.filter(w => !w.locked).map(week => ({ week, houses: week.teams.filter(x => !x.submitted).map(x => x.name) })).filter(h => h.houses.length > 0);
    const after = { ...now, weeks: opts.lock ? kept.map(w => ({ ...w, locked: true })) : kept };
    const result = starsOf(after, season, no), before = starsOf({ ...now, weeks: now.weeks.slice(0, end) }, season, no);
    const ids = (r: SeasonResult) => [...r.stars, ...r.houses].map(x => `${x.id}${x.place}`).join();
    return { emptyTail, holes, after, result, changes: ids(result) !== ids(before) };
};

/** One person's whole season, also when they moved to another house in the middle of it. */
export const ownSeason = (view: DataFile, memberId: string, houseId: string): DataFile => {
    const been = new Set(view.weeks.flatMap(w => w.teams.filter(x => x.members.some(m => m.id === memberId)).map(x => x.id)));
    if (!been.size) been.add(houseId);
    return { ...view, weeks: view.weeks.map(w => { const mine = w.teams.filter(x => x.members.some(m => m.id === memberId)); return { ...w, teams: mine.length ? mine : w.teams.filter(x => been.has(x.id)) }; }) };
};
export const ownTotals = (s: MemberSeries): MetricValues => Object.fromEntries(METRICS.map(k => [k, s.weeks.reduce((n, w) => n + (w.submitted ? Math.max(0, w.member.actual[k] || 0) : 0), 0)])) as unknown as MetricValues;

export const readResult = (v: unknown): SeasonResult | null => {
    const r = v as SeasonResult | null;
    return r && typeof r === 'object' && r.v === 1 && Array.isArray(r.stars) && Array.isArray(r.houses) && Array.isArray(r.lights) && !!r.places ? r : null;
};
/** The newest closed season whose winners were announced. */
export const lastAnnounced = (seasons: Season[]) => [...seasons].filter(s => s.lastWeek !== null && s.result).sort((a, b) => b.firstWeek - a.firstWeek)[0] ?? null;
