import type { MetricValues, TeamMember, Team } from '../types';

export const weights: MetricValues = {
    'К-К': 45.0,
    'СВТ': 10.0,
    'КТП': 30.0,
    'ТХЖ': 30.0,
    'ДТА': 50.0,
    'ИСТГ': 10.0,
    'НФ': 20.0,
    'ТСП': 25.0
};

export const creditedPercentage = (pct: number): number =>
    pct <= 100 ? Math.max(pct, 0) : 100 * (1 + Math.log(pct / 100));

export const COLORS = {
    imam: 'var(--role-imam)',
    zam: 'var(--role-zam)',
    member: 'var(--role-member)'
};

export const TEAM_COLORS = [
    'var(--team-color-1)', // blue
    'var(--team-color-2)', // orange
    'var(--team-color-3)', // aqua
    'var(--team-color-4)', // yellow
    'var(--team-color-5)', // magenta
    'var(--team-color-6)', // green
    'var(--team-color-7)', // violet
    'var(--team-color-8)'  // red
];

export const calculatePerformancePercentage = (actual: number, target: number): number => {
    if (target === 0) return 0;
    return (actual / target) * 100;
};

export const metricPoints = (member: TeamMember): MetricValues => {
    const out = {} as MetricValues;
    const metrics = Object.keys(weights) as Array<keyof MetricValues>;

    metrics.forEach(metric => {
        const actual = member.actual[metric] || 0;
        const target = member.target[metric] || 0;
        const performancePercentage = calculatePerformancePercentage(actual, target);
        out[metric] = (creditedPercentage(performancePercentage) / 100) * weights[metric];
    });

    return out;
};

export const calculateMemberScore = (member: TeamMember): number => {
    const points = metricPoints(member);
    const totalScore = (Object.keys(weights) as Array<keyof MetricValues>).reduce((sum, m) => sum + points[m], 0);
    return Math.round(totalScore * 10) / 10;
};

export const MINI_CARD_POINTS = 5;

export const calculateMiniCardBonus = (miniCard: Team['miniCard']): number => {
    const total = Object.values(miniCard).reduce((sum, a) => {
        if (!a || a.target <= 0) return sum;
        return sum + Math.min(Math.max(a.actual, 0) / a.target, 1) * MINI_CARD_POINTS;
    }, 0);
    return Math.round(total * 10) / 10;
};

export const countedMembers = (team: Team) => team.members.filter(m => !m.excused);

export const calculateMemberAverage = (team: Team): number => {
    const counted = countedMembers(team);
    return counted.length === 0
        ? 0
        : Math.round((counted.reduce((sum, m) => sum + calculateMemberScore(m), 0) / counted.length) * 10) / 10;
};

export const tazalykBonus = (team: Team): number => team.tazalyk?.total ?? 0;

export const calculateHouseRating = (team: Team): number =>
    Math.round((calculateMemberAverage(team) + calculateMiniCardBonus(team.miniCard) + tazalykBonus(team)) * 10) / 10;
