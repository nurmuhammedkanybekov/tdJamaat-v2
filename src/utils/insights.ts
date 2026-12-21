import type { DataFile, MetricValues, Role, Team, TeamMember, WeekData } from '../types';
import { calculateMemberAverage, calculateMemberScore, calculateMiniCardBonus, calculatePerformancePercentage, tazalykBonus, weights } from './scoring';
import { t } from '../i18n';

export const METRICS = Object.keys(weights) as Array<keyof MetricValues>;

export const PLAN_SCORE = Math.round(METRICS.reduce((s, m) => s + weights[m], 0) * 10) / 10;

export const ROLE_LABEL: Record<Role, string> = { imam: t('Капитан'), zam: t('Орун басар'), member: t('Мүчө') };

export const weekComplete = (week: Pick<WeekData, 'locked' | 'teams'>): boolean =>
    week.locked || week.teams.every(team => team.submitted);

export const weekCounts = (week: Pick<WeekData, 'locked'>, team: Pick<Team, 'submitted'>): boolean =>
    team.submitted || week.locked;

export interface MemberWeek {
    weekIndex: number;
    weekNumber: number;
    houseId: string;
    houseName: string;
    member: TeamMember;
    score: number;
    rank: number | null;
    pct: MetricValues;
    perfect: boolean;
    submitted: boolean;
    excused: boolean;
}

export interface MemberSeries {
    id: string;
    name: string;
    role: Role;
    photoUrl: string | null;
    houseId: string;
    houseName: string;
    weeks: MemberWeek[];
}

export interface HouseWeek {
    weekIndex: number;
    weekNumber: number;
    avg: number;
    memberAvg: number;
    cardBonus: number;
    tazalyk: number | null;
    tazalykPending: boolean;
    rank: number | null;
    submitted: boolean;
    memberCount: number;
    excusedCount: number;
    miniCardPct: number;
    miniCardComplete: boolean;
    allPerfect: boolean;
}

export interface HouseSeries {
    id: string;
    name: string;
    colorIndex: number;
    weeks: HouseWeek[];
}

export interface Insights {
    members: Map<string, MemberSeries>;
    houses: Map<string, HouseSeries>;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

const rankBy = <T>(items: T[], value: (t: T) => number): Map<T, number> => {
    const sorted = [...items].sort((a, b) => value(b) - value(a));
    const out = new Map<T, number>();
    sorted.forEach((item, i) => {
        const prev = sorted[i - 1];
        out.set(item, prev !== undefined && value(prev) === value(item) ? out.get(prev)! : i + 1);
    });
    return out;
};

export const buildInsights = (data: DataFile): Insights => {
    const members = new Map<string, MemberSeries>();
    const houses = new Map<string, HouseSeries>();

    data.weeks.forEach((week, weekIndex) => {
        const rows: MemberWeek[] = [];
        week.teams.forEach(team => {
            const counts = weekCounts(week, team);
            team.members.forEach(member => {
                const pct = {} as MetricValues;
                let perfect = true;
                METRICS.forEach(m => {
                    const target = member.target[m] || 0;
                    pct[m] = calculatePerformancePercentage(member.actual[m] || 0, target);
                    if (target <= 0 || (member.actual[m] || 0) < target) perfect = false;
                });
                rows.push({
                    weekIndex, weekNumber: week.weekNumber, houseId: team.id, houseName: team.name, member,
                    score: calculateMemberScore(member), rank: null, pct, perfect: perfect && team.submitted && !member.excused,
                    submitted: counts && !member.excused, excused: member.excused === true
                });
            });
        });
        const ranked = rankBy(rows.filter(r => r.submitted), r => r.score);
        rows.forEach(r => {
            r.rank = ranked.get(r) ?? null;
            const existing = members.get(r.member.id);
            if (existing) {
                existing.weeks.push(r);
                existing.name = r.member.name; existing.role = r.member.role; existing.photoUrl = r.member.photoUrl;
                existing.houseId = r.houseId; existing.houseName = r.houseName;
            } else {
                members.set(r.member.id, {
                    id: r.member.id, name: r.member.name, role: r.member.role, photoUrl: r.member.photoUrl,
                    houseId: r.houseId, houseName: r.houseName, weeks: [r]
                });
            }
        });

        // Houses
        const hrows = week.teams.map((team, colorIndex) => {
            const memberAvg = calculateMemberAverage(team);
            const cardBonus = calculateMiniCardBonus(team.miniCard);
            const tazalyk = team.tazalyk === undefined ? null : tazalykBonus(team);
            const tazalykPending = team.tazalyk === null;
            const avg = round1(memberAvg + cardBonus + (tazalyk ?? 0));
            const keys = Object.keys(team.miniCard) as Array<keyof typeof team.miniCard>;
            const cardPcts = keys.map(k => calculatePerformancePercentage(team.miniCard[k].actual, team.miniCard[k].target));
            const miniCardPct = cardPcts.length ? cardPcts.reduce((a, b) => a + Math.min(b, 100), 0) / cardPcts.length : 0;
            const miniCardComplete = team.submitted && keys.every(k => team.miniCard[k].target > 0 && team.miniCard[k].actual >= team.miniCard[k].target);
            const present = rows.filter(r => r.houseId === team.id && !r.excused);
            const allPerfect = team.submitted && present.length > 0 && present.every(r => r.perfect);
            const excusedCount = team.members.filter(m => m.excused).length;
            return { team, colorIndex, hw: { weekIndex, weekNumber: week.weekNumber, avg, memberAvg, cardBonus, tazalyk, tazalykPending, rank: null as number | null, submitted: weekCounts(week, team), memberCount: team.members.length, excusedCount, miniCardPct, miniCardComplete, allPerfect } };
        });
        const hranked = rankBy(hrows.filter(h => h.hw.submitted), h => h.hw.avg);
        hrows.forEach(h => {
            h.hw.rank = hranked.get(h) ?? null;
            const existing = houses.get(h.team.id);
            if (existing) { existing.weeks.push(h.hw); existing.name = h.team.name; existing.colorIndex = h.colorIndex; }
            else houses.set(h.team.id, { id: h.team.id, name: h.team.name, colorIndex: h.colorIndex, weeks: [h.hw] });
        });
    });

    return { members, houses };
};

export const entryAt = (s: MemberSeries, weekIndex: number): MemberWeek | undefined =>
    weekOf(s.weeks, weekIndex) ?? s.weeks.filter(w => w.weekIndex <= weekIndex).at(-1) ?? s.weeks[0];

export const roleAt = (s: MemberSeries, weekIndex: number): Role => entryAt(s, weekIndex)?.member.role ?? s.role;

export const houseNameAt = (s: MemberSeries, weekIndex: number): string => entryAt(s, weekIndex)?.houseName ?? s.houseName;

export const weekOf = <T extends { weekIndex: number }>(weeks: T[], weekIndex: number): T | undefined =>
    weeks.find(w => w.weekIndex === weekIndex);

export const movement = <T extends { weekIndex: number; rank: number | null }>(weeks: T[], weekIndex: number): number | null => {
    const now = weekOf(weeks, weekIndex);
    const before = weekOf(weeks, weekIndex - 1);
    if (!now || !before || now.rank === null || before.rank === null) return null;
    return before.rank - now.rank;
};

const isExcused = (w: object) => 'excused' in w && (w as { excused?: boolean }).excused === true;

export const streakUntil = <T extends { weekIndex: number }>(weeks: T[], weekIndex: number, test: (w: T) => boolean): number => {
    let n = 0;
    for (let i = weekIndex; i >= 0; i--) {
        const w = weekOf(weeks, i);
        if (w && isExcused(w)) continue;
        if (!w || !test(w)) break;
        n++;
    }
    return n;
};

export const longestStreak = <T extends { weekIndex: number }>(weeks: T[], test: (w: T) => boolean): number => {
    let best = 0, run = 0, last = -2;
    [...weeks].sort((a, b) => a.weekIndex - b.weekIndex).forEach(w => {
        if (isExcused(w)) { if (w.weekIndex === last + 1) last = w.weekIndex; return; }
        if (test(w)) { run = w.weekIndex === last + 1 ? run + 1 : 1; best = Math.max(best, run); last = w.weekIndex; }
        else { run = 0; last = w.weekIndex; }
    });
    return best;
};

export interface SeasonSummary {
    weeksTotal: number;
    excusedWeeks: number;
    weeksActive: number;
    total: number;
    average: number;
    best: MemberWeek | null;
    perfectWeeks: number;
    longestPerfect: number;
    rank: number | null;
    of: number;
    growth: number | null;
}

export const seasonSummary = (series: MemberSeries, insights: Insights, weeksTotal: number): SeasonSummary => {
    const counted = series.weeks.filter(w => w.submitted);
    const avgOf = (ws: MemberWeek[]) => (ws.length ? ws.reduce((s, w) => s + w.score, 0) / ws.length : 0);
    const average = round1(avgOf(counted));
    const best = counted.reduce<MemberWeek | null>((b, w) => (!b || w.score > b.score ? w : b), null);

    const averages = [...insights.members.values()]
        .map(s => ({ id: s.id, avg: avgOf(s.weeks.filter(w => w.submitted)), n: s.weeks.filter(w => w.submitted).length }))
        .filter(x => x.n > 0)
        .sort((a, b) => b.avg - a.avg);
    const idx = averages.findIndex(x => x.id === series.id);
    let rank: number | null = null;
    if (idx >= 0) {
        const mine = averages[idx].avg;
        rank = averages.findIndex(x => x.avg === mine) + 1; // ties share a place
    }

    let growth: number | null = null;
    if (counted.length >= 4) {
        const half = Math.floor(counted.length / 2);
        growth = round1(avgOf(counted.slice(counted.length - half)) - avgOf(counted.slice(0, half)));
    }

    const excusedWeeks = series.weeks.filter(w => w.excused).length;
    return {
        weeksTotal: Math.max(0, weeksTotal - excusedWeeks),
        excusedWeeks,
        weeksActive: counted.filter(w => w.score > 0).length,
        total: round1(counted.reduce((s, w) => s + w.score, 0)),
        average,
        best,
        perfectWeeks: counted.filter(w => w.perfect).length,
        longestPerfect: longestStreak(series.weeks, w => w.perfect),
        rank,
        of: averages.length,
        growth
    };
};
