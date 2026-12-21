import type { MetricValues, Team } from '../types';
import type { MemberWeek } from './insights';
import { METRICS } from './insights';
import { countedMembers, metricPoints, weights } from './scoring';

export interface BreakdownRow {
    metric: keyof MetricValues;
    points: number;
    plan: number;
}

export interface Breakdown {
    rows: BreakdownRow[];
    total: number;
    top: BreakdownRow | null;
    missed: { row: BreakdownRow; missing: number } | null;
}

const build = (points: MetricValues): Breakdown => {
    const rows = METRICS.map(metric => ({ metric, points: points[metric], plan: weights[metric] }));
    const total = rows.reduce((s, r) => s + r.points, 0);
    const top = rows.reduce<BreakdownRow | null>((b, r) => (r.points > 0 && (!b || r.points > b.points) ? r : b), null);
    const missed = rows.reduce<Breakdown['missed']>((b, r) => {
        const missing = r.plan - r.points;
        return missing > 0.05 && (!b || missing > b.missing) ? { row: r, missing } : b;
    }, null);
    return { rows, total, top, missed };
};

export const weekBreakdown = (week: MemberWeek): Breakdown | null =>
    week.submitted ? build(metricPoints(week.member)) : null;

export const averageBreakdown = (weeks: MemberWeek[]): Breakdown | null => {
    const counted = weeks.filter(w => w.submitted);
    if (counted.length === 0) return null;
    const sum = Object.fromEntries(METRICS.map(m => [m, 0])) as unknown as MetricValues;
    counted.forEach(w => { const p = metricPoints(w.member); METRICS.forEach(m => { sum[m] += p[m]; }); });
    METRICS.forEach(m => { sum[m] /= counted.length; });
    return build(sum);
};

export interface HouseBreakdown extends Breakdown {
    people: number;
    atPlan: Record<keyof MetricValues, { met: number; below: string[] }>;
}

export const houseBreakdown = (team: Team): HouseBreakdown | null => {
    const counted = countedMembers(team);
    if (counted.length === 0) return null;
    const sum = Object.fromEntries(METRICS.map(m => [m, 0])) as unknown as MetricValues;
    const atPlan = Object.fromEntries(METRICS.map(m => [m, { met: 0, below: [] as string[] }])) as HouseBreakdown['atPlan'];
    counted.forEach(member => {
        const p = metricPoints(member);
        METRICS.forEach(m => {
            sum[m] += p[m];
            if (p[m] >= weights[m] - 1e-9 && (member.target[m] || 0) > 0) atPlan[m].met += 1;
            else atPlan[m].below.push(member.name);
        });
    });
    METRICS.forEach(m => { sum[m] /= counted.length; });
    return { ...build(sum), people: counted.length, atPlan };
};

export interface GoalHint {
    metric: keyof MetricValues;
    need: number;
    gain: number;
}

export const goalHints = (actual: MetricValues, target: MetricValues): GoalHint[] => {
    const points = metricPoints({ id: '', name: '', role: 'member', photoUrl: null, actual, target });
    return METRICS
        .filter(m => (target[m] || 0) > 0 && (actual[m] || 0) < target[m])
        .map(m => ({ metric: m, need: Math.ceil(target[m] - (actual[m] || 0)), gain: weights[m] - points[m] }))
        .sort((a, b) => b.gain - a.gain);
};
