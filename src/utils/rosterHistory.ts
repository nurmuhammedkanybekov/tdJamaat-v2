import type { Member, MetricValues, Role, WeekData } from '../types';
import { METRICS } from './insights';

export interface HistoryRun {
    from: number;
    to: number;
    fromGlobal: number;
    toGlobal: number;
    houseId: string;
    houseName: string;
    role: Role;
    offPlan: boolean;
}

export interface RosterHistory {
    member: Member;
    runs: HistoryRun[];
    status: 'plan' | 'move' | 'ok';
    suggestedFrom: number;
}

const samePlan = (a: MetricValues, b: MetricValues | undefined) =>
    !!b && METRICS.every(m => Math.abs((a[m] || 0) - (b[m] || 0)) < 1e-9);

export const rosterHistory = (weeks: WeekData[], members: Member[], roleTargets: Record<Role, MetricValues> | null, includeAll = false): RosterHistory[] => {
    const out: RosterHistory[] = [];
    for (const member of members.filter(m => m.active)) {
        const runs: HistoryRun[] = [];
        for (const week of weeks) {
            const team = week.teams.find(it => it.members.some(p => p.id === member.id));
            const saved = team?.members.find(p => p.id === member.id);
            if (!team || !saved || !team.submitted) continue;
            const offPlan = !!roleTargets && !samePlan(saved.target, roleTargets[saved.role]);
            const last = runs[runs.length - 1];
            if (last && last.houseId === team.id && last.role === saved.role && last.offPlan === offPlan) { last.to = week.seasonWeek; last.toGlobal = week.globalWeek; }
            else runs.push({ from: week.seasonWeek, to: week.seasonWeek, fromGlobal: week.globalWeek, toGlobal: week.globalWeek, houseId: team.id, houseName: team.name, role: saved.role, offPlan });
        }
        if (runs.length === 0) continue;
        const matches = (r: HistoryRun): boolean => r.houseId === member.houseId && r.role === member.role && !r.offPlan;
        if (!includeAll && !runs.some(r => r.houseId !== member.houseId || r.role !== member.role)) continue;
        const latest = runs[runs.length - 1];
        const status = matches(latest) ? 'ok' : latest.houseId === member.houseId && latest.role === member.role ? 'plan' : 'move';
        out.push({ member, runs, status, suggestedFrom: status === 'move' ? latest.toGlobal : latest.fromGlobal });
    }
    const order = { plan: 0, move: 1, ok: 2 };
    return out.sort((a, b) => order[a.status] - order[b.status] || a.member.name.localeCompare(b.member.name));
};
